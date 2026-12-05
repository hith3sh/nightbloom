# Nightbloom

Catalog site for [nightbloom.lk](https://nightbloom.lk). It is a static site made with [Astro](https://astro.build) and hosted on Cloudflare Workers.

## Commands

| Command           | Action                                          |
| ----------------- | ----------------------------------------------- |
| `npm install`     | Install the packages                            |
| `npm run dev`     | Start the local server at `localhost:4321`      |
| `npm run build`   | Build the site into `./dist/`                   |
| `npm run preview` | Show the built site locally                     |
| `npm run deploy`  | Build, then publish to Cloudflare with Wrangler |

## Where to edit content

| File                     | Content                                                        |
| ------------------------ | -------------------------------------------------------------- |
| `src/data/site.ts`       | Contact data, WhatsApp number, banner texts, menu, size guide  |
| `src/data/products.ts`   | Products: name, price, description, photos, colours, sizes     |
| `src/data/categories.ts` | Categories and their search-engine texts                       |
| `src/assets/img/`        | Photos. The build makes WebP files in the necessary sizes      |

The products in `products.ts` are sample data from the design. Replace them with the real catalog.

## Structure

- `src/pages/index.astro`: landing page
- `src/pages/products/[slug].astro`: product page with size guide and "Order on WhatsApp"
- `src/pages/category/[slug].astro`: category pages. A category with no products is hidden from search engines
- `src/pages/sitemap.xml.ts`: sitemap, made at each build
- `src/layouts/Base.astro`: page shell with the SEO tags

## Font

The headings use the "Big Bang" font in the design. It is not a free web font, thus the site uses Italiana until the licensed font file is added.
