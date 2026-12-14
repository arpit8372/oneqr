// Keep what was purchased separate from how the customer felt about it.
const categories = [
  [/marketing|growth agency|advertis|digital agency|\bseo\b|branding/i,
    ['SEO', 'Social media marketing', 'Google Ads', 'Meta ads', 'Lead generation', 'Content creation', 'Website design', 'Campaign reporting']],
  [/hotel|resort|hostel|lodging|hospitality|homestay|guest house/i,
    ['Room stay', 'Check-in', 'Room service', 'Breakfast', 'Wi-Fi', 'Parking', 'Airport transfer']],
  [/dentist|dental/i, ['Dental consultation', 'Teeth cleaning', 'Dental treatment', 'Follow-up care']],
  [/hospital|healthcare|clinic|doctor|physio|medical/i,
    ['Appointment booking', 'Doctor consultation', 'Diagnostic tests', 'Physiotherapy', 'Follow-up care']],
  [/bakery|caf[eé]|coffee/i, ['Coffee', 'Cakes and pastries', 'Dine-in', 'Takeaway']],
  [/restaurant|food|kitchen|dining|catering|\bbar\b/i, ['Dine-in', 'Takeaway', 'Delivery', 'Catering', 'Table booking']],
  [/salon|spa\b|beauty|barber/i, ['Haircut', 'Hair colouring', 'Styling', 'Skin care', 'Massage']],
  [/gym|fitness|yoga/i, ['Gym membership', 'Personal training', 'Group classes', 'Yoga']],
  [/real estate|builders?|property/i, ['Property search', 'Site visits', 'Documentation', 'Handover']],
  [/education|coaching|school|tuition|training/i, ['Classes', 'Tutoring', 'Study materials', 'Exam preparation']],
  [/automobile|garage|car repair|auto service/i, ['Vehicle servicing', 'Repairs', 'Spare parts', 'Inspection']],
  [/retail|store|shop|boutique/i, ['In-store shopping', 'Online order', 'Home delivery', 'Exchange']],
  [/\bit\b|tech|software|agency|web design/i, ['Website development', 'App development', 'Technical support', 'Design', 'Digital marketing']],
  [/professional|consult|legal|accounting/i, ['Consultation', 'Documentation', 'Follow-up']],
];

const suggestions = [
  [/\bseo\b|search engine/i, ['Clear SEO strategy', 'Helpful keyword research', 'Useful site audit', 'Clear reporting']],
  [/\bads?\b|campaign|lead generation|digital marketing|ppc/i, ['Clear reporting', 'Regular updates', 'Understood my goals', 'Budget explained clearly']],
  [/social media|content creation|branding/i, ['Creative ideas', 'Matched my brand', 'Consistent updates', 'Met deadlines']],
  [/website|web design|app development|design/i, ['Easy to use', 'Clean design', 'Met deadlines', 'Understood my requirements']],
  [/airport|pickup|transfer|taxi/i, ['On-time pickup', 'Polite driver', 'Comfortable ride', 'Easy coordination']],
  [/room stay|accommodation/i, ['Clean room', 'Comfortable bed', 'Quiet surroundings', 'Convenient location']],
  [/check.in|booking/i, ['Smooth process', 'Short wait', 'Clear instructions']],
  [/wi.fi|internet/i, ['Fast connection', 'Reliable coverage', 'Easy setup']],
  [/parking/i, ['Easy access', 'Plenty of space', 'Well organised']],
  [/coffee/i, ['Rich flavour', 'Freshly brewed', 'Served just right']],
  [/cakes|pastries|bakery/i, ['Freshly baked', 'Great flavour', 'Beautiful presentation']],
  [/home delivery|online order/i, ['Arrived on time', 'Careful packaging', 'Order was accurate']],
  [/breakfast|dine.in|takeaway|delivery|catering|room service/i, ['Tasty food', 'Generous portions', 'Fresh ingredients', 'Prompt service']],
  [/dental|teeth/i, ['Gentle care', 'Clear explanations', 'Clean clinic', 'Transparent costs']],
  [/doctor|physio|follow.up care|diagnostic/i, ['Listened carefully', 'Clear explanations', 'Clean facilities', 'Attentive care']],
  [/hair|styling|skin care|massage/i, ['Listened to my preferences', 'Clean tools', 'Relaxing atmosphere', 'Loved the result']],
  [/gym membership/i, ['Well-maintained equipment', 'Clean facilities', 'Flexible timings']],
  [/training|group classes|yoga/i, ['Helpful coaching', 'Clear instructions', 'Encouraging trainer']],
  [/property search|site visits/i, ['Relevant options', 'Transparent pricing', 'Useful local knowledge']],
  [/documentation|handover/i, ['Smooth paperwork', 'Clear instructions', 'Timely completion']],
  [/classes|tutoring|study materials|exam preparation/i, ['Easy to understand', 'Practical examples', 'Well structured']],
  [/vehicle|repair|inspection|installation/i, ['Clear estimate', 'Careful work', 'Finished on time']],
  [/spare parts|purchase|shopping/i, ['Good product quality', 'Wide selection', 'Easy checkout']],
  [/exchange/i, ['Easy exchange', 'Clear policy', 'Quick turnaround']],
  [/consultation|support|follow.up/i, ['Clear advice', 'Listened carefully', 'Helpful guidance']],
];

const general = ['Helpful staff', 'Quick response', 'Good value', 'Professional service', 'Clear communication', 'Easy to work with'];

export function reviewOptions(category = '', customServices = '', selected = []) {
  const defaults = categories.find(([pattern]) => pattern.test(category))?.[1]
    ?? ['Consultation', 'Purchase', 'Installation', 'Repair', 'Support'];
  const custom = String(customServices || '').split(',').map(s => s.trim()).filter(s => s && s.length <= 50).slice(0, 5);
  const services = new Map();
  for (const label of [...custom, ...defaults, 'Other']) {
    const key = label.toLowerCase();
    if (!services.has(key)) services.set(key, label);
  }
  const available = [...services.values()];
  const groups = available.filter(label => selected.includes(label))
    .map(label => suggestions.find(([pattern]) => pattern.test(label))?.[1] ?? []);
  // Alternate between services so multiple selections share the same compact list.
  const specific = new Set();
  for (let i = 0; i < 4; i++) {
    for (const group of groups) if (group[i]) specific.add(group[i]);
  }
  return { services: available, experiences: groups.length ? [...new Set([...specific, ...general])].slice(0, 10) : [] };
}
