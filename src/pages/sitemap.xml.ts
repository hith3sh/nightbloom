import type { APIRoute } from 'astro';
import { categories } from '../data/categories';
import { products, productsInCategory } from '../data/products';
import { site } from '../data/site';

// Only pages that search engines must index. Empty categories and placeholder pages are left out.
export const GET: APIRoute = () => {
  const paths = [
    '/',
    '/products/',
    '/support/',
    ...categories.filter((c) => productsInCategory(c.slug).length > 0).map((c) => `/category/${c.slug}/`),
    ...products.map((p) => `/products/${p.slug}/`),
  ];
  const lastmod = new Date().toISOString().slice(0, 10);

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${new URL(path, site.url).href}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;

  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
