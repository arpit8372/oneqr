import { siteOrigin } from '../lib/app-origin';
import { BusinessGuide, SiteSchema, homeMetadata } from './components/business-guide';
import { redirect } from 'next/navigation';
import { isConfigured, getClient } from '../lib/client';
import { QrBrandIcon, StarIcon, WhatsAppIcon, LocationIcon } from './components/icons';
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
          <a href="#nfc">NFC cards</a>
          <a href="#faq">FAQ</a>
        </nav>
      </header>
      <div className="entry vendor-entry" id="account">
        <section className="vendor-intro">
          <h1>One business page.<br />Scan or tap to open.</h1>
          <p>Single QR connects a dynamic QR code or NFC business card to your Google reviews, WhatsApp, directions and more. Change your links without reprinting your code.</p>
          <div className="vendor-features">
            <span><WhatsAppIcon size={19} /> WhatsApp</span>
            <span><LocationIcon size={18} /> Directions</span>
            <span><StarIcon size={17} /> Google reviews</span>
          </div>
        </section>
        <VendorAccess key={(mode || 'login') + notice} initialSignup={mode === 'signup'} message={message} configured={configured} />
      </div>
      <BusinessGuide />
    </main>
  );
}
