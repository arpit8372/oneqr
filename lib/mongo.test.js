import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { applicationClient, database, consumeReviewLimit } from './mongo.js';

test('rejects a local database URI', async () => {
  process.env.MONGODB_URI = 'mongodb://localhost/oneqr';
  await assert.rejects(database(), /Atlas/);
});

test('MongoDB owner isolation, publishing, subscriptions and QR analytics', {
  skip: !process.env.MONGODB_TEST_URI && 'Requires a dedicated Atlas test cluster',
}, async t => {
  process.env.MONGODB_URI = process.env.MONGODB_TEST_URI;
  const name = 'oneqr_test_' + randomUUID().slice(0, 24);
  process.env.MONGODB_DB = name;
  process.env.ONEQR_ADMIN_IDS = 'admin';
  const db = await database();
  t.after(async () => {
    try {
      assert.equal(db.databaseName, name);
      await db.dropDatabase();
    } finally {
      await db.client.close();
    }
  });
  const account = id => applicationClient({
    getUser: async () => ({ data: { user: { id, email: id + '@example.com' } } }),
  });
  const owner = account('owner'), other = account('other'), admin = account('admin');
  const guest = applicationClient(null);
  async function ok(query) {
    const { data, error } = await query;
    assert.equal(error, null, error?.message);
    return data;
  }
  const business_id = await ok(owner.rpc('save_business_profile_details', { p_name: 'Cafe', p_phone: '123', p_category: 'Cafe', p_review_city: 'Kanpur', p_review_services: 'Espresso', p_review_url: 'https://example.com/review' }));
  assert.ok(business_id);
  const page = await ok(owner.from('customer_pages').insert({ business_id, headline: 'Hello' }).select('id,slug').single());
  assert.deepEqual(await ok(other.from('customer_pages').select('id')), []);
  assert.ok((await other.from('customer_page_links').insert({ page_id: page.id })).error);
  const publish = () => owner.rpc('publish_customer_page', { p_page_id: page.id });
  assert.match((await publish()).error.message, /subscription/);
  const plan = { p_tenant_id: business_id, p_status: 'active', p_months: 1, p_plan_name: 'Test' };
  assert.ok((await other.rpc('admin_set_vendor_subscription', plan)).error);
  const submit = () => owner.rpc('submit_customer_page', { p_page_id: page.id });
  assert.equal(await ok(submit()), 'pending');
  const pending = await ok(owner.dashboard('qr'));
  assert.equal(pending.page.status, 'pending');
  assert.equal(pending.approved, false);
  assert.deepEqual(pending.codes, []);
  const createCode = () => owner.from('dynamic_qr_codes').insert({ business_id, page_id: page.id, name: 'Test' });
  assert.ok((await createCode()).error);
  assert.equal(await ok(guest.rpc('get_public_customer_page', { p_slug: page.slug })), null);
  assert.ok((await admin.rpc('admin_set_vendor_subscription', plan)).error);
  const [vendor] = await ok(admin.rpc('admin_list_vendors'));
  assert.equal(vendor.pageStatus, 'pending');
  const approval = { ...plan, p_approve: true, p_submission_id: vendor.submissionId };
  assert.ok((await owner.rpc('admin_set_vendor_subscription', approval)).error);
  assert.ok((await admin.rpc('admin_set_vendor_subscription', { ...approval, p_submission_id: 'stale' })).error);
  await ok(owner.from('customer_pages').update({ headline: 'Private edit' }).eq('id', page.id));
  assert.equal(await ok(admin.rpc('admin_set_vendor_subscription', approval)), 'approved');
  assert.ok((await admin.rpc('admin_set_vendor_subscription', approval)).error);
  const approved = await ok(owner.dashboard('qr'));
  assert.equal(approved.codes.length, 1);
  assert.equal(approved.page.status, 'published');
  assert.equal((await ok(guest.rpc('get_public_customer_page', { p_slug: page.slug }))).headline, 'Hello');
  await ok(owner.from('customer_pages').update({ headline: 'Hello' }).eq('id', page.id));
  assert.equal(await ok(submit()), 'published');
  assert.equal((await ok(owner.dashboard('qr'))).codes.length, 1);
  await ok(owner.from('customer_page_links').insert({
    page_id: page.id, kind: 'google_review', label: 'Review', sort_order: 2, is_visible: true,
  }));
  assert.equal(await ok(publish()), page.slug);
  assert.deepEqual(await ok(guest.rpc('review_context', { p_slug: page.slug })), {
    category: 'Cafe', city: 'Kanpur', services: 'Espresso', enabled: true, businessId: business_id,
  });
  await ok(owner.from('customer_pages').update({ headline: 'Secret' }).eq('id',page.id));
  const read = () => guest.rpc('get_public_customer_page', { p_slug: page.slug });
  assert.equal((await ok(read())).headline, 'Hello');
  const qr = approved.codes[0];
  await ok(owner.from('customer_page_links').insert({
    page_id: page.id, kind: 'website', url: 'https://example.com', label: 'Website', sort_order: 1, is_visible: true,
  }));
  const editor = await ok(owner.dashboard('editor'));
  assert.equal(editor.links[0].label, 'Website');
  assert.equal(editor.page.id, page.id);
  assert.equal(editor.page.headline, 'Secret');
  assert.equal((await ok(other.dashboard('editor'))).business, null);
  const manager = await ok(owner.dashboard('qr'));
  assert.equal(manager.page.hasContent, true);
  assert.equal(manager.codes[0].code, qr.code);
  const vendors = await ok(admin.rpc('admin_list_vendors'));
  assert.equal(vendors[0].links[0].label, 'Website');
  assert.equal(vendors[0].qrCodes[0].code, qr.code);
  const landing = await ok(guest.rpc('get_qr_landing', { p_code: qr.code }));
  assert.equal(landing.content.headline, 'Hello');
  assert.equal(landing.slug, page.slug);
  assert.equal(landing.event.business_id, business_id);
  const scan = () => guest.rpc('track_public_qr_scan', { p_code: qr.code });
  assert.equal(await ok(scan()), page.slug);
  assert.equal(await ok(guest.rpc('track_public_qr_action', {
    p_slug: 'wrong-page', p_qr_code: qr.code, p_link_key: 'business-phone',
  })), null);
  await ok(guest.rpc('track_public_qr_action', { p_slug: page.slug, p_qr_code: qr.code, p_link_key: 'business-phone' }));
  const report = await ok(owner.rpc('get_business_qr_analytics', { p_business_id: business_id }));
  assert.equal(report.totalScans, 1);
  assert.equal(report.qrCodes[0].clicks, 1);
  await ok(admin.rpc('admin_set_vendor_subscription', { ...plan, p_status: 'paused' }));
  assert.ok((await createCode()).error);
  assert.equal(await ok(scan()), null);
  assert.equal(await ok(guest.rpc('get_qr_landing', { p_code: qr.code })), null);
  assert.equal(await ok(guest.rpc('review_context', { p_slug: page.slug })), null);
  assert.equal(await ok(read()), null);
  const allowed = await Promise.all(Array.from({ length: 5 }, () => consumeReviewLimit('visitor')));
  assert.equal(allowed.filter(Boolean).length, 3);
});
import { accountAuth } from './auth.js';
import bcrypt from 'bcryptjs';

