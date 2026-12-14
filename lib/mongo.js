import { MongoClient } from 'mongodb';
import { randomUUID, randomBytes } from 'node:crypto';
import { setServers } from 'node:dns';

async function connect() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri?.startsWith('mongodb+srv://')) throw new Error('Set MONGODB_URI to your MongoDB Atlas SRV connection string');
  // Optional process-wide override for machines whose DNS refuses SRV queries.
  const servers = process.env.ONEQR_NODE_DNS_SERVERS?.split(',').map(s => s.trim()).filter(Boolean);
  if (servers?.length) setServers(servers);
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, tls: true });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DB || 'oneqr');
    // Existing installations only need a single indexed check on a cold start.
    const schema = db.collection('oneqr_schema');
    const revision = 'indexes-v1';
    if (await schema.findOne({ _id: revision })) return db;
    // One command per collection, issued concurrently on cold starts.
    const unique = key => ({ key: { [key]: 1 }, unique: true });
    const owner = { key: { owner: 1 } };
    const ttl = { key: { expires: 1 }, expireAfterSeconds: 0 };
    const indexes = {
      businesses: [unique('id'), unique('owner')],
      customer_pages: [unique('id'), unique('business_id'), unique('slug'), owner],
      customer_page_links: [unique('id'), owner, { key: { page_id: 1 } }],
      dynamic_qr_codes: [unique('id'), unique('code'), owner, { key: { business_id: 1 } }],
      review_limits: [ttl], users: [unique('email')], sessions: [ttl], auth_limits: [ttl],
      events: [{ key: { business_id: 1 } }],
    };
    await Promise.all(Object.entries(indexes).map(([table, specs]) => db.collection(table).createIndexes(specs)));
    await schema.updateOne({ _id: revision }, { $setOnInsert: { created: new Date() } }, { upsert: true });
    return db;
  } catch (error) {
    await client.close();
    throw error;
  }
}

export function database() {
  return globalThis.oneQrConnection ??= connect().catch(error => {
    delete globalThis.oneQrConnection;
    throw error;
  });
}

export async function consumeReviewLimit(hash) {
  const bucket = Math.floor(Date.now() / 600000);
  const result = await (await database()).collection('review_limits').findOneAndUpdate(
    { _id: hash + ':' + bucket },
    { $inc: { count: 1 }, $setOnInsert: { expires: new Date(Date.now() + 86400000) } },
    { upsert: true, returnDocument: 'after' },
  );
  return result.count <= 3;
}

class InputError extends Error {}
function check(condition, message = 'Invalid request') {
  if (!condition) throw new InputError(message);
}
async function result(operation) {
  try { return { data: await operation(), error: null }; }
  catch (error) {
    if (!(error instanceof InputError)) console.error('MongoDB operation failed', error.name, error.code);
    return { data: null, error: { message: error instanceof InputError ? error.message : 'Database operation failed' } };
  }
}

// Keep the existing server action query interface. Only server code chooses fields and collections.
function ownerQuery(table, identify) {
  check(['businesses','customer_pages','customer_page_links','dynamic_qr_codes'].includes(table));
  const filter = {}, sort = {};
  let insert, update, limit = 0, one = false, projection;
  async function execute() {
    const { id: owner } = await identify();
    const db = await database();
    const collection = db.collection(table);
    const where = { ...filter, owner };
    if (insert) {
      check(table !== 'businesses');
      if (table === 'customer_pages') {
        check(await db.collection('businesses').findOne({ id: insert.business_id, owner }));
        insert.slug = randomBytes(12).toString('hex');
        insert.status = 'draft';
      } else {
        const page = await db.collection('customer_pages').findOne({ id: insert.page_id, owner });
        check(page);
        if (table === 'dynamic_qr_codes') {
          check(page.business_id === insert.business_id && page.status === 'published' && page.published_content);
          check(active(await db.collection('businesses').findOne({ id: page.business_id, owner })), 'Approval required');
          insert.code = randomBytes(16).toString('hex');
          insert.status = 'active';
        }
      }
      const doc = { ...insert, owner, id: randomUUID(), created_at: new Date().toISOString() };
      await collection.insertOne(doc);
      where.id = doc.id;
    }
    if (table === 'dynamic_qr_codes' && update?.status === 'active') {
      check(active(await db.collection('businesses').findOne({ owner })), 'Approval required');
    }
    if (update) await collection.updateMany(where, { $set: update });
    const rows = await collection.find(where, { projection }).sort(sort).limit(limit).toArray();
    return one ? rows[0] ?? null : rows;
  }
  return {
    select(fields) {
      projection = { _id: 0 };
      for (const key of fields.replace(/\([^)]*\)/g, '').split(',')) projection[key] = 1;
      return this;
    },
    eq(key, value) { check(typeof value === 'string'); filter[key] = value; return this; },
    order(key, options) { sort[key] = options?.ascending === false ? -1 : 1; return this; },
    limit(n) { limit = n; return this; },
    insert(row) { insert = { ...row }; return this; },
    update(row) { update = row; return this; },
    maybeSingle() { one = true; return this; },
    single() { one = true; return this; },
    then(resolve, reject) { return result(execute).then(resolve, reject); },
  };
}

