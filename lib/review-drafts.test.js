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
