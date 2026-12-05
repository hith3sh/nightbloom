// Site-wide settings. Edit the values here; all pages read them.

export const site = {
  name: 'Nightbloom',
  url: 'https://nightbloom.lk',
  tagline: 'Luxury lingerie in Sri Lanka',
  description:
    'Nightbloom is a Sri Lankan lingerie label. Explore lace bodysuits, bras, shapewear, sleepwear and bridal lingerie, and order directly on WhatsApp.',
  locale: 'en_LK',
  currency: 'LKR',

  // Contact data from the Figma footer. Replace with the real values.
  address: 'Malabe, Sri Lanka',
  phoneDisplay: '+94 074 254 0610',
  phoneE164: '+94742540610',
  whatsapp: '94742540610',
  email: 'hello@nightbloom.lk',
  hours: 'Mon - Fri: 9:00 AM - 6:00 PM',

  social: {
    facebook: 'https://www.facebook.com/',
    instagram: 'https://www.instagram.com/',
    tiktok: 'https://www.tiktok.com/',
  },

  announcement: 'Free Shipping on orders over LKR 10,000/-',
  // Shown below the header on inner pages. Set to '' to hide it.
  notice: '',
  marquee: 'Nightbloom Fantacy',
};

export const mainNav = [
  { label: 'New Release', slug: 'new-release' },
  { label: 'Lingerie', slug: 'lingerie' },
  { label: 'Bras', slug: 'bras' },
  { label: 'Shapewear', slug: 'shapewear' },
  { label: 'For Him', slug: 'for-him' },
  { label: 'Gifting', slug: 'gifting' },
  { label: 'SALE', slug: 'sale' },
];

export const footerQuickLinks = mainNav.slice(0, 4);

export const sizeGuide = {
  columns: ['Label Size', 'UK', 'Waist', 'Hips', 'Height'],
  rows: [
    { size: 'XS', uk: '6', waist: '24.4-26', hips: '34.3-35.9', height: `5'3"-5'5"`, rise: '22.1', inseam: '8.7' },
    { size: 'S', uk: '8', waist: '26-27.6', hips: '35.9-37.4', height: `5'5"-5'7"` },
    { size: 'M', uk: '10', waist: '27.6-29.2', hips: '37.4-39', height: `5'7"-5'9"` },
    { size: 'L', uk: '12/14', waist: '29.6-31.9', hips: '39.4-41.8', height: `5'9"-5'11"` },
    { size: 'XL', uk: '16', waist: '31.9-34.3', hips: '41.8-44.1', height: `5'9"-5'11"` },
  ] as { size: string; uk: string; waist: string; hips: string; height: string; rise?: string; inseam?: string }[],
};

export function whatsappLink(message: string) {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;
}

export function formatPrice(value: number) {
  const [whole, cents] = value.toFixed(2).split('.');
  return { whole: Number(whole).toLocaleString('en-US'), cents };
}
