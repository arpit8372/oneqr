import { notFound } from 'next/navigation';
import { Footer, pages } from '../components/public-footer';
import { QrBrandIcon } from '../components/icons';

const content = {
  about: [
    ['One page for your business', 'Single QR gives customers a quick way to reach you. A cafe can share a menu, a salon can take WhatsApp enquiries and a shop can link to Google reviews.'],
    ['One link for print and tap', 'Print your dynamic QR code or save the same URL to your own NFC card. Update the links on your page without replacing your printed code.'],
    ['See what works', 'Name each QR code by location and compare scans and link taps in your dashboard.'],
  ],
  help: [
    ['Where is my QR code?', 'Sign in and open your dashboard. If approval is pending, your profile is saved. Download your code from QR Codes after approval and plan activation.'],
    ['Why is my code unavailable?', 'Check your plan, page visibility and code status. Test the link directly in a browser. For print, keep a clear white margin around the code.'],
    ['How do I update my links?', 'Open Page Editor, edit your details and publish. Scan the original code to check the changes.'],
    ['Account, billing or privacy help', 'Contact the person or provider who set up your plan. Include your business name and the issue. For a problem with a listed business, use its contact links. Never send passwords, one-time codes or full card numbers.'],
  ],
  'privacy-policy': [
    ['Accounts and public pages', 'Single QR uses your email, password hash, business details and plan status to manage access and publish your page. Anyone with its link can see published content, including contact details, photos and any Wi-Fi details you share.'],
    ['Cookies and analytics', 'A session cookie keeps you signed in. We count scans and link taps so businesses can compare activity across QR codes. Our hosting provider processes network information when you visit.'],
    ['Optional AI review drafts', 'With your permission, we send your selected services, experience, rating, notes and the business category and city to OpenAI to draft a review. Leave out sensitive details. We store a draft fingerprint to avoid repeats and temporarily hash IP addresses to limit requests. You decide whether to post on Google.'],
    ['Service providers and external links', 'We use Vercel for hosting and MongoDB Atlas for database storage. When you open links such as Google Maps or WhatsApp, those services apply their own privacy policies.'],
    ['Your choices', 'Edit published details in Page Editor. Sign out on shared devices. To request access, correction or deletion, follow the account help instructions. Include only enough information to identify your account or the affected page.'],
  ],
  terms: [
    ['Using your account', 'Keep your login private and provide accurate details. Publish only content you have permission to share. Do not use Single QR for impersonation, fraud, spam or harmful links.'],
    ['Publishing and plans', 'Creating an account saves your profile. QR access depends on approval, an active plan and an enabled code. Test your links before printing. You supply compatible NFC hardware.'],
    ['Reviews and external services', 'Use your own genuine experience. Check any AI draft before posting. External services have their own terms. Single QR does not guarantee reviews, ratings or search rankings.'],
    ['Plan changes', 'Check the price, duration and cancellation conditions with your provider before purchase. See Cancellations & Refunds for request steps.'],
  ],
  'refund-policy': [
    ['Before purchasing', 'Check the activation date, duration, renewal terms and refund conditions with the provider selling your plan. Keep your order confirmation.'],
    ['Cancel a plan', 'Ask the provider listed on your receipt to confirm cancellation, any upcoming renewal and the date access will end. Printed codes may stop working when the plan expires.'],
    ['Request a refund', 'Send your order reference, payment date and reason to the payment recipient. Ask for written confirmation of eligibility and timing under your purchase terms. For a separate NFC card purchase, contact the hardware seller.'],
  ],
};

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(pages).map(info => ({ info }));
}

export async function generateMetadata({ params }) {
  const { info } = await params;
  if (!Object.hasOwn(pages, info)) notFound();
  return { title: pages[info], description: content[info][0][1], alternates: { canonical: '/' + info } };
}

export default async function Information({ params }) {
  const { info } = await params;
  if (!Object.hasOwn(pages, info)) notFound();
  return (
    <main className="business-guide info-page">
      <header className="site-masthead">
        <a className="vendor-logo" href="/"><QrBrandIcon size={32} /> Single QR</a>
        <a href="/">Home</a>
      </header>
      <article>
        <h1>{pages[info]}</h1>
        {content[info].map(([heading, body]) => <div key={heading}><h2>{heading}</h2><p>{body}</p></div>)}
        {info !== 'help' && <a href="/help">Get help</a>}
      </article>
      <Footer />
    </main>
  );
}
