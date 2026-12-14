import CustomerLanding from './customer-landing';

export default function PublicProfile({ page, slug, qr }) {
  return <CustomerLanding
    businessName={page.businessName}
    businessCategory={page.businessCategory}
    reviewCity={page.reviewCity}
    reviewServices={page.reviewServices}
    profileEmoji={page.profileEmoji}
    profileImageUrl={page.profileImageUrl}
    primaryColor={page.primaryColor}
    headline={page.headline}
    description={page.description}
    phone={page.phone}
    email={page.email}
    websiteUrl={page.websiteUrl}
    locationText={page.locationText}
    locationUrl={page.locationUrl}
    offerText={page.offerText}
    wifiSsid={page.wifiSsid}
    wifiPassword={page.wifiPassword}
    links={page.links}
    publicSlug={slug}
    qrCode={typeof qr === 'string' ? qr : undefined}
    reviewAssistantEnabled={Boolean(
      process.env.OPENAI_API_KEY && process.env.MONGODB_URI,
    )}
  />;
}
