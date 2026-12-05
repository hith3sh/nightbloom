import type { ImageMetadata } from 'astro';
import longSleeves from '../assets/img/cat-long-sleeves.png';
import shortSleeves from '../assets/img/cat-short-sleeves.png';
import bodysuits from '../assets/img/cat-bodysuits.png';
import garter from '../assets/img/cat-garter-lingerie.png';
import pajamas from '../assets/img/cat-pajamas-sleepwear.png';
import everydayBra from '../assets/img/cat-everyday-bra.png';
import panties from '../assets/img/cat-panties.png';
import stockings from '../assets/img/cat-stockings.png';

export interface Category {
  slug: string;
  name: string;
  /** Page title for search engines. */
  seoTitle: string;
  /** 1-2 sentences. Shown on the category page and used as the meta description. */
  description: string;
  image?: ImageMetadata;
  /** Shown in the "All Your Favorites" grid. */
  favorite?: boolean;
}

export const categories: Category[] = [
  {
    slug: 'new-release',
    name: 'New Release',
    seoTitle: 'New Lingerie Releases',
    description: 'The newest Nightbloom pieces: fresh lace, new colours and limited styles, available to order in Sri Lanka.',
  },
  {
    slug: 'lingerie',
    name: 'Lingerie',
    seoTitle: 'Lingerie in Sri Lanka',
    description: 'Lace teddies, bodysuits and matching sets from Nightbloom, made to feel as good as they look.',
  },
  {
    slug: 'bras',
    name: 'Bras',
    seoTitle: 'Bras in Sri Lanka',
    description: 'Everyday and occasion bras from Nightbloom, in soft lace, satin and mesh.',
  },
  {
    slug: 'shapewear',
    name: 'Shapewear',
    seoTitle: 'Shapewear in Sri Lanka',
    description: 'Smoothing shapewear from Nightbloom that sits comfortably under every outfit.',
  },
  {
    slug: 'for-him',
    name: 'For Him',
    seoTitle: 'For Him',
    description: 'Nightbloom pieces selected for him.',
  },
  {
    slug: 'gifting',
    name: 'Gifting',
    seoTitle: 'Lingerie Gifts',
    description: 'Gift ideas from Nightbloom, wrapped in our signature box.',
  },
  {
    slug: 'sale',
    name: 'Sale',
    seoTitle: 'Lingerie Sale',
    description: 'Nightbloom styles at reduced prices, while stock lasts.',
  },
  {
    slug: 'long-sleeves',
    name: 'Long Sleeves',
    seoTitle: 'Long Sleeve Lingerie',
    description: 'Long sleeve lace bodysuits and robes from Nightbloom.',
    image: longSleeves,
    favorite: true,
  },
  {
    slug: 'short-sleeves',
    name: 'Short Sleeves',
    seoTitle: 'Short Sleeve Lingerie',
    description: 'Short sleeve robes and lingerie sets from Nightbloom.',
    image: shortSleeves,
    favorite: true,
  },
  {
    slug: 'bodysuits',
    name: 'Bodysuits',
    seoTitle: 'Lace Bodysuits',
    description: 'Lace bodysuits and teddies from Nightbloom, from plunge necklines to halter cuts.',
    image: bodysuits,
    favorite: true,
  },
  {
    slug: 'garter-lingerie',
    name: 'Garter Lingeries',
    seoTitle: 'Garter Lingerie Sets',
    description: 'Garter lingerie sets from Nightbloom with matching suspenders.',
    image: garter,
    favorite: true,
  },
  {
    slug: 'pajamas-sleepwear',
    name: 'Pajamas & Sleepwear',
    seoTitle: 'Pajamas and Sleepwear',
    description: 'Satin slips, pajamas and sleepwear from Nightbloom.',
    image: pajamas,
    favorite: true,
  },
  {
    slug: 'everyday-bra',
    name: 'Everyday Bra',
    seoTitle: 'Everyday Bras',
    description: 'Comfortable everyday bras from Nightbloom.',
    image: everydayBra,
    favorite: true,
  },
  {
    slug: 'panties',
    name: 'Panties',
    seoTitle: 'Panties',
    description: 'Lace and everyday panties from Nightbloom.',
    image: panties,
    favorite: true,
  },
  {
    slug: 'stockings',
    name: 'Stockings',
    seoTitle: 'Stockings',
    description: 'Lace stockings and hosiery from Nightbloom.',
    image: stockings,
    favorite: true,
  },
];

export const favoriteCategories = categories.filter((c) => c.favorite);

export function getCategory(slug: string) {
  return categories.find((c) => c.slug === slug);
}
