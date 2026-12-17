import type { APIRoute } from 'astro';
import { previewMode } from '../lib/config';

export const GET: APIRoute = ({ site }) => {
  const lines = previewMode
    ? ['User-agent: *', 'Disallow: /']
    : ['User-agent: *', 'Allow: /', '', `Sitemap: ${new URL('/sitemap-index.xml', site).href}`];
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain' } });
};
