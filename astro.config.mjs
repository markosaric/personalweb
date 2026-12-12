// @ts-check
import { readdirSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// The Deep Dives pages are marked noindex while they have no lessons, so they
// stay out of the sitemap until the first lesson file exists too.
const hasLessons = readdirSync('./src/content/learn/lessons', { recursive: true }).some((f) => String(f).endsWith('.md'));

export default defineConfig({
  site: 'https://www.msaric.eu',
  integrations: [
    sitemap({
      filter: (page) => hasLessons || !new URL(page).pathname.startsWith('/learn/'),
    }),
  ],
});
