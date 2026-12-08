// Fills the database and the media bucket with the first data: collections, the sample
// products of the design, two promotions and the store settings.
//
//   node scripts/seed.mjs            local database (for `npm run dev`)
//   node scripts/seed.mjs --remote   live database on Cloudflare
//
// It is safe to run again: rows that exist are not changed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const target = process.argv.includes('--remote') ? '--remote' : '--local';
const root = new URL('..', import.meta.url).pathname;
const tmp = join(root, '.wrangler', 'seed-tmp');
const bucket = 'nightbloom-media';
const img = (name) => join(root, 'src/assets/img', name);

const wrangler = (args) => execFileSync('npx', ['wrangler', ...args], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
const q = (value) => (value === null || value === undefined ? 'NULL' : `'${String(value).replaceAll("'", "''")}'`);

/** Makes the large and the small WebP file of a photo and puts them in the bucket. Returns the key. */
async function upload(file, key) {
  for (const [suffix, width] of [['', 1600], ['-sm', 640]]) {
    const out = join(tmp, `${key.replaceAll('/', '_')}${suffix}.webp`);
    await sharp(file).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(out);
    wrangler(['r2', 'object', 'put', `${bucket}/${key}${suffix}.webp`, '--file', out, '--content-type', 'image/webp', target]);
  }
  console.log(`  photo ${key}`);
  return `${key}.webp`;
}

const collections = [
  // slug, name, seoTitle, description, image, kind, rule, favorite, menu
  ['new-release', 'New Release', 'New Lingerie Releases', 'The newest Nightbloom pieces: fresh lace, new colours and limited styles, available to order in Sri Lanka.', null, 'automatic', 'new', 0, 1],
  ['lingerie', 'Lingerie', 'Lingerie in Sri Lanka', 'Lace teddies, bodysuits and matching sets from Nightbloom, made to feel as good as they look.', null, 'manual', null, 0, 1],
  ['bras', 'Bras', 'Bras in Sri Lanka', 'Everyday and occasion bras from Nightbloom, in soft lace, satin and mesh.', null, 'manual', null, 0, 1],
  ['shapewear', 'Shapewear', 'Shapewear in Sri Lanka', 'Smoothing shapewear from Nightbloom that sits comfortably under every outfit.', null, 'manual', null, 0, 1],
  ['for-him', 'For Him', 'For Him', 'Nightbloom pieces selected for him.', null, 'manual', null, 0, 1],
  ['gifting', 'Gifting', 'Lingerie Gifts', 'Gift ideas from Nightbloom, wrapped in our signature box.', null, 'manual', null, 0, 1],
  ['sale', 'SALE', 'Lingerie Sale', 'Nightbloom styles at reduced prices, while stock lasts.', null, 'automatic', 'sale', 0, 1],
  ['long-sleeves', 'Long Sleeves', 'Long Sleeve Lingerie', 'Long sleeve lace bodysuits and robes from Nightbloom.', 'cat-long-sleeves.png', 'manual', null, 1, 0],
  ['short-sleeves', 'Short Sleeves', 'Short Sleeve Lingerie', 'Short sleeve robes and lingerie sets from Nightbloom.', 'cat-short-sleeves.png', 'manual', null, 1, 0],
  ['bodysuits', 'Bodysuits', 'Lace Bodysuits', 'Lace bodysuits and teddies from Nightbloom, from plunge necklines to halter cuts.', 'cat-bodysuits.png', 'manual', null, 1, 0],
  ['garter-lingerie', 'Garter Lingeries', 'Garter Lingerie Sets', 'Garter lingerie sets from Nightbloom with matching suspenders.', 'cat-garter-lingerie.png', 'manual', null, 1, 0],
  ['pajamas-sleepwear', 'Pajamas & Sleepwear', 'Pajamas and Sleepwear', 'Satin slips, pajamas and sleepwear from Nightbloom.', 'cat-pajamas-sleepwear.png', 'manual', null, 1, 0],
  ['everyday-bra', 'Everyday Bra', 'Everyday Bras', 'Comfortable everyday bras from Nightbloom.', 'cat-everyday-bra.png', 'manual', null, 1, 0],
  ['panties', 'Panties', 'Panties', 'Lace and everyday panties from Nightbloom.', 'cat-panties.png', 'manual', null, 1, 0],
  ['stockings', 'Stockings', 'Stockings', 'Lace stockings and hosiery from Nightbloom.', 'cat-stockings.png', 'manual', null, 1, 0],
];

const sizes = ['S', 'M', 'L', 'XL', 'XXL'];

// SAMPLE products from the design. Replace them in the admin with the real catalog.
const products = [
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
      ['pdp-1.png', 'Black long sleeve lace bodysuit with deep V neckline, front view'],
      ['pdp-3.png', 'Black long sleeve lace bodysuit, side and back view'],
      ['pdp-2.png', 'Black lace bodysuit styled with blue jeans'],
      ['pdp-4.png', 'Black lace bodysuit with jeans, close front view'],
    ],
    colours: [['Ivory', '#f4f3ef'], ['Blue', '#2f51ff'], ['Red', '#ff0019']],
    soldOut: ['S'],
    collections: ['lingerie', 'bodysuits', 'long-sleeves'],
  },
  {
    slug: 'halter-keyhole-lace-teddy-black',
    name: 'Halter Keyhole Lace Teddy - Black',
    price: 3200,
    description: [
      'A black lace teddy with a halter neck and a keyhole front.',
      'A defined waistband shapes the silhouette, and the scalloped lace edge gives a soft finish at the hip.',
    ],
    images: [['product-1.png', 'Black halter neck lace teddy with keyhole front']],
    colours: [['Black', '#111111']],
    collections: ['lingerie', 'bodysuits'],
  },
  {
    slug: 'plunge-lace-teddy-royal-blue',
    name: 'Plunge Lace Teddy - Royal Blue',
    price: 3200,
    description: [
      'A royal blue lace teddy with a deep plunge neckline and a halter tie.',
      'Small metal details at the front add shine, and the high leg cut lengthens the line of the body.',
    ],
    images: [['product-2.png', 'Royal blue plunge lace teddy with halter neck']],
    colours: [['Royal Blue', '#1d3fc4']],
    collections: ['lingerie', 'bodysuits'],
  },
  {
    slug: 'plunge-lace-teddy-violet',
    name: 'Plunge Lace Teddy - Violet',
    price: 3200,
    description: [
      'A violet lace teddy with a deep plunge neckline and a halter tie.',
      'Sheer floral lace and a high leg cut make it a strong choice for a special evening.',
    ],
    images: [['product-3.png', 'Violet plunge lace teddy with halter neck']],
    colours: [['Violet', '#6a2c9c']],
    collections: ['lingerie', 'bodysuits'],
  },
  {
    slug: 'halter-plunge-lace-teddy-black',
    name: 'Halter Plunge Lace Teddy - Black',
    price: 3200,
    description: [
      'A black lace teddy with a halter neck and a plunge front.',
      'Scalloped lace frames the neckline, and a small metal detail sits at the waist.',
    ],
    images: [['product-4.png', 'Black halter plunge lace teddy']],
    colours: [['Black', '#111111']],
    collections: ['lingerie', 'bodysuits'],
  },
];

