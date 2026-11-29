import { redirect } from 'next/navigation';
import { isConfigured, supabase } from '../lib/supabase';
import { authenticate } from './actions';
import { QrBrandIcon, StarIcon, WhatsAppIcon, LocationIcon } from './components/icons';

const notices = {
  'check-email': 'Check your inbox for your 6-digit confirmation code.',
  'confirm-error': 'This confirmation link is invalid or expired.',
  'login-error': 'Could not sign in. Check your email and password.',
  'signup-error': 'Could not create your account. Try again in a moment.',
  invalid: 'Enter a valid email and a password of 8–128 characters.',
  setup: 'Connect Supabase in .env.local to enable accounts.',
};

export default async function Home({ searchParams }) {
  const configured = isConfigured();
  if (configured) {
    const client = await supabase();
    const { data: { user } } = await client.auth.getUser();
    if (user) redirect('/dashboard');
  }
  const { notice } = await searchParams;
  const message = Object.hasOwn(notices, notice) ? notices[notice] : null;

  return (
    <main className="entry">
      <section className="intro">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
          <QrBrandIcon size={34} />
          <span className="wordmark">OneQR</span>
        </div>
        <p className="eyebrow">OneQR · Built for local businesses</p>
        <h1>One QR. More ways to get chosen.</h1>
        <p>
          One simple page for customers to message, call, find your location, read reviews, and explore your business.
        </p>

        <div className="hero-feature-chips">
          <span className="feature-chip">
            <WhatsAppIcon size={16} /> Works for any business
          </span>
          <span className="feature-chip">
            <StarIcon size={14} /> Edit without reprinting
          </span>
          <span className="feature-chip">
            <LocationIcon size={15} /> Simple scan analytics
          </span>
        </div>
        <p className="industry-note">For clinics, salons, retail shops, cafés, restaurants, and local services.</p>
      </section>

      <section className="panel">
        <p className="eyebrow">Vendor portal</p>
        <h2>Manage your business</h2>
        <p className="page-description">
          Sign in to edit your customer page, QR codes, and performance.
        </p>

        {message && (
          <p className={notice?.includes('error') ? 'notice error-notice' : 'notice'} role="status">
            {message}
          </p>
        )}
        {!configured && (
          <p className="notice error-notice">Connect Supabase to enable sign-in.</p>
        )}

        <form action={authenticate.bind(null, 'login')}>
          <label>
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              placeholder="name@business.com"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              minLength={8}
              maxLength={128}
              required
            />
          </label>
          <div className="actions" style={{ marginTop: '8px' }}>
            <button type="submit" disabled={!configured}>
              Sign in
            </button>
            <button
              type="submit"
              className="secondary"
              formAction={authenticate.bind(null, 'signup')}
              disabled={!configured}
            >
              Create vendor account
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
