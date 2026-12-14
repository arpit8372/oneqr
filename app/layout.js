import './style.css';
import { siteOrigin } from '../lib/app-origin';

export const metadata = {
  metadataBase: new URL(siteOrigin),
  applicationName: 'Single QR',
  title: { default: 'Single QR', template: '%s | Single QR' },
};

export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
