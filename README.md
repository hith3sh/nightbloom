# Nightbloom

Online store for [nightbloom.lk](https://nightbloom.lk): storefront and store admin. It is made with [Astro](https://astro.build) and runs on Cloudflare Workers, with a D1 database and an R2 bucket for photos.

## Commands

| Command                                      | Action                                                        |
| -------------------------------------------- | ------------------------------------------------------------- |
| `npm install`                                | Install the packages                                          |
| `npm run db:migrate`                         | Make or update the local database                             |
| `npm run db:seed`                            | Put the first data and photos in the local database           |
| `npm run admin:create -- <email> "<name>"`   | Make an admin user, or set a new password                     |
| `npm run dev`                                | Start the local server at `localhost:4321`                    |
| `npm run build`                              | Build the site into `./dist/`                                 |
| `npm run preview`                            | Show the built site locally                                   |
| `npm run deploy`                             | Build, update the live database, publish to Cloudflare        |

Add `--remote` to the seed and admin commands to work on the live database:
`node scripts/seed.mjs --remote`, `node scripts/create-admin.mjs <email> "<name>" --remote`.

## First setup on Cloudflare

Do these steps one time, before the first `npm run deploy`:

1. `npx wrangler d1 create nightbloom`, then put the `database_id` from the output in `wrangler.jsonc`.
2. `npx wrangler r2 bucket create nightbloom-media`.
3. `npx wrangler d1 migrations apply nightbloom --remote`
4. `node scripts/seed.mjs --remote`
5. `node scripts/create-admin.mjs <email> "<name>" --remote`

## Store admin

The admin is at `/admin/`. Products, stock, orders, customers, promotions, collections, the home page texts and the store settings are edited there and kept in the database.

- Orders are made in the admin with "Create order" (for WhatsApp and phone orders). The storefront has no cart or checkout yet.
- An order reserves stock ("committed"). "Fulfill order" removes the units from the stock on hand. Cancel and return put them back.
- Website texts are saved as a draft. "Publish changes" makes them live. `/?preview=1` shows the draft to a signed-in admin.

## Structure

- `migrations/`: database schema. Add a new numbered file for each change
- `src/lib/`: database access (`db.ts`), login (`auth.ts`), storefront queries (`catalog.ts`), order and stock rules (`orders.ts`)
- `src/pages/admin/`: the admin screens. `src/middleware.ts` asks for a login on all of them
- `src/pages/`: storefront pages. They render on the server at each request
- `src/worker.ts`: Worker entry. It serves `/media/*` (photos from R2) and `/video/*` (with Range support)
- `src/data/site.ts`: size guide and small helpers
- `src/assets/img/`: site photos (hero, banners). `scripts/optimize-images.mjs` makes WebP files in `public/img/` before each build

The products in `scripts/seed.mjs` are sample data from the design. Replace them in the admin with the real catalog.

## Font

The headings use the "Big Bang" font in the design. It is not a free web font, thus the site uses Italiana until the licensed font file is added.
