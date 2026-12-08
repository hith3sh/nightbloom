// Storefront catalog: products and collections from the database.
import { all, first, getSetting, marks } from './db';

export interface Product {
  id: number;
  slug: string;
  name: string;
  /** In rupees, for display. */
  price: number;
  compareAtPrice: number | null;
  description: string[];
  images: { key: string; alt: string }[];
  colours: { name: string; hex: string }[];
  sizes: { label: string; available: boolean }[];
  variants: { id: number; colour: string; size: string; available: number }[];
  badges: string[];
  isNew: boolean;
  seoTitle: string;
  seoDescription: string;
  updatedAt: string;
}

export interface Collection {
  id: number;
  slug: string;
  name: string;
  seoTitle: string;
  description: string;
  imageKey: string | null;
  kind: 'manual' | 'automatic';
  rule: string | null;
  favorite: boolean;
  inMenu: boolean;
}

/** SQL condition: product `p` is in collection `c`. Automatic collections use their rule. */
export const inCollection = `(
  (c.kind = 'manual' AND EXISTS (SELECT 1 FROM product_collections pc WHERE pc.product_id = p.id AND pc.collection_id = c.id))
  OR (c.kind = 'automatic' AND c.rule = 'new' AND p.is_new = 1)
  OR (c.kind = 'automatic' AND c.rule = 'sale' AND p.compare_at_cents IS NOT NULL)
  OR (c.kind = 'automatic' AND c.rule = 'all')
)`;

/** SQL expression: number of products (not archived) in collection `c`. */
export const collectionCount = `(SELECT COUNT(*) FROM products p WHERE p.status <> 'archived' AND ${inCollection})`;

interface ProductRow {
  id: number; slug: string; name: string; description: string; price_cents: number; compare_at_cents: number | null;
  is_new: number; is_trending: number; seo_title: string; seo_description: string; updated_at: string;
}

async function hydrate(rows: ProductRow[]): Promise<Product[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const [images, variants] = await Promise.all([
    all<{ product_id: number; image_key: string; alt: string }>(
      `SELECT product_id, image_key, alt FROM product_images WHERE product_id IN (${marks(ids)}) ORDER BY position, id`,
      ...ids,
    ),
    all<{ id: number; product_id: number; colour_name: string; colour_hex: string; size: string; available: number }>(
      `SELECT id, product_id, colour_name, colour_hex, size, on_hand - committed AS available FROM variants
       WHERE product_id IN (${marks(ids)}) ORDER BY position, id`,
      ...ids,
    ),
  ]);
  return rows.map((row) => {
    const own = variants.filter((variant) => variant.product_id === row.id);
    const colours = new Map<string, string>();
    const sizes = new Map<string, boolean>();
    for (const variant of own) {
      if (variant.colour_name && !colours.has(variant.colour_name)) colours.set(variant.colour_name, variant.colour_hex || '#111111');
      // A size is available when one colour or more has stock.
      if (variant.size) sizes.set(variant.size, (sizes.get(variant.size) ?? false) || variant.available > 0);
    }
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      price: row.price_cents / 100,
      compareAtPrice: row.compare_at_cents === null ? null : row.compare_at_cents / 100,
      description: row.description.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean),
      images: images.filter((image) => image.product_id === row.id).map((image) => ({ key: image.image_key, alt: image.alt || row.name })),
      colours: [...colours].map(([name, hex]) => ({ name, hex })),
      sizes: [...sizes].map(([label, available]) => ({ label, available })),
      variants: own.map((variant) => ({ id: variant.id, colour: variant.colour_name, size: variant.size, available: Math.max(variant.available, 0) })),
      badges: [row.is_new ? 'New Arrival' : '', row.is_trending ? 'Trending' : ''].filter(Boolean),
      isNew: Boolean(row.is_new),
      seoTitle: row.seo_title,
      seoDescription: row.seo_description,
      updatedAt: row.updated_at,
    };
  });
}

export function soldOut(product: Product) {
  return product.variants.every((variant) => variant.available <= 0);
}

export async function allProducts() {
  return hydrate(await all<ProductRow>("SELECT * FROM products p WHERE p.status = 'active' ORDER BY p.created_at DESC, p.id DESC"));
}

export async function getProduct(slug: string) {
  return (await hydrate(await all<ProductRow>("SELECT * FROM products WHERE slug = ? AND status = 'active'", slug)))[0] ?? null;
}

export async function newReleases(limit = 12) {
  return hydrate(
    await all<ProductRow>("SELECT * FROM products p WHERE p.status = 'active' AND p.is_new = 1 ORDER BY p.created_at DESC, p.id DESC LIMIT ?", limit),
  );
}

export async function productsInCollection(collectionId: number) {
  return hydrate(
    await all<ProductRow>(
      `SELECT p.* FROM products p JOIN collections c ON c.id = ? WHERE p.status = 'active' AND ${inCollection} ORDER BY p.created_at DESC, p.id DESC`,
      collectionId,
    ),
  );
}

interface CollectionRow {
  id: number; slug: string; name: string; seo_title: string; description: string; image_key: string | null;
  kind: 'manual' | 'automatic'; rule: string | null; is_favorite: number; in_menu: number;
}
const toCollection = (row: CollectionRow): Collection => ({
  id: row.id, slug: row.slug, name: row.name, seoTitle: row.seo_title || row.name, description: row.description, imageKey: row.image_key,
  kind: row.kind, rule: row.rule, favorite: Boolean(row.is_favorite), inMenu: Boolean(row.in_menu),
});

export async function allCollections() {
  return (await all<CollectionRow>("SELECT * FROM collections WHERE status = 'active' ORDER BY position, name")).map(toCollection);
}

export async function getCollection(slug: string) {
  const row = await first<CollectionRow>("SELECT * FROM collections WHERE slug = ? AND status = 'active'", slug);
  return row ? toCollection(row) : null;
}

export interface StoreSettings {
  name: string; email: string; phoneDisplay: string; phoneE164: string; whatsapp: string; address: string; hours: string;
  currency: string; timezone: string; language: string; facebook: string; instagram: string; tiktok: string;
}

interface Banner { title: string; button: string; link: string }
export interface SiteContent {
  announcement: string;
  notice: string;
  heroKicker: string;
  heroTitle: string;
  marquee: string[];
  banner1: Banner;
  banner2: Banner;
  feature: Banner & { text: string };
  promo1: Banner & { text: string };
  promo2: Banner & { text: string };
  snow: boolean;
}

export const getStore = () => getSetting<StoreSettings>('store');
/** `draft` gives the content that is not published yet, for the preview in the admin. */
export const getContent = (draft = false) => getSetting<SiteContent>('content', draft);
