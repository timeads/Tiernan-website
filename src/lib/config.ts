/**
 * Build-time configuration. Read once, validated loudly: a misconfigured
 * production build must fail rather than publish a broken or empty site.
 */
const env = import.meta.env;

export const TIMEZONE = 'America/New_York';
export const LOW_SEATS = 3;
export const MAX_SEATS_PER_BOOKING = 4;

/** Maker Business Suite: classes, seats, checkout and waitlist. */
export const bookingUrl = env.PUBLIC_BOOKING_URL?.replace(/\/+$/, '') || '';
export const bookingWorkspace = env.PUBLIC_BOOKING_WORKSPACE || 'tiernan-alexander';
export const newsletterAction = env.PUBLIC_NEWSLETTER_ACTION || '';

const sampleFlag = (env.USE_SAMPLE_CLASSES ?? process.env.USE_SAMPLE_CLASSES) === 'true';

/** Cloudflare Pages sets CF_PAGES_BRANCH on every build. Production deploys from main. */
export const isProductionBuild = process.env.CF_PAGES_BRANCH === 'main';

if (isProductionBuild && sampleFlag) {
  throw new Error('USE_SAMPLE_CLASSES is set on a production build. Remove it from the Cloudflare Pages production env vars.');
}
if (isProductionBuild && !env.PUBLIC_SITE_URL) {
  throw new Error('PUBLIC_SITE_URL is not set. Canonical URLs and the sitemap would point at the wrong domain.');
}
if (!sampleFlag && !bookingUrl) {
  throw new Error(
    'PUBLIC_BOOKING_URL is required (the Maker Business Suite address). ' +
      'To work without the booking app, set USE_SAMPLE_CLASSES=true (see .env.example).',
  );
}
if (bookingUrl && !/^https?:\/\/[^/]+$/.test(bookingUrl)) {
  throw new Error(`PUBLIC_BOOKING_URL must be an origin like https://app.example.com, got "${bookingUrl}".`);
}

export const useSampleClasses = sampleFlag;

/**
 * Where pieces, site text and class extras come from (DATA_CONTRACT.md):
 * `files`, the CMS files in this repo (§1), or `suite`, the suite's Website tool (§3).
 */
const source = (env.CONTENT_SOURCE ?? process.env.CONTENT_SOURCE ?? 'files').trim() || 'files';
if (source !== 'files' && source !== 'suite') {
  throw new Error(`CONTENT_SOURCE must be "files" or "suite", got "${source}".`);
}
export const contentSource: 'files' | 'suite' = source;
if (contentSource === 'suite' && !bookingUrl) {
  throw new Error('CONTENT_SOURCE=suite needs PUBLIC_BOOKING_URL (the Maker Business Suite address).');
}

/**
 * Draft-read token for preview builds (§3.2). Set only in Cloudflare's Preview environment,
 * never PUBLIC_, so it is never sent to the browser; refused on a production build.
 */
const previewToken = (process.env.SITE_PREVIEW_TOKEN ?? env.SITE_PREVIEW_TOKEN ?? '').trim();
if (isProductionBuild && previewToken) {
  throw new Error('SITE_PREVIEW_TOKEN is set on a production build. It belongs in the Preview environment only.');
}

/** A preview build of unpublished content from the suite. */
export const draftContent = contentSource === 'suite' && previewToken !== '';

/** Sample classes or draft content: noindex, booking forms off, a notice bar on every page. */
export const previewMode = useSampleClasses || draftContent;

/** Live seats, checkout and waitlist need the suite; on a preview they stay off. */
export const liveEnabled = !previewMode && Boolean(bookingUrl);

/**
 * The suite's content address, with the draft token on preview builds. Build time only.
 * The published answer may be cached for a minute (§3.1); `t` keeps a build started right
 * after Publish from getting the version before it.
 */
export function contentEndpoint(): string {
  const url = `${bookingUrl}/api/site/content?workspace=${encodeURIComponent(bookingWorkspace)}`;
  return draftContent ? `${url}&draft=${encodeURIComponent(previewToken)}` : `${url}&t=${Date.now()}`;
}

export const endpoints = {
  classes: `${bookingUrl}/api/book/classes?workspace=${encodeURIComponent(bookingWorkspace)}`,
  reserve: `${bookingUrl}/api/book/reserve`,
  waitlist: `${bookingUrl}/api/book/waitlist`,
};
