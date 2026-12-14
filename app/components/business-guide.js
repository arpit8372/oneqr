import QRCode from 'qrcode';
import { siteOrigin } from '../../lib/app-origin';

const url = siteOrigin + '/';
const title = 'Single QR | Dynamic QR Codes & NFC Business Cards';
const description = 'Create one business page for Google reviews, WhatsApp, maps and menus. Share it by QR code or NFC card and track scans without reprinting your code.';
const image = { url: siteOrigin + '/opengraph-image', width: 1200, height: 630, alt: 'Single QR — one business page for QR codes and NFC cards' };

export const homeMetadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  robots: { index: true, follow: true, googleBot: { 'max-image-preview': 'large', 'max-snippet': -1 } },
  openGraph: { type: 'website', siteName: 'Single QR', url, title, description, images: [image] },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
};

const questions = [
  ['What is Single QR?',
    'Single QR is a digital business page you can share with a dynamic QR code or an NFC tap. Customers choose whether to message you on WhatsApp, call, get directions, open a menu or leave a Google review.'],
  ['What is the difference between an NFC card, an NFC chip and a QR code?',
    'An NFC business card contains a chip and antenna that a compatible phone can read at close range. A QR code is a printed or on-screen pattern that a phone camera can scan. Both can open the same Single QR link.'],
  ['How do I set up a Google review QR code?',
    'Add your Google review link in the Page Editor and submit your business profile. After approval, download your QR code and place it at your counter. Customers scan it, choose the review button and post their own feedback on Google.'],
  ['Can I change my WhatsApp number or menu after printing?',
    'Yes. Edit the number or menu link in your dashboard and publish the update. The printed QR code and any NFC tag using that same URL will open the updated page while your plan and code are active.'],
  ['Do customers need an app to open the page?',
    'No Single QR app is required. Customers can use a phone camera or a compatible NFC reader to open the page in a browser. They need internet access to load the page.'],
  ['Can I tell which card or QR stand gets more visits?',
    'Yes. Create a different named QR code for each placement, such as a reception desk and a takeaway bag. Analytics shows scans and link taps per code. If an NFC card and a printed QR use the same URL, their visits count together.'],
];

export function SiteSchema() {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': url + '#organization', name: 'Single QR', url, logo: url + 'icon.svg' },
      { '@type': 'WebSite', '@id': url + '#website', name: 'Single QR', url, inLanguage: 'en',
        publisher: { '@id': url + '#organization' } },
      { '@type': 'WebPage', '@id': url + '#page', url, name: title, description, isPartOf: { '@id': url + '#website' },
        mainEntity: { '@id': url + '#app' }, hasPart: { '@id': url + '#faq' } },
      { '@type': 'WebApplication', '@id': url + '#app', name: 'Single QR', url, description,
        applicationCategory: 'BusinessApplication', operatingSystem: 'Web browser',
        featureList: ['Dynamic QR codes', 'Google review links', 'WhatsApp and directions', 'Scan and link analytics'] },
      { '@type': 'FAQPage', '@id': url + '#faq', url: url + '#faq', name: 'Single QR questions and answers',
        mainEntity: questions.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />;
}

function CardExample() {
  const { modules } = QRCode.create(url);
  const marks = [];
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) marks.push('M' + col + ' ' + row + 'h1v1h-1z');
    }
  }
  return (
    <figure className="tap-example">
      <div className="tap-card">
        <div><b>Single QR</b>
          <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
            <path d="M7 14Q10 18 7 22 M13 10Q19 18 13 26 M19 6Q28 18 19 30 M25 2Q37 18 25 34" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
        <div>
          <span>Scan or tap<br />to connect</span>
          <svg width="102" height="102" viewBox={[-4, -4, modules.size + 8, modules.size + 8].join(' ')} role="img" aria-label="Sample QR code linking to the Single QR homepage">
            <rect x="-4" y="-4" width="100%" height="100%" fill="white" rx="2" />
            <path d={marks.join('')} fill="#101a28" shapeRendering="crispEdges" />
          </svg>
        </div>
      </div>
      <figcaption>Example card · Scan this code to open singleqr.tech</figcaption>
    </figure>
  );
}

export function BusinessGuide() {
  return (
    <div className="business-guide">
      <section id="how-it-works">
        <p className="guide-kicker">How it works</p>
        <h2>Set up your dynamic QR code</h2>
        <ol className="guide-steps">
          <li><h3>Build your page</h3><p>Add your logo, business details and links. A café can show a menu and guest Wi-Fi. A salon can put WhatsApp bookings and directions first.</p></li>
          <li><h3>Get your code</h3><p>Submit your profile for approval. Once your plan is active, download your QR code as a PNG for screens or an SVG for printing.</p></li>
          <li><h3>See what gets used</h3><p>Name a code for each location. Compare how often customers scan a table stand and how often they tap a link on your page.</p></li>
        </ol>
      </section>
      <section id="nfc">
        <CardExample />
        <div>
          <p className="guide-kicker">Tap or scan</p>
          <h2>Use your link with NFC cards, chips and tags</h2>
          <p>Already have a writable NFC business card or tag? Copy the destination URL from QR Codes in your dashboard. Use an NFC writing app to save it as a URL on the chip, then test it with a compatible phone.</p>
          <p>Print the QR code on the same card so customers can also scan it with their camera. Single QR provides the page and link. You supply the NFC hardware.</p>
          <a href="#account">Set up your business page ↑</a>
        </div>
      </section>
      <section id="faq">
        <div><p className="guide-kicker">FAQ</p><h2>Questions about Single QR</h2></div>
        <div>{questions.map(([question, answer]) => (
          <details key={question}><summary>{question}</summary><p>{answer}</p></details>
        ))}</div>
      </section>
      <footer><strong>Single QR</strong><a href="#account">Sign in or create an account ↑</a></footer>
    </div>
  );
}
