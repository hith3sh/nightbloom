// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
  site: 'https://nightbloom.lk',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Pages read products and orders from the database, thus they render on the server at each request.
  output: 'server',
  // 'compile': photos in src/assets are optimized at build time, as before.
  adapter: cloudflare({ imageService: 'compile' }),
  // The shop has its own admin sessions in the database. Astro sessions (KV) are not used.
  session: false,
  security: { checkOrigin: true },
});