test('direct signup, sign-in, session revocation and imported accounts', {
  skip: !process.env.MONGODB_TEST_URI && 'Requires Atlas test database',
}, async () => {
  // Use an isolated, randomly named database even when run without the other tests.
  const { MongoClient } = await import('mongodb');
  const { setServers } = await import('node:dns');
  if (process.env.ONEQR_NODE_DNS_SERVERS) setServers(process.env.ONEQR_NODE_DNS_SERVERS.split(','));
  const client = new MongoClient(process.env.MONGODB_TEST_URI);
  const name = 'oneqr_test_' + randomUUID().slice(0, 24);
  const db = client.db(name);
  try {
    await db.collection('users').createIndex({ email: 1 }, { unique: true });
    const cookies = new Map();
    const jar = {
      get: key => cookies.get(key),
      set: (key, value, options) => cookies.set(key, { value, options }),
      delete: key => cookies.delete(key),
    };
    const auth = () => accountAuth(jar, async () => db);
    const email = 'test@example.com', password = randomUUID();
    assert.equal((await auth().authenticate('signup',email,password)).error, null);
    const user = (await auth().getUser()).data.user;
    assert.equal(user.email, email);
    assert.ok(cookies.get('oneqr_session').options.httpOnly);
    const old = cookies.get('oneqr_session');
    await auth().signOut();
    cookies.set('oneqr_session', old);
    assert.equal((await auth().getUser()).data.user, null);
    assert.ok((await auth().authenticate('signup', email.toUpperCase(), randomUUID())).error);
    assert.ok((await auth().authenticate('login', email, randomUUID())).error);
    assert.equal((await auth().authenticate('login', email.toUpperCase(), password)).error, null);
    assert.equal((await auth().getUser()).data.user.id, user.id);
    await auth().signOut();
    const id = randomUUID();
    await db.collection('users').insertOne({ _id: id, id, email: 'old@example.com',
      passwordHash: await bcrypt.hash(password, 10), email_confirmed_at: null });
    assert.equal((await auth().authenticate('login','old@example.com', password)).error, null);
    assert.equal((await auth().getUser()).data.user.id, id);
  } finally {
    try { assert.equal(db.databaseName, name); await db.dropDatabase(); }
    finally { await client.close(); }
  }
});
