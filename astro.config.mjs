// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';

const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), ''), ...process.env };

// Canonical origin. Required on production builds (checked in src/lib/config.ts).
const site = env.PUBLIC_SITE_URL || 'https://tiernan-website.pages.dev';

// Supabase Storage host, so astro:assets can fetch and optimize CMS photos at build time.
const remotePatterns = [];
if (env.PUBLIC_SUPABASE_URL) {
  const { protocol, hostname } = new URL(env.PUBLIC_SUPABASE_URL);
  remotePatterns.push({
    protocol: protocol.replace(':', ''),
    hostname,
    pathname: '/storage/v1/object/public/**',
  });
}

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/booking/') && !page.includes('/newsletter/'),
    }),
  ],
  image: { remotePatterns },
});