function active(b) {
  return b?.subscription_status === 'active' && Date.parse(b.expires_at) > Date.now();
}
const camel = obj => Object.fromEntries(Object.entries(obj).map(([k,v]) => [k.replace(/_(.)/g, (_,c) => c.toUpperCase()),v]));
const pick = (obj, keys) => Object.fromEntries(keys.split(' ').map(key => [key, obj[key] || null]));
const contacts = 'phone email website_url location_text location_url review_city review_services';
const details = 'headline description offer_text wifi_ssid wifi_password';

async function pageContent(db, b, page, session) {
  check(page && b);
  const links = await db.collection('customer_page_links').find({ page_id: page.id, is_visible: true },
    { session, projection: { _id: 0, id: 1, kind: 1, label: 1, url: 1, sort_order: 1 } }).sort({ sort_order: 1 }).toArray();
  for (const link of links) {
    if (link.kind === 'google_review') link.url = b.review_url;
    check(/^https:\/\//i.test(link.url || ''), 'Check link URL');
  }
  const content = {
    businessName: b.name, businessCategory: b.category, ...camel(pick(b, contacts)),
    ...camel(pick(page, details)), profileEmoji: b.business_branding.profile_emoji,
    primaryColor: b.business_branding.primary_color, profileImageUrl: b.business_branding.logo_url || null, links,
  };
  return content;
}

async function publish(db, b, page, session, snapshot) {
  check(active(b), 'An active subscription is required');
  const content = snapshot || await pageContent(db, b, page, session);
  await db.collection('customer_pages').updateOne({ id: page.id, owner: b.owner }, {
    $set: { published_content: content, status: 'published' }, $unset: { pending_content: '', submitted_at: '', submission_id: '' },
  }, { session });
  return page.slug;
}

async function ensureMainQr(db, b, page, session) {
  const codes = db.collection('dynamic_qr_codes');
  const scope = { owner: b.owner, business_id: b.id, page_id: page.id };
  if (await codes.findOne({ ...scope, status: 'active' }, { session })) return;
  await codes.insertOne({
    ...scope, id: randomUUID(), code: randomBytes(16).toString('hex'), status: 'active',
    name: b.name + ' Main QR', created_at: new Date().toISOString(),
  }, { session });
}

// A draft saved after submission must not silently replace the version sent for approval.
async function submitPage(db, owner, id) {
  return db.client.withSession(session => session.withTransaction(async () => {
    const business = await db.collection('businesses').findOne({ owner }, { session });
    check(business);
    const pages = db.collection('customer_pages');
    const page = await pages.findOne({ id, owner, business_id: business.id }, { session });
    const content = await pageContent(db, business, page, session);
    if (!active(business)) {
      await pages.updateOne({ id, owner }, {
        $set: { status: 'pending', pending_content: content, submitted_at: new Date(), submission_id: randomUUID() },
      }, { session });
      return 'pending';
    }
    await publish(db, business, page, session, content);
    await ensureMainQr(db, business, page, session);
    return 'published';
  }));
}

async function publicRequest(db, name, p) {
  const landing = name === 'get_qr_landing';
  const scan = landing || name === 'track_public_qr_scan';
  const review = name === 'review_context';
  const read = review || name === 'get_public_customer_page';
  const pipeline = read ? [
    { $match: { slug: p.slug, status: 'published' } },
  ] : [
    { $match: { code: scan ? p.code : p.qr_code, status: 'active' } },
    { $lookup: { from: 'customer_pages', localField: 'page_id', foreignField: 'id', as: 'page' } },
    { $unwind: '$page' },
    { $match: { 'page.status': 'published', ...(!scan && { 'page.slug': p.slug }),
      $expr: { $eq: ['$business_id', '$page.business_id'] } } },
    { $project: { qr: '$id', business_id: 1, slug: '$page.slug', published_content: '$page.published_content' } },
  ];
  pipeline.push({ $lookup: {
    from: 'businesses', localField: 'business_id', foreignField: 'id', as: 'business',
    pipeline: [{ $project: { subscription_status: 1, expires_at: 1 } }],
  } });
  if (landing || (read && !review)) {
    pipeline.push(
      { $set: { imageId: { $arrayElemAt: [{ $split: [{ $ifNull: ['$published_content.profileImageUrl', ''] }, '/api/images/'] }, 1] } } },
      { $lookup: { from: 'images', localField: 'imageId', foreignField: '_id',
        pipeline: [{ $project: { _id: 0, thumbnail: 1 } }], as: 'avatar' } },
    );
  }
  const [page] = await db.collection(read ? 'customer_pages' : 'dynamic_qr_codes').aggregate(pipeline).toArray();
  if (!page?.published_content || !active(page.business[0])) return null;
  const content = page.published_content;
  if (review) return {
    businessId: page.business_id, category: content.businessCategory, city: content.reviewCity,
    services: content.reviewServices, enabled: content.links?.some(link => link.kind === 'google_review' && link.url),
  };
  if (page.avatar?.[0]?.thumbnail) content.profileImageUrl = page.avatar[0].thumbnail;
  if (read) return content;
  if (landing) return { content, slug: page.slug, event: { business_id: page.business_id, qr: page.qr, type: 'scans' } };
  const event = { business_id: page.business_id, qr: page.qr, type: scan ? 'scans' : 'clicks' };
  if (!scan) {
    const fallback = {
      'business-phone': ['phone','call','Call us'], 'business-email': ['email','email','Email us'],
      'business-website': ['websiteUrl','website','Website'], 'business-directions': ['locationUrl','directions','Get directions'],
    }[p.link_key];
    const link = content.links.find(l => l.id === p.link_key);
    if (!link && !(fallback && content[fallback[0]])) return null;
    event.kind = link?.kind ?? fallback[1];
    event.label = link?.label ?? fallback[2];
  }
  await db.collection('events').insertOne(event);
  return page.slug;
}

async function analytics(db, business_id) {
  const codes = db.collection('dynamic_qr_codes').find({ business_id }).toArray();
  const grouped = db.collection('events').aggregate([
    { $match: { business_id } },
    { $group: { _id: { qr: '$qr', type: '$type', kind: '$kind', label: '$label' }, count: { $sum: 1 } } },
  ]).toArray();
  const [qrRows, eventRows] = await Promise.all([codes, grouped]);
  function totals(rows) {
    const actions = [];
    let scans = 0, clicks = 0;
    for (const { _id: { type, kind, label }, count } of rows) {
      if (type === 'scans') scans += count;
      else {
        clicks += count;
        const existing = actions.find(a => a.kind === kind && a.label === label);
        if (existing) existing.clicks += count;
        else actions.push({ kind, label, clicks: count });
      }
    }
    return { scans, clicks, actions: actions.sort((a,b) => b.clicks - a.clicks) };
  }
  const { scans, clicks, actions } = totals(eventRows);
  return { totalScans: scans, totalClicks: clicks, actions,
    qrCodes: qrRows.map(({ id, code, name }) => ({ id, code, name, ...totals(eventRows.filter(row => row._id.qr === id)) })),
  };
}

async function admin(db, name, p) {
  const businesses = db.collection('businesses');
  const pages = db.collection('customer_pages');
  const links = db.collection('customer_page_links');
  if (name === 'admin_list_vendors') {
    const vendors = [];
    const cursor = businesses.aggregate([
      { $sort: { created_at: -1 } },
      { $lookup: { from: 'customer_pages', localField: 'id', foreignField: 'business_id', as: 'pages' } },
      { $lookup: { from: 'customer_page_links', localField: 'pages.id', foreignField: 'page_id',
        pipeline: [{ $sort: { sort_order: 1 } }], as: 'rows' } },
      { $lookup: { from: 'dynamic_qr_codes', localField: 'id', foreignField: 'business_id', as: 'codes' } },
    ]);
    for await (const { pages: [page], rows, codes, ...b } of cursor) {
      vendors.push({
        ...camel(b), ...camel(b.business_branding), ...camel(pick(page ?? {}, details)),
        tenantId: b.id, businessId: b.id, businessName: b.name, ownerUserId: b.owner,
        submissionId: page?.submission_id, submission: page?.pending_content,
        tenantStatus: 'active', pageStatus: page?.status, profileImageUrl: b.business_branding.logo_url,
        links: rows.map(l => ({ id: l.id, label: l.label, kind: l.kind, visible: l.is_visible,
          url: l.kind === 'google_review' ? b.review_url : l.url })),
        qrCodes: codes.map(q => camel(pick(q,'name code status created_at'))),
      });
    }
    return vendors;
  }
  const b = await businesses.findOne({ id: p.tenant_id });
  check(b);
  if (name === 'admin_set_vendor_subscription') {
    const start = new Date(), end = new Date(start);
    end.setUTCMonth(start.getUTCMonth() + p.months);
    if (end.getUTCDate() !== start.getUTCDate()) end.setUTCDate(0);
    const plan = { plan_name: p.plan_name, plan_months: p.months, subscription_status: p.status };
    if (p.status === 'active' || !b.starts_at) Object.assign(plan, { starts_at: start.toISOString(), expires_at: end.toISOString() });
    return db.client.withSession(session => session.withTransaction(async () => {
      const page = await pages.findOne({ business_id: b.id, owner: b.owner }, { session });
      const approve = page?.status === 'pending' && p.status === 'active';
      if (approve) check(p.approve === true && page.pending_content && p.submission_id === page.submission_id, 'Review the submission before approval');
      if (p.approve) check(approve, 'This request is no longer pending');
      await businesses.updateOne({ id: b.id }, { $set: plan }, { session });
      if (!approve) return 'subscription';
      await publish(db, { ...b, ...plan }, page, session, page.pending_content);
      await ensureMainQr(db, b, page, session);
      return 'approved';
    }));
  }
  check(name === 'admin_update_vendor' && b.id === p.business_id && p.business_name);
  for (const url of [p.website_url,p.review_url,p.location_url,...p.links.map(l => l.url)]) {
    if (url) check(/^https:\/\//i.test(url), 'HTTPS required');
  }
  const page = await pages.findOne({ business_id: b.id });
  const changes = { ...pick(p, contacts + ' category review_url tenant_name owner_name owner_phone'), name: p.business_name,
    business_branding: { ...b.business_branding, ...pick(p,'profile_emoji primary_color') } };
  await businesses.updateOne({ id: b.id }, { $set: changes });
  if (page) {
    const fields = pick(p, details);
    await pages.updateOne({ id: page.id }, { $set: fields });
    for (const l of p.links) {
      await links.updateOne({ id: l.link_id, page_id: page.id },
        { $set: { label: l.label, url: l.url, is_visible: l.visible } });
    }
    if (page.status === 'published' && active(b)) await publish(db, { ...b,...changes }, { ...page,...fields });
  }
  return true;
}

export function applicationClient(auth) {
  let identity, adminCheck;
  async function identify() {
    identity ??= auth.getUser();
    const { data, error } = await identity;
    check(!error && data?.user?.id, 'Sign in required');
    return data.user;
  }
  async function run(name, args) {
    const p = Object.fromEntries(Object.entries(args).map(([k,v]) => [k.replace(/^p_/,''),v]));
    if (['get_qr_landing','review_context','track_public_qr_scan','track_public_qr_action','get_public_customer_page'].includes(name)) {
      return publicRequest(await database(), name, p);
    }
    const user = await identify();
    const owner = user.id;
    const db = await database();
    if (name === 'is_super_admin' || name.startsWith('admin_')) {
      const allowed = (process.env.ONEQR_ADMIN_IDS || '').split(',').map(id => id.trim()).includes(owner)
        || Boolean(await (adminCheck ??= db.collection('super_admins').findOne({ user_id: owner })));
      if (name === 'is_super_admin') return allowed;
      check(allowed);
      return admin(db, name, p);
    }
    if (name === 'submit_customer_page') return submitPage(db, owner, p.page_id);
    const businesses = db.collection('businesses');
    if (name === 'save_business_profile_details') {
      const b = await businesses.findOneAndUpdate({ owner }, {
        $setOnInsert: { id: randomUUID(), tenant_name: p.name, created_at: new Date().toISOString(),
          subscription_status: 'unassigned', 'business_branding.primary_color': '#1e3a68' },
        $set: { ...pick(p, contacts + ' name category review_url'), owner_email: user.email,
          'business_branding.profile_emoji': p.profile_emoji },
      }, { upsert: true, returnDocument: 'after' });
      return b.id;
    }
    const b = await businesses.findOne({ owner });
    check(b);
    if (name === 'publish_customer_page') {
      return publish(db, b, await db.collection('customer_pages').findOne({ owner, id: p.page_id, business_id: b.id }));
    }
    check(b.id === p.business_id);
    if (name === 'get_business_qr_analytics') return analytics(db, b.id);
    if (name === 'save_business_profile_image') {
      const id = randomUUID();
      const { profileThumbnail } = await import('./profile-thumbnail.js');
      const thumbnail = await profileThumbnail(p.bytes);
      await db.collection('images').insertOne({ _id: id, owner, bytes: p.bytes, mime: p.mime, thumbnail });
      await businesses.updateOne({ owner }, { $set: { 'business_branding.logo_url': '/api/images/' + id } });
      return true;
    }
    throw new InputError('Unknown operation');
  }
  async function dashboard(view) {
    const { id: owner } = await identify();
    const db = await database();
    const pipeline = [{ $match: { owner } }];
    if (view !== 'analytics') {
      pipeline.push({ $lookup: {
        from: 'customer_pages', localField: 'id', foreignField: 'business_id', as: 'pages',
        pipeline: [{ $match: { owner } }, { $project: {
          _id: 0, id: 1, slug: 1, status: 1,
          ...(view === 'editor' && { headline: 1, description: 1, offer_text: 1, wifi_ssid: 1, wifi_password: 1 }),
          ...(view === 'qr' && { hasContent: { $ne: [{ $ifNull: ['$published_content', null] }, null] } }),
        } }],
      } });
    }
    if (view === 'editor') {
      pipeline.push({ $lookup: {
        from: 'customer_page_links', localField: 'pages.id', foreignField: 'page_id', as: 'links',
        pipeline: [{ $match: { owner } }, { $sort: { sort_order: 1, created_at: 1 } }, { $project: { _id: 0, id: 1, kind: 1, label: 1, url: 1, sort_order: 1, is_visible: 1 } }],
      } });
    }
    if (view === 'qr') {
      pipeline.push({ $lookup: {
        from: 'dynamic_qr_codes', localField: 'id', foreignField: 'business_id', as: 'codes',
        pipeline: [{ $match: { owner } }, { $sort: { created_at: -1 } }, { $project: { _id: 0, id: 1, code: 1, name: 1, status: 1, created_at: 1 } }],
      } });
    }
    pipeline.push({ $project: { _id: 0, id: 1, name: 1, category: 1, subscription_status: 1, expires_at: 1, review_url: 1, phone: 1, email: 1,
      website_url: 1, review_city: 1, review_services: 1, location_text: 1, location_url: 1, business_branding: 1, pages: 1, links: 1, codes: 1 } });
    const [row] = await db.collection('businesses').aggregate(pipeline).toArray();
    if (!row) return { business: null, page: null, links: [], codes: [] };
    const { pages = [], links = [], codes = [], ...business } = row;
    return { business, page: pages[0] ?? null, links, codes, approved: active(business) };
  }
  return { auth, dashboard: view => result(() => dashboard(view)), from: table => ownerQuery(table, identify), rpc: (name, args = {}) => result(() => run(name,args)) };
}
