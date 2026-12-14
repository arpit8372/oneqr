import QRCode from 'qrcode';
import { isConfigured, getClient } from '../../../../lib/client';
import { getAppOrigin } from '../../../../lib/app-origin';

export async function GET(request, { params }) {
  if (!isConfigured()) return new Response('MongoDB Atlas is not configured.', { status: 503 });
  const { code } = await params;
  const client = await getClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) return new Response('Sign in required.', { status: 401 });

  const { data, error } = await client.dashboard('qr');
  if (!error && !data?.approved) return new Response('QR approval required.', { status: 403 });
  const qr = data?.codes?.find(item => item.code === code);
  if (error) return new Response('Could not load this QR code.', { status: 500 });
  if (!qr) return new Response('QR code not found.', { status: 404 });

  const url = new URL(request.url);
  const format = url.searchParams.get('format') ?? 'png';
  if (!['png', 'svg'].includes(format)) return new Response('Unsupported QR format.', { status: 400 });
  const target = `${getAppOrigin()}/q/${qr.code}`;
  const headers = new Headers({
    'Cache-Control': 'private, max-age=300, stale-while-revalidate=3600',
    'Content-Type': format === 'svg' ? 'image/svg+xml; charset=utf-8' : 'image/png',
  });
  if (url.searchParams.get('download') === '1') {
    headers.set('Content-Disposition', `attachment; filename="single-qr-${qr.code}.${format}"`);
  }
  let image;
  try {
    image = format === 'svg'
      ? await QRCode.toString(target, { type: 'svg', width: 640, margin: 2 })
      : await QRCode.toBuffer(target, { type: 'png', width: 640, margin: 2 });
  } catch (generationError) {
    console.error('QR image generation failed:', generationError);
    return new Response('Could not generate this QR image.', { status: 500 });
  }
  return new Response(image, { headers });
}
