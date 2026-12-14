import { notFound } from 'next/navigation';
import PublicProfile from '../../components/public-profile';
import { applicationClient } from '../../../lib/mongo';

export const metadata = {
  title: 'Business profile',
  robots: { index: false, follow: false },
};

export default async function PublicCustomerPage({ params, searchParams }) {
  if (!process.env.MONGODB_URI) throw new Error('MongoDB is not configured for public customer pages.');
  const [{ slug }, { qr }] = await Promise.all([params, searchParams]);
  const client = applicationClient(null);
  const { data: page, error } = await client.rpc('get_public_customer_page', { p_slug: slug });
  if (error) throw new Error('Could not load the published customer page.');
  if (!page) notFound();

  return <PublicProfile page={page} slug={slug} qr={qr} />;
}
