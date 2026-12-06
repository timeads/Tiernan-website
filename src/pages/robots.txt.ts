import type { APIRoute } from 'astro';
import { useSampleData } from '../lib/config';

export const GET: APIRoute = ({ site }) => {
  const lines = useSampleData
    ? ['User-agent: *', 'Disallow: /']
    : ['User-agent: *', 'Disallow: /booking/', 'Disallow: /newsletter/', '', `Sitemap: ${new URL('/sitemap-index.xml', site).href}`];
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain' } });
};
