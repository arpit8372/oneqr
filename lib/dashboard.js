import { redirect } from 'next/navigation';
import { isConfigured, getClient } from './client';

export async function requireDashboardUser() {
  if (!isConfigured()) redirect('/?notice=setup');
  const client = await getClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect('/');
  return client;
}

export async function getDashboardContext(view = 'overview') {
  const client = await requireDashboardUser();
  const { data, error } = await client.dashboard(view);
  return { client, ...data, error };
}
