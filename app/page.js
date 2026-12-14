import { redirect } from 'next/navigation';
import { isConfigured, getClient } from '../lib/client';
import { QrBrandIcon, StarIcon, WhatsAppIcon, LocationIcon } from './components/icons';
import VendorAccess from './components/vendor-access';

const notices = {
  'login-error': 'Could not sign in. Check your email and password.',
  'signup-error': 'Could not create your account. If you already have one, try signing in.',
  invalid: 'Enter a valid email and a password of 8–128 characters.',
  mismatch: 'Passwords do not match. Please enter them again.',
};

export default async function Home({ searchParams }) {
  const configured = isConfigured();
  if (configured) {
    const client = await getClient();
    const { data: { user } } = await client.auth.getUser();
    if (user) redirect('/dashboard');
  }
  const { mode, notice } = await searchParams;
  const message = Object.hasOwn(notices, notice) ? notices[notice] : null;
  return (
    <main className="entry vendor-entry">
      <section className="vendor-intro">
        <div className="vendor-logo"><QrBrandIcon size={38} /> OneQR</div>
        <h1>One scan.<br />Your whole business.</h1>
        <p>Give customers one place to message you, find your location and leave a review. Update your page without reprinting your QR code.</p>
        <div className="vendor-features">
          <span><WhatsAppIcon size={19} /> WhatsApp</span>
          <span><LocationIcon size={18} /> Directions</span>
          <span><StarIcon size={17} /> Reviews</span>
        </div>
      </section>
      <VendorAccess key={(mode || 'login') + notice} initialSignup={mode === 'signup'} message={message} configured={configured} />
    </main>
  );
}
