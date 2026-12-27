import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://himanshu5trpth.github.io',
  base: '/half-measured-healthcare-agents',
  output: 'static',
  integrations: [react(), sitemap()],
});
