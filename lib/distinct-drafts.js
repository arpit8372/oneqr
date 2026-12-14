import { createHash, randomInt } from 'node:crypto';

const openings = [
  'Start with a specific selected detail and finish with the overall impression.',
  'Give the overall impression first, then illustrate it with a selected aspect.',
  'Write a short conversational observation about the experience in one or two sentences.',
  'Focus on the aspect most relevant to the rating. Use plain, direct language.',
];

export async function generateDistinctDraft(db, businessId, generate) {
  if (!businessId) throw new Error('Missing business ID');
  const start = randomInt(openings.length);
  for (let attempt = 0; attempt < 3; attempt++) {
    const draft = await generate(openings[(start + attempt) % openings.length]);
    const normalized = draft.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
    if (!normalized) continue;
    const fingerprint = createHash('sha256').update(businessId + ':' + normalized).digest('hex');
    try {
      // MongoDB's unique _id prevents simultaneous requests returning the same draft.
      await db.collection('review_fingerprints').insertOne({ _id: fingerprint });
      return draft;
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  return null;
}
