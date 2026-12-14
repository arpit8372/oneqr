import { ImageResponse } from 'next/og';

export const alt = 'Single QR — Dynamic QR codes and NFC business cards';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function SocialImage() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      background: '#102939', color: 'white', padding: 76, fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', color: '#9ce7c5', fontSize: 48, fontWeight: 700 }}>Single QR</div>
      <div style={{ display: 'flex', flexDirection: 'column', fontSize: 88, letterSpacing: -4, lineHeight: 1.1, fontWeight: 700 }}>
        <span>One business page.</span><span>Scan or tap to open.</span>
      </div>
      <div style={{ display: 'flex', fontSize: 34 }}>Dynamic QR codes   ·   NFC business cards   ·   singleqr.tech</div>
    </div>, size,
  );
}
