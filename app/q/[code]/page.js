import Link from 'next/link';
import { after } from 'next/server';
import PublicProfile from '../../components/public-profile';
import { applicationClient, database } from '../../../lib/mongo';

export const metadata = {
  title: 'Business profile',
  robots: { index: false, follow: false },
};

export default async function QrLanding({ params }) {
  if (!process.env.MONGODB_URI) throw new Error('MongoDB is not configured for dynamic QR codes.');
  const { code } = await params;
  const client = applicationClient(null);
  const { data: landing, error } = await client.rpc('get_qr_landing', { p_code: code });
  if (error) throw new Error('Could not resolve this QR code.');
  if (landing) {
    after(async () => {
      await (await database()).collection('events').insertOne(landing.event);
    });
    return <PublicProfile page={landing.content} slug={landing.slug} qr={code} />;
  }

  return <main className="unavailable-page">
    <section className="panel">
      <p className="wordmark">Single QR</p>
      <h1>This QR code is unavailable</h1>
      <p>The page may be paused, unpublished, or have an inactive subscription. Please contact the business for help.</p>
      <Link href="/">Go to Single QR</Link>
    </section>
  </main>;
}
