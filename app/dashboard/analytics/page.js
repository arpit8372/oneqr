import Link from 'next/link';
import { getDashboardContext } from '../../../lib/dashboard';

const ACTION_NAMES = {
  call: 'Phone calls',
  custom: 'Custom links',
  directions: 'Directions',
  email: 'Emails',
  google_review: 'Google reviews',
  instagram: 'Instagram',
  menu: 'Menus',
  website: 'Websites',
  whatsapp: 'WhatsApp',
};

function ActionCounts({ actions = [] }) {
  if (!actions.length) return <p className="subtle">No action clicks yet.</p>;

  return (
    <ul className="analytics-action-list">
      {actions.map((action) => (
        <li key={`${action.kind}-${action.label}`}>
          <span>
            {action.label || ACTION_NAMES[action.kind] || action.kind}
            {action.label && ACTION_NAMES[action.kind] ? ` · ${ACTION_NAMES[action.kind]}` : ''}
          </span>
          <strong>{action.clicks}</strong>
        </li>
      ))}
    </ul>
  );
}

export default async function AnalyticsPage() {
  const { client, business, error: contextError } = await getDashboardContext('analytics');
  if (contextError) {
    return <p className="notice error-notice" role="alert">Could not load analytics. Refresh to retry.</p>;
  }
  if (!business) {
    return <p className="notice">Set up a business profile to view its QR analytics.</p>;
  }

  const { data, error } = await client.rpc('get_business_qr_analytics', {
    p_business_id: business.id,
  });
  if (error) {
    console.error('get_business_qr_analytics error:', error);
    return <p className="notice error-notice" role="alert">Could not load analytics. Refresh to retry.</p>;
  }

  const report = data || {};
  const qrCodes = Array.isArray(report.qrCodes) ? report.qrCodes : [];
  const actions = Array.isArray(report.actions) ? report.actions : [];
  const totalScans = Number(report.totalScans) || 0;
  const totalClicks = Number(report.totalClicks) || 0;
  const actionsPerHundredScans = totalScans
    ? Math.round((totalClicks / totalScans) * 100)
    : null;
  const bestQr = totalScans
    ? [...qrCodes].sort((a, b) => Number(b.scans) - Number(a.scans))[0]
    : null;
  const rankedQrCodes = [...qrCodes].sort((a, b) => Number(b.scans) - Number(a.scans));

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Performance</p>
          <h1>Analytics</h1>
          <p className="page-description">See which QR placements get attention and what customers tap next.</p>
        </div>
        <Link className="button-link secondary-link" href="/dashboard/qr">Create & download QR codes</Link>
      </div>

      <p className="subtle analytics-privacy-note">
        Lifetime totals; these count events, not unique people. No visitor names, phone numbers, or IP addresses are collected.
      </p>

      <div className="analytics-summary">
        <section className="panel analytics-stat">
          <span className="eyebrow">Total scans</span>
          <strong>{totalScans}</strong>
          <span className="analytics-stat-help">How often your QR codes were opened</span>
        </section>
        <section className="panel analytics-stat">
          <span className="eyebrow">Customer actions</span>
          <strong>{totalClicks}</strong>
          <span className="analytics-stat-help">Calls, messages, directions, and link taps</span>
        </section>
        <section className="panel analytics-stat">
          <span className="eyebrow">Actions per 100 scans</span>
          <strong>{actionsPerHundredScans === null ? '—' : actionsPerHundredScans}</strong>
          <span className="analytics-stat-help">A simple way to compare engagement</span>
        </section>
        <section className="panel analytics-stat">
          <span className="eyebrow">Most scanned QR</span>
          <strong className="analytics-top-qr">{bestQr?.name || 'No scans yet'}</strong>
          {bestQr && <span className="analytics-stat-help">{Number(bestQr.scans) || 0} scans</span>}
        </section>
      </div>

      <div className="analytics-details-grid">
        <section className="panel analytics-section">
          <h2>What customers tap</h2>
          <ActionCounts actions={actions} />
        </section>

        <section className="analytics-section">
          <h2>Compare QR placements</h2>
          {qrCodes.length ? (
            <div className="analytics-qr-list">
              {rankedQrCodes.map((qr) => (
                <article className="panel analytics-qr-card" key={qr.id}>
                  <div className="analytics-qr-heading">
                    <h3>{qr.name}</h3>
                    <span>{Number(qr.scans) || 0} scans · {Number(qr.clicks) || 0} actions</span>
                  </div>
                  <div
                    className="analytics-scan-bar"
                    role="img"
                    aria-label={`${Number(qr.scans) || 0} scans`}
                  >
                    <span
                      style={{
                        width: `${totalScans ? Math.min(100, Math.round(((Number(qr.scans) || 0) / totalScans) * 100)) : 0}%`,
                      }}
                    />
                  </div>
                  <ActionCounts actions={qr.actions} />
                </article>
              ))}
            </div>
          ) : (
            <div className="panel analytics-empty">
              <p className="subtle">Create a QR code and put it where customers can scan. We’ll show scans and the actions they take here.</p>
              <Link className="button-link" href="/dashboard/qr">Create your first QR</Link>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
