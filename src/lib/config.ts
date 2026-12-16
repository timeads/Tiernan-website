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

/** Live seats, checkout and waitlist need the suite; with sample classes they stay off. */
export const liveEnabled = !useSampleClasses && Boolean(bookingUrl);

export const endpoints = {
  classes: `${bookingUrl}/api/book/classes?workspace=${encodeURIComponent(bookingWorkspace)}`,
  reserve: `${bookingUrl}/api/book/reserve`,
  waitlist: `${bookingUrl}/api/book/waitlist`,
};
