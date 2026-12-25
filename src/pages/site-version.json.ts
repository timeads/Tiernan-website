import type { APIRoute } from 'astro';
import { getContent } from '../lib/content';

/**
 * Which content this build shows (DATA_CONTRACT.md §3.3). The suite's Website tool reads it
 * to tell "Preview ready" and "Live" apart from a build still running. On the live preview
 * server (§4.5) it is answered on request, with the draft revision it just read.
 */
export const GET: APIRoute = async ({ locals }) => {
  const content = await getContent(locals);
  return new Response(
    JSON.stringify({ content_version: content.version, draft: content.draft, built_at: new Date().toISOString() }) + '\n',
    { headers: { 'Content-Type': 'application/json' } },
  );
};
