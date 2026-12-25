// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';

const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), ''), ...process.env };

// Canonical origin. Required on production builds (checked in src/lib/config.ts).
const site = env.PUBLIC_SITE_URL || 'https://tiernan-website.pages.dev';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  // Photos from the suite's Website tool (DATA_CONTRACT.md §3) are https URLs on its storage
  // host; Astro downloads and resizes them at build time. Only the suite supplies photo URLs.
  image: { remotePatterns: [{ protocol: 'https' }] },
  // Set to true by the live preview server build (next commit).
  vite: { define: { __LIVE_PREVIEW__: 'false' } },
  integrations: [
    sitemap(),
  ],
});
