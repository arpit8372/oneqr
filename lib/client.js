import { cache } from 'react';
import { cookies } from 'next/headers';
import { applicationClient } from './mongo';
import { accountAuth } from './auth';

export function isConfigured() {
  return Boolean(process.env.MONGODB_URI?.startsWith('mongodb+srv://'));
}

export const getClient = cache(async () => {
  return applicationClient(accountAuth(await cookies()));
});
