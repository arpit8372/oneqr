import { cookies } from 'next/headers';
import { applicationClient } from './mongo';
import { accountAuth } from './auth';

export function isConfigured() {
  return Boolean(process.env.MONGODB_URI?.startsWith('mongodb+srv://'));
}

export async function getClient() {
  return applicationClient(accountAuth(await cookies()));
}
