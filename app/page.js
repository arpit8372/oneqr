import { siteOrigin } from '../lib/app-origin';
import { CardExample, BusinessGuide, SiteSchema, homeMetadata } from './components/business-guide';
import { redirect } from 'next/navigation';
import { isConfigured, getClient } from '../lib/client';
import { QrBrandIcon } from './components/icons';
import VendorAccess from './components/vendor-access';

export const metadata = homeMetadata;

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
    <main className="single-home">
      <SiteSchema />
      <header className="site-masthead">
        <a className="vendor-logo" href={siteOrigin}><QrBrandIcon size={36} /> Single QR</a>
        <nav aria-label="Explore Single QR">
          <a href="#how-it-works">How it works</a>
          <a href="/help">Help</a>
          <a className="account-link" href="#account">Account</a>
        </nav>
      </header>
      <div className="entry vendor-entry">
        <section className="vendor-intro">
          <h1>One tap. <em>All your links.</em></h1>
          <p>Share your business by QR code or NFC card.</p>
          <CardExample />
        </section>
        <VendorAccess key={(mode || 'login') + notice} initialSignup={mode === 'signup'} message={message} configured={configured} />
      </div>
      <BusinessGuide />
    </main>
  );
}
