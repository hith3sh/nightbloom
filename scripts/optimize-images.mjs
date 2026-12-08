// Makes WebP versions of the site photos (hero, banners) in several widths.
// Pages render on the server, where images cannot be resized, thus this runs before `dev` and `build`.
//   Input:  src/assets/img/<name>.(png|jpg)
//   Output: public/img/<name>-<width>.webp, public/img/og.jpg, src/data/photos.json
import { mkdirSync, statSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const root = new URL('..', import.meta.url).pathname;
const source = join(root, 'src/assets/img');
const out = join(root, 'public/img');
const widths = [480, 800, 1280, 1920];
// Product and collection photos are not here: they are in the media bucket.
const photos = ['hero.png', 'banner-lounge.png', 'banner-bestseller.png', 'bridal.png', 'promo-seasonal.jpg', 'promo-outlet.jpg', 'page-banner.jpg', 'menu-feature.jpg'];

mkdirSync(out, { recursive: true });
const fresh = (file, input) => existsSync(file) && statSync(file).mtimeMs >= statSync(input).mtimeMs;
const manifest = {};
let made = 0;

for (const file of photos) {
  const input = join(source, file);
  const name = file.replace(/\.\w+$/, '');
  const { width, height } = await sharp(input).metadata();
  // Widths larger than the photo are replaced by the full width of the photo.
  const sizes = [...new Set(widths.map((w) => Math.min(w, width)))];
  for (const w of sizes) {
    const target = join(out, `${name}-${w}.webp`);
    if (fresh(target, input)) continue;
    await sharp(input).resize({ width: w }).webp({ quality: 80 }).toFile(target);
    made++;
  }
  manifest[name] = { width, height, widths: sizes };
}

// The default image for link previews (WhatsApp, Facebook).
const og = join(out, 'og.jpg');
if (!fresh(og, join(source, 'hero.png'))) {
  await sharp(join(source, 'hero.png')).resize({ width: 1200, height: 630, fit: 'cover' }).jpeg({ quality: 82 }).toFile(og);
  made++;
}

writeFileSync(join(root, 'src/data/photos.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Site photos: ${made} files made, ${photos.length} photos ready.`);
