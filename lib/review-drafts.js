import { reviewOptions } from './review-options.js';

export function containsSensitiveReviewDetails(details) {
  if (typeof details !== 'string') return false;
  return /[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:\+?\d[\s().-]*){9,15}\b|\bsk-[a-z0-9_-]{20,}\b/i.test(details);
}

export function normalizeReviewDraftInput(payload, context) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || payload.consented !== true) {
    return null;
  }

  if (!Number.isInteger(payload.rating) || payload.rating < 1 || payload.rating > 5) {
    return null;
  }

  const category = context ? context.category : payload.businessCategory;
  const allowedAspects = new Set(reviewOptions(category, context?.services).map(option => option.value));
  if (
    !Array.isArray(payload.aspects) ||
    payload.aspects.length > allowedAspects.size ||
    payload.aspects.some((aspect) => typeof aspect !== 'string' || !allowedAspects.has(aspect))
  ) {
    return null;
  }

  const details = typeof payload.details === 'string' ? payload.details.trim() : '';
  const businessCategory = typeof category === 'string'
    ? category.trim()
    : '';
  if (
    details.length > 600 ||
    businessCategory.length > 80 ||
    containsSensitiveReviewDetails(details)
  ) {
    return null;
  }

  const aspects = [...new Set(payload.aspects)];
  if (!aspects.length && details.length < 10) return null;

  return { rating: payload.rating, aspects, details, businessCategory };
}
