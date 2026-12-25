// @ts-check
import { defineConfig, passthroughImageService } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import node from '@astrojs/node';
import { loadEnv } from 'vite';

const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), ''), ...process.env };

// Canonical origin. Required on production builds (checked in src/lib/config.ts).
const site = env.PUBLIC_SITE_URL || 'https://tiernan-website.pages.dev';

// Live preview server (docs/DATA_CONTRACT.md §4.5): every page rendered on request from the
// Website tool's draft, on Railway. The default (and Cloudflare Pages) is the static site.
const live = env.LIVE_PREVIEW === 'true';
if (live && process.env.CF_PAGES_BRANCH === 'main') {
  throw new Error('LIVE_PREVIEW is set on a production Cloudflare build. The live preview server runs on Railway only.');
}
if (live && (env.CONTENT_SOURCE ?? '').trim() !== 'suite') {
  throw new Error('LIVE_PREVIEW needs CONTENT_SOURCE=suite (it shows the Website tool draft).');
}
// The draft token is read from process.env only (src/lib/config.ts), so the live preview
// server reads it when it runs and it is never baked into a build. A static build may take
// it from a local .env file.
if (!live && env.SITE_PREVIEW_TOKEN && !process.env.SITE_PREVIEW_TOKEN) process.env.SITE_PREVIEW_TOKEN = env.SITE_PREVIEW_TOKEN;

export default defineConfig({
  site,
  output: live ? 'server' : 'static',
  ...(live ? { adapter: node({ mode: 'standalone' }) } : {}),
  trailingSlash: 'never',
  build: { format: 'file' },
  // Photos from the suite's Website tool (DATA_CONTRACT.md §3) are https URLs on its storage
  // host; Astro downloads and resizes them at build time. Only the suite supplies photo URLs.
  // The live preview shows them straight from those URLs, without resizing.
  image: live ? { service: passthroughImageService() } : { remotePatterns: [{ protocol: 'https' }] },
  vite: { define: { __LIVE_PREVIEW__: JSON.stringify(live) } },
  integrations: live ? [] : [sitemap()],
});
