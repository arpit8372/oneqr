import assert from 'node:assert/strict';
import test from 'node:test';
import { containsSensitiveReviewDetails, normalizeReviewDraftInput } from './review-drafts.js';

import { reviewOptions } from './review-options.js';
import { generateDistinctDraft } from './distinct-drafts.js';

const context = { category: 'Digital Marketing Agency', city: 'Kanpur', services: 'Local SEO, Google Ads, Local SEO' };
const request = { consented: true, rating: 4, services: ['Google Ads'], experiences: ['Clear reporting'] };

test('keeps services and feedback separate and uses the published city automatically', () => {
  const input = normalizeReviewDraftInput({ ...request, services: ['Google Ads', 'Google Ads'],
    experiences: ['Clear reporting', 'Slow response'], city: 'Fake', includeCity: false }, context);
  assert.deepEqual(input, { rating: 4, servicesUsed: ['Google Ads'], customerExperience: ['Clear reporting', 'Slow response'],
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
  const hotel = reviewOptions('Hotel & Hospitality');
  assert.ok(hotel.services.includes('Room stay'));
  assert.ok(hotel.experiences.includes('Clean room'));
  assert.equal(normalizeReviewDraftInput(request, { category: 'Hotel' }), null);
  assert.ok(reviewOptions('Clinic & Doctor').services.includes('Doctor consultation'));
  assert.ok(reviewOptions('Restaurant & Bar').experiences.includes('Tasty food'));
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
