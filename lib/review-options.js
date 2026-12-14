const general = {
  staff: 'Staff', service: 'Service', quality: 'Product or work quality', value: 'Value for money',
  cleanliness: 'Cleanliness', atmosphere: 'Atmosphere', wait_time: 'Wait time', issue_resolution: 'How an issue was handled',
};

// Topics describe the service experienced, without suggesting a rating.
const categories = [
  [/marketing|growth agency|advertis|digital agency|\bseo\b|branding/i,
    ['Search engine optimisation (SEO)', 'Social media marketing', 'Google Ads', 'Meta ads', 'Lead generation', 'Content creation', 'Website design', 'Campaign reporting']],
  [/hotel|resort|hostel|lodging|hospitality|homestay|guest house/i,
    ['Room cleanliness', 'Bed comfort', 'Check-in', 'Room service', 'Breakfast', 'Location', 'Wi-Fi', 'Parking']],
  [/dentist|dental/i, ['Appointment booking', 'Dental consultation', 'Treatment explanation', 'Clinic hygiene', 'Follow-up care']],
  [/hospital|healthcare|clinic|doctor|physio|medical/i,
    ['Appointment booking', 'Doctor consultation', 'Explanation of care', 'Clinic hygiene', 'Follow-up support']],
  [/bakery|caf[eé]|coffee/i, ['Coffee', 'Cakes and pastries', 'Freshness', 'Seating', 'Takeaway']],
  [/restaurant|food|kitchen|dining|catering|\bbar\b/i, ['Food taste', 'Portion size', 'Menu variety', 'Table service', 'Delivery', 'Hygiene']],
  [/salon|spa\b|beauty|barber/i, ['Haircut', 'Hair colouring', 'Styling', 'Skin care', 'Appointment booking', 'Hygiene']],
  [/gym|fitness|yoga/i, ['Equipment', 'Personal training', 'Group classes', 'Trainer guidance', 'Changing rooms']],
  [/real estate|builders?|property/i, ['Property options', 'Site visits', 'Pricing clarity', 'Documentation', 'Handover']],
  [/education|coaching|school|tuition|training/i, ['Teaching style', 'Course content', 'Study materials', 'Doubt clearing', 'Class schedule']],
  [/automobile|garage|car repair|auto service/i, ['Vehicle servicing', 'Repairs', 'Spare parts', 'Cost estimate', 'Delivery time']],
  [/retail|store|shop|boutique/i, ['Product range', 'Product quality', 'Stock availability', 'Billing', 'Exchange process']],
  [/\bit\b|tech|software|agency|web design/i, ['Website development', 'App development', 'Technical support', 'Design', 'Digital marketing', 'Project delivery']],
  [/professional|consult|legal|accounting/i, ['Consultation', 'Communication', 'Turnaround time', 'Fee transparency', 'Follow-up']],
];

export function reviewOptions(category = '', services = '') {
  const topics = categories.find(([pattern]) => pattern.test(category))?.[1] ?? [];
  const options = new Map();
  function add(value, label) {
    const key = label.toLowerCase();
    if (!options.has(key)) options.set(key, { value, label });
  }
  for (const service of String(services || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 5)) {
    if (service.length <= 50) add('custom:' + service, service);
  }
  for (const label of topics) add('topic:' + label, label);
  const limit = Math.max(10, options.size + 3);
  for (const [value, label] of Object.entries(general)) add(value, label);
  return [...options.values()].slice(0, limit);
}
