import assert from 'node:assert/strict';
import test from 'node:test';
import { containsSensitiveReviewDetails, normalizeReviewDraftInput } from './review-drafts.js';

import { reviewOptions } from './review-options.js';
import { generateDistinctDraft } from './distinct-drafts.js';

const context = { category: 'Digital Marketing Agency', city: 'Kanpur', services: 'Local SEO, Google Ads, Local SEO' };
const request = { consented: true, rating: 4, services: ['Google Ads'], experiences: ['Clear reporting'] };

test('keeps services and feedback separate and uses the published city automatically', () => {
  const input = normalizeReviewDraftInput({ ...request, services: ['Google Ads', 'Google Ads'],
    experiences: ['Clear reporting', 'Regular updates'], city: 'Fake', includeCity: false }, context);
  assert.deepEqual(input, { rating: 4, servicesUsed: ['Google Ads'], customerExperience: ['Clear reporting', 'Regular updates'],
    customerNotes: '', businessCategory: context.category, city: 'Kanpur' });
  assert.equal(normalizeReviewDraftInput(request, { ...context, city: '' }).city, null);
});

test('requires consent, rating, service and independent feedback or notes', () => {
  for (const invalid of [{ consented: false }, { rating: 0 }, { services: [] }, { experiences: [] },
    { experiences: ['Google Ads'] }, { services: ['Clear reporting'] }, { details: 'x'.repeat(601) }]) {
    assert.equal(normalizeReviewDraftInput({ ...request, ...invalid }, context), null);
  }
  const notes = normalizeReviewDraftInput({ ...request, services: ['Other'], experiences: [], details: 'They responded on time.' }, context);
  assert.deepEqual(notes.servicesUsed, []);
  assert.equal(notes.customerNotes, 'They responded on time.');
});

test('category services and experience options are validated on the server', () => {
  const agency = reviewOptions(context.category, context.services);
  assert.equal(agency.services.filter(label => label === 'Google Ads').length, 1);
  assert.equal(agency.services[0], 'Local SEO');
  const hotel = reviewOptions('Hotel & Hospitality', '', ['Room stay']);
  assert.ok(hotel.services.includes('Room stay'));
  assert.ok(hotel.experiences.includes('Clean room'));
  assert.equal(normalizeReviewDraftInput(request, { category: 'Hotel' }), null);
  assert.ok(reviewOptions('Clinic & Doctor').services.includes('Doctor consultation'));
  assert.ok(reviewOptions('Restaurant & Bar', '', ['Dine-in']).experiences.includes('Tasty food'));
});

test('blocks obvious personal contact details and exposed API credentials', () => {
  const apiKeyLikeText = `sk-${'x'.repeat(30)}`;
  assert.equal(containsSensitiveReviewDetails('Contact me at customer@example.com'), true);
  assert.equal(containsSensitiveReviewDetails('My phone number is +1 (415) 555-0198'), true);
  assert.equal(containsSensitiveReviewDetails('The staff were friendly and helpful.'), false);
  assert.equal(containsSensitiveReviewDetails(apiKeyLikeText), true);
});

test('duplicate drafts retry per business and never return a repeated draft on exhaustion', async () => {
  const hashes = new Set();
  const db = { collection: () => ({ insertOne: async doc => {
    assert.deepEqual(Object.keys(doc), ['_id']);
    if (hashes.has(doc._id)) throw Object.assign(new Error(), { code: 11000 });
    hashes.add(doc._id);
  } }) };
  const fixed = async () => 'Clean room!';
  assert.equal(await generateDistinctDraft(db, 'a', fixed), 'Clean room!');
  assert.equal(await generateDistinctDraft(db, 'b', fixed), 'Clean room!');
  assert.equal(await generateDistinctDraft(db, 'a', async () => ' CLEAN   room.'), null);
  const drafts = ['Clean room!', 'I liked the room cleanliness.'];
  assert.equal(await generateDistinctDraft(db, 'a', async () => drafts.shift()), 'I liked the room cleanliness.');
});

test('highlights follow selected services, including a vendor-defined airport pickup', () => {
  const hotel = { category: 'Hotel', services: 'Airport pickup' };
  const highlights = services => reviewOptions(hotel.category, hotel.services, services).experiences;
  assert.deepEqual(highlights([]), []);
  assert.ok(highlights(['Airport pickup']).includes('On-time pickup'));
  assert.ok(!highlights(['Airport pickup']).includes('Clean room'));
  const both = highlights(['Room stay', 'Airport pickup']);
  assert.ok(both.includes('Clean room') && both.includes('On-time pickup'));
  assert.equal(normalizeReviewDraftInput({ ...request, services: ['Airport pickup'], experiences: ['Clean room'] }, hotel), null);
  assert.equal(normalizeReviewDraftInput({ ...request, experiences: ['Slow response'] }, context), null);
  const notes = normalizeReviewDraftInput({ ...request, rating: 2, experiences: [], details: 'The reply took too long.' }, context);
  assert.equal(notes.customerNotes, 'The reply took too long.');
});

test('each preset service offers distinct highlights without the old negative suggestions', () => {
  const categories = ['Marketing agency', 'Hotel', 'Dentist', 'Clinic', 'Bakery', 'Restaurant', 'Salon',
    'Gym', 'Real Estate', 'Education', 'Automobile', 'Retail', 'IT, Tech & Agency', 'Professional', 'Local service'];
  for (const category of categories) {
    for (const label of reviewOptions(category).services) {
      const { experiences } = reviewOptions(category, '', [label]);
      assert.equal(new Set(experiences).size, experiences.length);
      if (label !== 'Other') assert.ok(experiences.length > 6, label);
      assert.doesNotMatch(experiences.join(' '), /slow|missed|unclear|unexpected|expensive|unhelpful|confusing|rushed|limited|noisy|bland|crowded/i);
    }
  }
});
