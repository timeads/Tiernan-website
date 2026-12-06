/**
 * Build-time configuration. Read once, validated loudly: a misconfigured
 * production build must fail rather than publish a broken or empty site.
 */
const env = import.meta.env;

export const TIMEZONE = 'America/New_York';
export const LOW_SEATS = 3;
export const MAX_SEATS_PER_BOOKING = 4;

export const tenantSlug = env.PUBLIC_TENANT_SLUG || 'tiernan';
export const supabaseUrl = env.PUBLIC_SUPABASE_URL?.replace(/\/$/, '') || '';
export const supabaseAnonKey = env.PUBLIC_SUPABASE_ANON_KEY || '';
export const functionsUrl =
  env.PUBLIC_FUNCTIONS_URL?.replace(/\/$/, '') || (supabaseUrl ? `${supabaseUrl}/functions/v1` : '');

const useSampleFlag = (env.USE_SAMPLE_DATA ?? process.env.USE_SAMPLE_DATA) === 'true';

/** Cloudflare Pages sets CF_PAGES_BRANCH on every build. Production deploys from main. */
const cfBranch = process.env.CF_PAGES_BRANCH;
export const isProductionBuild = cfBranch === 'main';

if (isProductionBuild && useSampleFlag) {
  throw new Error('USE_SAMPLE_DATA is set on a production build. Remove it from the Cloudflare Pages production env vars.');
}
if (isProductionBuild && !env.PUBLIC_SITE_URL) {
  throw new Error('PUBLIC_SITE_URL is not set. Canonical URLs and the sitemap would point at the wrong domain.');
}
if (!useSampleFlag && (!supabaseUrl || !supabaseAnonKey)) {
  throw new Error(
    'PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY are required. ' +
      'For local work without a backend, set USE_SAMPLE_DATA=true (see .env.example).',
  );
}

export const useSampleData = useSampleFlag;

/** Live seats and checkout need the edge functions; with sample data they stay off. */
export const liveEnabled = !useSampleData && Boolean(functionsUrl);

export function storageUrl(bucket: string, path: string): string {
  const clean = path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${clean}`;
}
