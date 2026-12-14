export const pages = {
  about: 'About',
  help: 'Help',
  'privacy-policy': 'Privacy Policy',
  terms: 'Terms of Use',
  'refund-policy': 'Cancellations & Refunds',
};

export function Footer() {
  return (
    <footer className="public-footer">
      <a href="/"><strong>Single QR</strong></a>
      <nav aria-label="Company and policies">
        {Object.entries(pages).map(([slug, title]) => <a key={slug} href={'/' + slug}>{title}</a>)}
      </nav>
    </footer>
  );
}
