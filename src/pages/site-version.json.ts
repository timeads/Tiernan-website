import type { APIRoute } from 'astro';
import { contentIsDraft, contentVersion } from '../lib/content';

/**
 * Which content this build shows (DATA_CONTRACT.md §3.3). The suite's Website tool reads it
 * to tell "Preview ready" and "Live" apart from a build still running.
 */
export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({ content_version: contentVersion, draft: contentIsDraft, built_at: new Date().toISOString() }) + '\n',
    { headers: { 'Content-Type': 'application/json' } },
  );
