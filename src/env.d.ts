interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_ANON_KEY?: string;
  readonly PUBLIC_TENANT_SLUG?: string;
  readonly PUBLIC_FUNCTIONS_URL?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly USE_SAMPLE_DATA?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
