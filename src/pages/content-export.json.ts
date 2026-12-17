import type { APIRoute } from 'astro';
import { contentExport } from '../lib/content';

/**
 * Today's content in the suite's shape (DATA_CONTRACT.md §3.4), for the Website tool's
 * one-time "Import from my site". Public content only, nothing that isn't on the pages.
 */
export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error('[content-export] Astro `site` is not set.');
  return new Response(JSON.stringify(contentExport(site), null, 2) + '\n', {
    headers: { 'Content-Type': 'application/json' },
  });
};
