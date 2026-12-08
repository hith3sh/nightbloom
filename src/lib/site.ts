// Site-wide data for the storefront: fixed values, plus the settings and content from the database.
import { all } from './db';
import type { SiteContent, StoreSettings } from './catalog';

const fixed = {
  name: 'Nightbloom',
  url: 'https://nightbloom.lk',
  tagline: 'Luxury lingerie in Sri Lanka',
  description:
    'Nightbloom is a Sri Lankan lingerie label. Explore lace bodysuits, bras, shapewear, sleepwear and bridal lingerie, and order directly on WhatsApp.',
  locale: 'en_LK',
  currency: 'LKR',
};

export async function loadSite(draft: boolean) {
  const [settings, nav] = await Promise.all([
    all<{ key: string; value: string; draft: string | null }>("SELECT key, value, draft FROM settings WHERE key IN ('store', 'content')"),
    all<{ label: string; slug: string }>("SELECT name AS label, slug FROM collections WHERE in_menu = 1 AND status = 'active' ORDER BY position, name"),
  ]);
  const read = <T,>(key: string) => {
    const row = settings.find((item) => item.key === key);
    if (!row) throw new Error(`The setting "${key}" is missing. Run: node scripts/seed.mjs`);
    return JSON.parse(draft && row.draft ? row.draft : row.value) as T;
  };
  const store = read<StoreSettings>('store');
  const content = read<SiteContent>('content');
  return {
    ...fixed,
    address: store.address,
    phoneDisplay: store.phoneDisplay,
    phoneE164: store.phoneE164,
    whatsapp: store.whatsapp,
    email: store.email,
    hours: store.hours,
    social: { facebook: store.facebook, instagram: store.instagram, tiktok: store.tiktok },
    announcement: content.announcement,
    notice: content.notice,
    marquee: content.marquee,
    snow: content.snow,
    content,
    nav,
    /** True when an admin looks at the draft content. */
    preview: draft,
  };
}

export type Site = Awaited<ReturnType<typeof loadSite>>;
