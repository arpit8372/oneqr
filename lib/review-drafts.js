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

  const businessCategory = context?.category?.trim() || '';
  const city = context?.city?.trim() || null;
  if (!Array.isArray(payload.services) || !payload.services.length || payload.services.length > 14) return null;
  const options = reviewOptions(businessCategory, context?.services, payload.services);
  const valid = (values, choices) => Array.isArray(values) && values.length <= choices.length
    && values.every(value => choices.includes(value));
  if (!valid(payload.services, options.services)
    || !valid(payload.experiences, options.experiences)) return null;

  const details = typeof payload.details === 'string' ? payload.details.trim() : '';
  if (details.length > 600 || businessCategory.length > 80 ||
      [details, city, businessCategory, ...payload.services].some(containsSensitiveReviewDetails)) return null;
  if (!payload.experiences.length && details.length < 10) return null;

  return {
    rating: payload.rating,
    servicesUsed: [...new Set(payload.services)].filter(value => value.toLowerCase() !== 'other'),
    customerExperience: [...new Set(payload.experiences)],
    customerNotes: details,
    businessCategory,
    city,
  };
}
