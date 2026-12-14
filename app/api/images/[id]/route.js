import { database } from '../../../../lib/mongo';

export async function GET(request, { params }) {
  const { id } = await params;
  const image = await (await database()).collection('images').findOne({ _id: id });
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.bytes.buffer), {
    headers: { 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Type': image.mime, 'X-Content-Type-Options': 'nosniff' },
  });
}
