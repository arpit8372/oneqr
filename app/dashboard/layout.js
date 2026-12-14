import Link from 'next/link';
import { requireDashboardUser } from '../../lib/dashboard';
import { signOut } from '../actions';
import DashboardMobileMenu from '../components/dashboard-mobile-menu';
import { QrBrandIcon } from '../components/icons';

export const metadata = {
  title: 'Vendor dashboard',
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }) {
  const client = await requireDashboardUser();
  const { data: isSuperAdmin, error } = await client.rpc('is_super_admin');
  if (error) console.error('Dashboard superadmin check failed:', error);
  return (
    <div className="dashboard-shell">
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <DashboardMobileMenu isSuperAdmin={Boolean(isSuperAdmin)} />
          <Link className="wordmark" href="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <QrBrandIcon size={26} />
            <span>Single QR</span>
          </Link>
        </div>
        <nav className="dashboard-nav" aria-label="Business dashboard">
          <Link prefetch={true} href="/dashboard">Overview</Link>
          <Link prefetch={true} href="/dashboard/page">Page Editor</Link>
          <Link prefetch={true} href="/dashboard/qr">QR Codes</Link>
          <Link prefetch={true} href="/dashboard/analytics">Analytics</Link>
          {isSuperAdmin && <Link href="/dashboard/admin">Superadmin</Link>}
        </nav>
        <form action={signOut} style={{ margin: 0 }}>
          <button type="submit" className="secondary" style={{ padding: '7px 14px', fontSize: '0.86rem' }}>
            Sign out
          </button>
        </form>
      </header>
      <main className="dashboard">{children}</main>
    </div>
  );
}
