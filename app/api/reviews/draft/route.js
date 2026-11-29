import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import {
  containsSensitiveReviewDetails,
  normalizeReviewDraftInput,
} from '../../../../lib/review-drafts';

export const runtime = 'nodejs';

const aspectLabels = {
  staff: 'staff',
  service: 'service',
  quality: 'product or work quality',
  value: 'value for money',
  cleanliness: 'cleanliness',
  atmosphere: 'atmosphere',
  wait_time: 'wait time',
  issue_resolution: 'how an issue was handled',
};

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function getClientAddress(request) {
  const directAddress = request.headers.get('x-real-ip')?.trim();
  if (directAddress) return directAddress;
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null;
}

export async function POST(request) {
  const origin = request.headers.get('origin');
  if (!origin) return jsonResponse({ error: 'invalid_origin' }, 403);
  try {
    if (new URL(origin).origin !== new URL(request.url).origin) {
      return jsonResponse({ error: 'invalid_origin' }, 403);
    }
  } catch {
    return jsonResponse({ error: 'invalid_origin' }, 403);
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > 8192) return jsonResponse({ error: 'request_too_large' }, 413);

  const reader = request.body?.getReader();
  if (!reader) return jsonResponse({ error: 'invalid_request' }, 400);
  const bodyChunks = [];
  let bodySize = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bodySize += value.byteLength;
      if (bodySize > 8192) {
        await reader.cancel();
        return jsonResponse({ error: 'request_too_large' }, 413);
      }
      bodyChunks.push(Buffer.from(value));
    }
  } catch (error) {
    console.error('Review draft request body could not be read:', error);
    return jsonResponse({ error: 'invalid_request' }, 400);
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.concat(bodyChunks).toString('utf8'));
  } catch {
    return jsonResponse({ error: 'invalid_request' }, 400);
  }
  if (containsSensitiveReviewDetails(payload?.details)) {
    return jsonResponse({ error: 'remove_personal_details' }, 400);
  }
  const input = normalizeReviewDraftInput(payload);
  if (!input) return jsonResponse({ error: 'invalid_review_details' }, 400);

  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!openAiKey || !supabaseUrl || !supabaseServiceKey) {
    return jsonResponse({ error: 'review_drafts_not_configured' }, 503);
  }

  const clientAddress = getClientAddress(request);
  if (!clientAddress) return jsonResponse({ error: 'rate_limit_unavailable' }, 503);

  const visitorHash = createHmac('sha256', openAiKey).update(clientAddress).digest('hex');
  const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  let allowed;
  let rateLimitError;
  try {
    const result = await adminClient.rpc('consume_review_draft_rate_limit', {
      p_visitor_hash: visitorHash,
    });
    allowed = result.data;
    rateLimitError = result.error;
  } catch (error) {
    console.error('Review draft rate limit request failed:', error);
    return jsonResponse({ error: 'rate_limit_unavailable' }, 503);
  }
  if (rateLimitError) {
    console.error('Review draft rate limit failed:', rateLimitError);
    return jsonResponse({ error: 'rate_limit_unavailable' }, 503);
  }
  if (allowed !== true) return jsonResponse({ error: 'rate_limited' }, 429);

  const reviewFacts = {
    rating: input.rating,
    selectedAspects: input.aspects.map((aspect) => aspectLabels[aspect]),
    businessCategory: input.businessCategory,
    customerNotes: input.details,
  };
  let openAiResponse;
  try {
    openAiResponse = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENAI_REVIEW_MODEL || 'gpt-6-luna',
        store: false,
        reasoning: { effort: 'none' },
        max_output_tokens: 180,
        input: [
          {
            role: 'developer',
            content: [{
              type: 'input_text',
              text: [
              'Write one concise, natural first-person Google review draft based only on the customer-provided rating, selected aspects, and notes.',
              'Match the language of the customer notes when they are present; otherwise use simple English.',
              'Reflect the selected rating honestly, including constructive criticism for lower ratings.',
              'Do not invent names, locations, services, outcomes, dates, or other facts.',
              'Mention the business category only if it reads naturally. Never stuff keywords or claim that the review will improve search ranking.',
              'Avoid generic praise and use the specific details supplied. Return only the editable review text, with no quotation marks or explanation.',
              ].join(' '),
            }],
          },
          {
            role: 'user',
            content: [{ type: 'input_text', text: JSON.stringify(reviewFacts) }],
          },
        ],
      }),
      signal: AbortSignal.timeout(20000),
      cache: 'no-store',
    });
  } catch (error) {
    console.error('OpenAI review draft request failed:', error);
    return jsonResponse({ error: 'draft_generation_failed' }, 502);
  }

  if (!openAiResponse.ok) {
    console.error(
      'OpenAI review draft failed:',
      openAiResponse.status,
      openAiResponse.headers.get('x-request-id') || 'no request id',
    );
    return jsonResponse({ error: 'draft_generation_failed' }, 502);
  }

  let result;
  try {
    result = await openAiResponse.json();
  } catch (error) {
    console.error('OpenAI review draft response was not valid JSON:', error);
    return jsonResponse({ error: 'draft_generation_failed' }, 502);
  }

  const draft = Array.isArray(result?.output)
    ? result.output
      .filter((item) => item?.type === 'message' && item.role === 'assistant')
      .flatMap((item) => Array.isArray(item.content) ? item.content : [])
      .filter((item) => item?.type === 'output_text' && typeof item.text === 'string')
      .map((item) => item.text)
      .join('')
      .trim()
    : '';
  if (typeof draft !== 'string' || !draft || draft.length > 1200) {
    console.error('OpenAI returned an unusable review draft.');
    return jsonResponse({ error: 'draft_generation_failed' }, 502);
  }

  return jsonResponse({ draft }, 200);
}
