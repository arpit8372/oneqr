import { siteOrigin } from '../lib/app-origin';

export default function robots() {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/dashboard', '/api/', '/q/', '/p/'],
    },
    sitemap: siteOrigin + '/sitemap.xml',
  };
}
