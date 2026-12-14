import assert from 'node:assert/strict';
import test from 'node:test';
import { containsSensitiveReviewDetails, normalizeReviewDraftInput } from './review-drafts.js';

test('normalizes a consented review draft request and removes duplicate aspects', () => {
  const input = normalizeReviewDraftInput({
    consented: true,
    rating: 5,
    aspects: ['staff', 'service', 'staff'],
    details: 'Staff explained the options clearly.',
    businessCategory: 'Clinic',
  });

  assert.deepEqual(input, {
    rating: 5,
    aspects: ['staff', 'service'],
    details: 'Staff explained the options clearly.',
    businessCategory: 'Clinic',
  });
});

test('requires consent, a valid rating, and at least one real detail', () => {
  assert.equal(normalizeReviewDraftInput({ rating: 5, aspects: ['staff'] }), null);
  assert.equal(normalizeReviewDraftInput({ consented: true, rating: 0, aspects: ['staff'] }), null);
  assert.equal(normalizeReviewDraftInput({ consented: true, rating: 5, aspects: [], details: 'short' }), null);
});

test('rejects unknown aspects and oversized input', () => {
  assert.equal(normalizeReviewDraftInput({
    consented: true,
    rating: 4,
    aspects: ['invented'],
    details: '',
  }), null);
  assert.equal(normalizeReviewDraftInput({
    consented: true,
    rating: 4,
    aspects: ['service'],
    details: 'x'.repeat(601),
  }), null);
});

test('blocks obvious personal contact details and exposed API credentials', () => {
  const apiKeyLikeText = `sk-${'x'.repeat(30)}`;
  assert.equal(containsSensitiveReviewDetails('Contact me at customer@example.com'), true);
  assert.equal(containsSensitiveReviewDetails('My phone number is +1 (415) 555-0198'), true);
  assert.equal(containsSensitiveReviewDetails('The staff were friendly and helpful.'), false);
  assert.equal(containsSensitiveReviewDetails(apiKeyLikeText), true);
});
import { reviewOptions } from './review-options.js';
import { generateDistinctDraft } from './distinct-drafts.js';

test('business-specific review options accept selected services only for the published category', () => {
  const agency = { category: 'Digital Marketing Agency', services: 'Local SEO, Google Ads, Local SEO' };
  const hotel = { category: 'Hotel & Hospitality' };
  const options = reviewOptions(agency.category, agency.services);
  assert.equal(options.filter(x => x.label === 'Google Ads').length, 1);
  assert.equal(options[0].label, 'Local SEO');
  assert.ok(reviewOptions(hotel.category).some(x => x.label === 'Check-in'));
  assert.ok(reviewOptions('Clinic & Doctor').some(x => x.label === 'Doctor consultation'));
  assert.ok(reviewOptions('Restaurant & Bar').some(x => x.label === 'Food taste'));
  const request = { consented: true, rating: 4, aspects: [options[0].value], businessCategory: 'Forged' };
  assert.equal(normalizeReviewDraftInput(request, agency).businessCategory, agency.category);
  assert.equal(normalizeReviewDraftInput(request, hotel), null);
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
