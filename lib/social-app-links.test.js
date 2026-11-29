import assert from 'node:assert/strict';
import test from 'node:test';
import { getNativeSocialLaunch } from './social-app-links.js';

test('builds an Instagram app link for iPhone profile URLs', () => {
  const launch = getNativeSocialLaunch(
    'instagram',
    'https://www.instagram.com/oneqr/',
    { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' },
  );

  assert.equal(launch.platform, 'ios');
  assert.equal(launch.appUrl, 'instagram://user?username=oneqr');
  assert.equal(launch.fallbackUrl, 'https://www.instagram.com/oneqr/');
});

test('builds a Facebook Android intent with a browser fallback', () => {
  const href = 'https://www.facebook.com/oneqr';
  const launch = getNativeSocialLaunch('facebook', href, {
    userAgent: 'Mozilla/5.0 (Linux; Android 14)',
  });

  assert.equal(launch.platform, 'android');
  assert.match(launch.appUrl, /package=com\.facebook\.katana/);
  assert.ok(launch.appUrl.includes(encodeURIComponent(href)));
});

test('supports iPadOS desktop user agents and LinkedIn company pages', () => {
  const launch = getNativeSocialLaunch(
    'linkedin',
    'https://www.linkedin.com/company/oneqr/',
    { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', platform: 'MacIntel', maxTouchPoints: 5 },
  );

  assert.equal(launch.platform, 'ios');
  assert.equal(launch.appUrl, 'linkedin://company/oneqr');
});

test('leaves desktop, invalid hosts, and unsupported Instagram URLs in the browser', () => {
  assert.equal(getNativeSocialLaunch('facebook', 'https://www.facebook.com/oneqr', { userAgent: 'Desktop' }), null);
  assert.equal(getNativeSocialLaunch('instagram', 'https://example.com/oneqr', { userAgent: 'iPhone' }), null);
  assert.equal(getNativeSocialLaunch('instagram', 'https://www.instagram.com/reel/123', { userAgent: 'iPhone' }), null);
  assert.equal(getNativeSocialLaunch('__proto__', 'https://www.facebook.com/oneqr', { userAgent: 'iPhone' }), null);
});
