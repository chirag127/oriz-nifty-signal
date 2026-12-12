// @ts-check
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// Static screener site for nifty.oriz.in. Astro static shell + ONE React
// island (the screener grid). Reads ../data/nifty_all_metrics.json at build
// time (scraper commits it daily; CF Pages rebuilds on the data push).
export default defineConfig({
  site: 'https://nifty.oriz.in',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: { '~': new URL('./src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') },
    },
  },
});
