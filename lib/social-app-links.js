const socialAppConfig = {
  instagram: {
    hosts: ['instagram.com', 'www.instagram.com'],
    packageName: 'com.instagram.android',
    getIosUrl(url) {
      const username = url.pathname.split('/').filter(Boolean)[0];
      if (!username || ['accounts', 'explore', 'p', 'reel', 'reels', 'stories'].includes(username.toLowerCase())) {
        return null;
      }
      return `instagram://user?username=${encodeURIComponent(username)}`;
    },
  },
  facebook: {
    hosts: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com'],
    packageName: 'com.facebook.katana',
    getIosUrl(url) {
      return `fb://facewebmodal/f?href=${encodeURIComponent(url.href)}`;
    },
  },
  linkedin: {
    hosts: ['linkedin.com', 'www.linkedin.com', 'm.linkedin.com'],
    packageName: 'com.linkedin.android',
    getIosUrl(url) {
      const [type, slug] = url.pathname.split('/').filter(Boolean);
      if (!['in', 'company', 'school', 'showcase'].includes(type) || !slug) return null;
      return `linkedin://${type}/${encodeURIComponent(slug)}`;
    },
  },
};

export function getNativeSocialLaunch(network, href, device = {}) {
  const config = Object.hasOwn(socialAppConfig, network) ? socialAppConfig[network] : null;
  if (!config) return null;

  let url;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    !config.hosts.includes(url.hostname.toLowerCase())
  ) {
    return null;
  }

  const userAgent = device.userAgent || '';
  if (/android/i.test(userAgent)) {
    const intentTarget = `${url.host}${url.pathname}${url.search}${url.hash}`;
    return {
      platform: 'android',
      appUrl: `intent://${intentTarget}#Intent;scheme=https;package=${config.packageName};S.browser_fallback_url=${encodeURIComponent(url.href)};end`,
      fallbackUrl: url.href,
    };
  }

  const isAppleMobile = /iPhone|iPad|iPod/i.test(userAgent)
    || (device.platform === 'MacIntel' && Number(device.maxTouchPoints) > 1);
  if (!isAppleMobile) return null;

  const appUrl = config.getIosUrl(url);
  if (!appUrl) return null;
  return { platform: 'ios', appUrl, fallbackUrl: url.href };
}
