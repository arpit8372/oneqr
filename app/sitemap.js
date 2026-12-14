import { pages } from './components/public-footer';
﻿import { siteOrigin } from '../lib/app-origin';

export default function sitemap() {
  return ['', ...Object.keys(pages)].map(slug => ({ url: siteOrigin + '/' + slug }));
}
