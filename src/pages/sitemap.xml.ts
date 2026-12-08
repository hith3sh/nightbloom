import type { APIRoute } from 'astro';
import { all } from '../lib/db';
import { inCollection } from '../lib/catalog';

// Only pages that search engines must index. Empty categories and placeholder pages are left out.
export const GET: APIRoute = async ({ site }) => {
  const [collections, products] = await Promise.all([
    all<{ slug: string }>(
      `SELECT c.slug FROM collections c WHERE c.status = 'active'
       AND (SELECT COUNT(*) FROM products p WHERE p.status = 'active' AND ${inCollection}) > 0
       ORDER BY c.position`,
    ),
    all<{ slug: string; updated_at: string }>("SELECT slug, updated_at FROM products WHERE status = 'active' ORDER BY id"),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const pages = [
    ...['/', '/products/', '/support/'].map((path) => ({ path, lastmod: today })),
    ...collections.map((collection) => ({ path: `/category/${collection.slug}/`, lastmod: today })),
    ...products.map((product) => ({ path: `/products/${product.slug}/`, lastmod: product.updated_at.slice(0, 10) })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((page) => `  <url><loc>${new URL(page.path, site).href}</loc><lastmod>${page.lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;

  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
};