const settings = {
  store: {
    name: 'Nightbloom',
    email: 'hello@nightbloom.lk',
    phoneDisplay: '+94 78 705 2185',
    phoneE164: '+94787052185',
    whatsapp: '94787052185',
    address: 'Koswatte, Battaramulla, Sri Lanka',
    hours: 'Mon - Fri: 9:00 AM - 6:00 PM',
    currency: 'LKR',
    timezone: 'Asia/Colombo',
    language: 'English',
    facebook: 'https://www.facebook.com/',
    instagram: 'https://www.instagram.com/',
    tiktok: 'https://www.tiktok.com/',
  },
  checkout: {
    cashOnDelivery: true,
    shippingCents: 40000,
    freeShippingFromCents: 1000000,
    lowStockLevel: 5,
    orderEmail: 'hello@nightbloom.lk',
  },
  content: {
    announcement: 'Free Shipping on orders over LKR 10,000/-',
    notice: '',
    heroKicker: 'A New Era Of',
    heroTitle: 'Elegance AWAITS',
    marquee: ['Nightbloom', 'Made to be desired', 'Own the night', 'Unwrap the desire', 'Romance after dark'],
    banner1: { title: 'Lounge In Luxury', button: 'Discover Now', link: '/category/pajamas-sleepwear/' },
    banner2: { title: 'The Bestseller Edit', button: 'Discover Now', link: '/products/' },
    feature: {
      title: 'Night to Remember',
      text: 'A little mystery, a little mischief, and a whole lot of romance. Make your first night unforgettable with pieces that celebrate confidence, femininity, and the beauty of intimate moments.',
      button: 'Go ahead, darling',
      link: '/category/lingerie/',
    },
    promo1: { title: 'Seasonal Calendar', text: 'Celebrate every season in style.', button: 'Explore Calendar', link: '/category/gifting/' },
    promo2: { title: 'Outlet', text: 'Luxury finds, irresistible prices.', button: 'Shop Now', link: '/category/sale/' },
    snow: true,
  },
};

rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

console.log(`Seeding the ${target === '--remote' ? 'LIVE' : 'local'} database...`);
const sql = [];

for (const [index, c] of collections.entries()) {
  const [slug, name, seoTitle, description, image, kind, rule, favorite, menu] = c;
  const key = image ? await upload(img(image), `collections/${slug}`) : null;
  sql.push(
    `INSERT OR IGNORE INTO collections (slug, name, seo_title, description, image_key, kind, rule, is_favorite, in_menu, position) VALUES (${q(slug)}, ${q(name)}, ${q(seoTitle)}, ${q(description)}, ${q(key)}, ${q(kind)}, ${q(rule)}, ${favorite}, ${menu}, ${index});`,
  );
}

let sku = 101;
for (const p of products) {
  const pid = `(SELECT id FROM products WHERE slug = ${q(p.slug)})`;
  // The WHERE clause makes each statement do nothing when the product is already there.
  const fresh = `WHERE NOT EXISTS (SELECT 1 FROM product_images WHERE product_id = ${pid})`;
  sql.push(
    `INSERT OR IGNORE INTO products (slug, name, description, price_cents, status, product_type, is_new, is_trending) VALUES (${q(p.slug)}, ${q(p.name)}, ${q(p.description.join('\n\n'))}, ${p.price * 100}, 'active', 'Lingerie', 1, 1);`,
  );
  for (const collection of p.collections) {
    sql.push(
      `INSERT OR IGNORE INTO product_collections (product_id, collection_id) SELECT ${pid}, id FROM collections WHERE slug = ${q(collection)};`,
    );
  }
  let position = 0;
  for (const [colour, hex] of p.colours) {
    for (const size of sizes) {
      const stock = (p.soldOut ?? []).includes(size) ? 0 : 12;
      sql.push(
        `INSERT OR IGNORE INTO variants (product_id, sku, colour_name, colour_hex, size, on_hand, position) VALUES (${pid}, 'NB-${sku++}', ${q(colour)}, ${q(hex)}, ${q(size)}, ${stock}, ${position++});`,
      );
    }
  }
  const imageRows = [];
  for (const [index, [file, alt]] of p.images.entries()) {
    const key = await upload(img(file), `products/${p.slug}-${index + 1}`);
    imageRows.push(`SELECT ${pid}, ${q(key)}, ${q(alt)}, ${index} ${fresh}`);
  }
  sql.push(`INSERT INTO product_images (product_id, image_key, alt, position) ${imageRows.join(' UNION ALL ')};`);
}

sql.push(
  `INSERT OR IGNORE INTO promotions (code, title, kind, discount_type, value, first_order_only, usage_limit) VALUES ('WELCOME10', '10% off · First order only', 'code', 'percent', 10, 1, 500);`,
  `INSERT INTO promotions (code, title, kind, discount_type, min_subtotal_cents) SELECT '', 'Free shipping · Orders over LKR 10,000', 'automatic', 'free_shipping', 1000000 WHERE NOT EXISTS (SELECT 1 FROM promotions WHERE kind = 'automatic' AND discount_type = 'free_shipping');`,
);

for (const [key, value] of Object.entries(settings)) {
  const json = q(JSON.stringify(value));
  sql.push(
    `INSERT OR IGNORE INTO settings (key, value, draft, published_at) VALUES (${q(key)}, ${json}, ${json}, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));`,
  );
}

const file = join(tmp, 'seed.sql');
writeFileSync(file, sql.join('\n'));
wrangler(['d1', 'execute', 'nightbloom', target, '--file', file, '--yes']);
rmSync(tmp, { recursive: true, force: true });
console.log('Done.');
