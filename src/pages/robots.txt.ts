import type { APIRoute } from 'astro';
import { useSampleClasses } from '../lib/config';

export const GET: APIRoute = ({ site }) => {
  const lines = useSampleClasses
    ? ['User-agent: *', 'Disallow: /']
    : ['User-agent: *', 'Allow: /', '', `Sitemap: ${new URL('/sitemap-index.xml', site).href}`];
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain' } });
};
