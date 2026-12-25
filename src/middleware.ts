import { defineMiddleware } from 'astro:middleware';
import { frameAncestors, livePreview } from './lib/config';

/**
 * Live preview server only (DATA_CONTRACT.md §4.5): never indexed, never cached, and shown in
 * a frame only by the suite (FRAME_ANCESTORS). Static builds pass straight through.
 */
export const onRequest = defineMiddleware(async (_context, next) => {
  const response = await next();
  if (!livePreview) return response;
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', 'noindex');
  headers.set('Cache-Control', 'no-store');
  headers.set('Content-Security-Policy', `frame-ancestors ${frameAncestors.join(' ')}`);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
});
