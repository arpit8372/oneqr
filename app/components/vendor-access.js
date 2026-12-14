'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { authenticate } from '../actions';

function Submit({ signup, configured }) {
  const { pending } = useFormStatus();
  return (
    <button className="access-submit" type="submit" disabled={pending || !configured}>
      {pending ? (signup ? 'Creating account…' : 'Signing in…') : (signup ? 'Create vendor account' : 'Sign in')}
      {!pending && <span aria-hidden="true">→</span>}
    </button>
  );
}

export default function VendorAccess({ initialSignup, message, configured }) {
  const [signup, setSignup] = useState(initialSignup);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(message);
  function switchMode(next) {
    if (next === signup) return;
    setSignup(next);
    setVisible(false);
    setError(null);
  }

  return (
    <section id="account" className="access-card" aria-labelledby="access-title">
      <div className="access-modes" role="group" aria-label="Vendor account">
        <button type="button" aria-pressed={!signup} onClick={() => switchMode(false)}>Sign in</button>
        <button type="button" aria-pressed={signup} onClick={() => switchMode(true)}>Create account</button>
      </div>
      <h2 id="access-title">{signup ? 'Create your account' : 'Welcome back'}</h2>
      {signup && <p>Your QR code unlocks after approval.</p>}
      {!configured && <p role="alert" className="notice error-notice">Account access is temporarily unavailable.</p>}
      <form key={signup ? 'signup' : 'login'} action={authenticate.bind(null, signup ? 'signup' : 'login')}
        onSubmit={event => {
          const fields = new FormData(event.currentTarget);
          if (signup && fields.get('password') !== fields.get('confirm_password')) {
            event.preventDefault();
            setError('Passwords do not match. Please try again.');
            event.currentTarget.elements.confirm_password.focus();
          }
        }}>
        <label>Email address
          <input name="email" type="email" autoComplete="username" placeholder="you@business.com" maxLength={254} required />
        </label>
        <div className="access-password">
          <label htmlFor="account-password">Password</label>
          <input id="account-password" name="password" type={visible ? 'text' : 'password'}
            autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? 'At least 8 characters' : 'Enter your password'}
            minLength={8} maxLength={128} required />
          <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
            {visible ? 'Hide' : 'Show'}
          </button>
        </div>
        {signup && <label>Confirm password
          <input name="confirm_password" type={visible ? 'text' : 'password'} autoComplete="new-password"
            placeholder="Repeat your password" minLength={8} maxLength={128} required />
        </label>}
        {error && <p role="alert" className="notice error-notice">{error}</p>}
        <Submit signup={signup} configured={configured} />
      </form>
      {signup && <small>Read our <a href="/terms" target="_blank" rel="noopener">Terms</a> and <a href="/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a>.</small>}
    </section>
  );
}
