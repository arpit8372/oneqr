// Keep what was purchased separate from how the customer felt about it.
const categories = [
  [/marketing|growth agency|advertis|digital agency|\bseo\b|branding/i,
    ['SEO', 'Social media marketing', 'Google Ads', 'Meta ads', 'Lead generation', 'Content creation', 'Website design', 'Campaign reporting'],
    ['Clear reporting', 'Confusing reports', 'Regular updates', 'Few updates', 'Met deadlines', 'Missed deadlines']],
  [/hotel|resort|hostel|lodging|hospitality|homestay|guest house/i,
    ['Room stay', 'Check-in', 'Room service', 'Breakfast', 'Wi-Fi', 'Parking', 'Airport transfer'],
    ['Clean room', 'Room needed cleaning', 'Comfortable stay', 'Noisy stay', 'Smooth check-in', 'Long check-in']],
  [/dentist|dental/i, ['Dental consultation', 'Teeth cleaning', 'Dental treatment', 'Follow-up care'],
    ['Gentle care', 'Felt rushed', 'Clear explanations', 'Unclear costs']],
  [/hospital|healthcare|clinic|doctor|physio|medical/i,
    ['Appointment booking', 'Doctor consultation', 'Diagnostic tests', 'Physiotherapy', 'Follow-up care'],
    ['Listened carefully', 'Felt rushed', 'Clear explanations', 'Long wait']],
  [/bakery|caf[eé]|coffee/i, ['Coffee', 'Cakes and pastries', 'Dine-in', 'Takeaway'],
    ['Fresh food', 'Food tasted stale', 'Enjoyed the coffee', 'Order was incorrect']],
  [/restaurant|food|kitchen|dining|catering|\bbar\b/i, ['Dine-in', 'Takeaway', 'Delivery', 'Catering', 'Table booking'],
    ['Tasty food', 'Food was bland', 'Generous portions', 'Small portions', 'Served hot', 'Arrived cold']],
  [/salon|spa\b|beauty|barber/i, ['Haircut', 'Hair colouring', 'Styling', 'Skin care', 'Massage'],
    ['Listened to my preferences', 'Style differed from request', 'Clean tools', 'Hygiene concerns']],
  [/gym|fitness|yoga/i, ['Gym membership', 'Personal training', 'Group classes', 'Yoga'],
    ['Helpful coaching', 'Limited guidance', 'Well-maintained equipment', 'Crowded facilities']],
  [/real estate|builders?|property/i, ['Property search', 'Site visits', 'Documentation', 'Handover'],
    ['Transparent pricing', 'Unexpected costs', 'Smooth paperwork', 'Delayed handover']],
  [/education|coaching|school|tuition|training/i, ['Classes', 'Tutoring', 'Study materials', 'Exam preparation'],
    ['Clear teaching', 'Hard to follow', 'Questions answered', 'Limited feedback']],
  [/automobile|garage|car repair|auto service/i, ['Vehicle servicing', 'Repairs', 'Spare parts', 'Inspection'],
    ['Accurate estimate', 'Unexpected charges', 'On-time delivery', 'Delayed delivery']],
  [/retail|store|shop|boutique/i, ['In-store shopping', 'Online order', 'Home delivery', 'Exchange'],
    ['Wide selection', 'Limited stock', 'Good product quality', 'Quality concerns']],
  [/\bit\b|tech|software|agency|web design/i, ['Website development', 'App development', 'Technical support', 'Design', 'Digital marketing'],
    ['Clear updates', 'Slow replies', 'Met deadlines', 'Missed deadlines']],
  [/professional|consult|legal|accounting/i, ['Consultation', 'Documentation', 'Follow-up'],
    ['Clear advice', 'Confusing advice', 'Transparent fees', 'Unexpected costs']],
];

const general = ['Helpful staff', 'Unhelpful staff', 'Quick response', 'Slow response', 'Good value', 'Expensive'];

export function reviewOptions(category = '', customServices = '') {
  const [, defaults, specific] = categories.find(([pattern]) => pattern.test(category))
    ?? [null, ['Consultation', 'Purchase', 'Installation', 'Repair', 'Support'], []];
  const custom = String(customServices || '').split(',').map(s => s.trim()).filter(s => s && s.length <= 50).slice(0, 5);
  const services = new Map();
  for (const label of [...custom, ...defaults, 'Other']) {
    const key = label.toLowerCase();
    if (!services.has(key)) services.set(key, label);
  }
  return { services: [...services.values()], experiences: [...new Set([...specific, ...general])] };
}
