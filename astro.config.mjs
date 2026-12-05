// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://nightbloom.lk',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
