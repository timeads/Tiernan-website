interface ImportMetaEnv {
  /** Maker Business Suite origin, e.g. https://app.example.com */
  readonly PUBLIC_BOOKING_URL?: string;
  /** Tiernan's workspace slug in the suite. */
  readonly PUBLIC_BOOKING_WORKSPACE?: string;
  readonly PUBLIC_SITE_URL?: string;
  /** Form POST URL of the newsletter provider (optional). */
  readonly PUBLIC_NEWSLETTER_ACTION?: string;
  /** Name of the email field the provider expects (default "email"). */
  readonly PUBLIC_NEWSLETTER_FIELD?: string;
  readonly USE_SAMPLE_CLASSES?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
