import type { ImageMetadata } from 'astro';
import pdp1 from '../assets/img/pdp-1.png';
import pdp2 from '../assets/img/pdp-2.png';
import pdp3 from '../assets/img/pdp-3.png';
import pdp4 from '../assets/img/pdp-4.png';
import product1 from '../assets/img/product-1.png';
import product2 from '../assets/img/product-2.png';
import product3 from '../assets/img/product-3.png';
import product4 from '../assets/img/product-4.png';

export interface Product {
  slug: string;
  name: string;
  /** Price in LKR. */
  price: number;
  /** Old price in LKR. When set, the product is in the Sale category. */
  compareAtPrice?: number;
  /** Each string is one paragraph. Write 2-4 real sentences for SEO. */
  description: string[];
  images: { src: ImageMetadata; alt: string }[];
  colours: { name: string; hex: string }[];
  sizes: { label: string; available: boolean }[];
  /** Category slugs from categories.ts. */
  categories: string[];
  badges?: ('New Arrival' | 'Trending')[];
  isNew?: boolean;
  /** Slugs of products shown in "Complete the look". */
  completeTheLook?: string[];
}

const allSizes = (unavailable: string[] = []) =>
  ['S', 'M', 'L', 'XL', 'XXL'].map((label) => ({ label, available: !unavailable.includes(label) }));

// SAMPLE DATA from the Figma design. Replace names, prices, text and photos with the real catalog.
export const products: Product[] = [
  {
    slug: 'black-deep-v-neck-long-sleeve-lace-bodysuit',
    name: 'Black Deep V-neck Long Sleeves Women Lace Snap Crotch Bodysuit',
    price: 6100,
    description: [
      'A long sleeve bodysuit in sheer floral lace with a deep V neckline.',
      'The fitted cut follows the body from shoulder to hip, and a snap closure makes it easy to put on. Wear it alone, or layer it under high-waist jeans or a blazer for an evening look.',
      'Soft stretch lace keeps it comfortable from day to night.',
    ],
    images: [
      { src: pdp1, alt: 'Black long sleeve lace bodysuit with deep V neckline, front view' },
      { src: pdp3, alt: 'Black long sleeve lace bodysuit, side and back view' },
      { src: pdp2, alt: 'Black lace bodysuit styled with blue jeans' },
      { src: pdp4, alt: 'Black lace bodysuit with jeans, close front view' },
    ],
    colours: [
      { name: 'Ivory', hex: '#f4f3ef' },
      { name: 'Blue', hex: '#2f51ff' },
      { name: 'Red', hex: '#ff0019' },
    ],
    sizes: allSizes(['S']),
    categories: ['lingerie', 'bodysuits', 'long-sleeves'],
    badges: ['New Arrival', 'Trending'],
    isNew: true,
    completeTheLook: ['halter-keyhole-lace-teddy-black', 'plunge-lace-teddy-royal-blue'],
  },
  {
    slug: 'halter-keyhole-lace-teddy-black',
    name: 'Halter Keyhole Lace Teddy - Black',
    price: 3200,
    description: [
      'A black lace teddy with a halter neck and a keyhole front.',
      'A defined waistband shapes the silhouette, and the scalloped lace edge gives a soft finish at the hip.',
    ],
    images: [{ src: product1, alt: 'Black halter neck lace teddy with keyhole front' }],
    colours: [{ name: 'Black', hex: '#111111' }],
    sizes: allSizes(),
    categories: ['lingerie', 'bodysuits'],
    badges: ['New Arrival', 'Trending'],
    isNew: true,
  },
  {
    slug: 'plunge-lace-teddy-royal-blue',
    name: 'Plunge Lace Teddy - Royal Blue',
    price: 3200,
    description: [
      'A royal blue lace teddy with a deep plunge neckline and a halter tie.',
      'Small metal details at the front add shine, and the high leg cut lengthens the line of the body.',
    ],
    images: [{ src: product2, alt: 'Royal blue plunge lace teddy with halter neck' }],
    colours: [{ name: 'Royal Blue', hex: '#1d3fc4' }],
    sizes: allSizes(),
    categories: ['lingerie', 'bodysuits'],
    badges: ['New Arrival', 'Trending'],
    isNew: true,
  },
  {
    slug: 'plunge-lace-teddy-violet',
    name: 'Plunge Lace Teddy - Violet',
    price: 3200,
    description: [
      'A violet lace teddy with a deep plunge neckline and a halter tie.',
      'Sheer floral lace and a high leg cut make it a strong choice for a special evening.',
    ],
    images: [{ src: product3, alt: 'Violet plunge lace teddy with halter neck' }],
    colours: [{ name: 'Violet', hex: '#6a2c9c' }],
    sizes: allSizes(),
    categories: ['lingerie', 'bodysuits'],
    badges: ['New Arrival', 'Trending'],
    isNew: true,
  },
  {
    slug: 'halter-plunge-lace-teddy-black',
    name: 'Halter Plunge Lace Teddy - Black',
    price: 3200,
    description: [
      'A black lace teddy with a halter neck and a plunge front.',
      'Scalloped lace frames the neckline, and a small metal detail sits at the waist.',
    ],
    images: [{ src: product4, alt: 'Black halter plunge lace teddy' }],
    colours: [{ name: 'Black', hex: '#111111' }],
    sizes: allSizes(),
    categories: ['lingerie', 'bodysuits'],
    badges: ['New Arrival', 'Trending'],
    isNew: true,
  },
];

export function getProduct(slug: string) {
  return products.find((p) => p.slug === slug);
}

export function productsInCategory(slug: string) {
  if (slug === 'new-release') return products.filter((p) => p.isNew);
  if (slug === 'sale') return products.filter((p) => p.compareAtPrice);
  return products.filter((p) => p.categories.includes(slug));
}

export const newReleases = products.filter((p) => p.isNew);
