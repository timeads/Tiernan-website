/** Set by astro.config.mjs: true when built as the live preview server (LIVE_PREVIEW=true). */
declare const __LIVE_PREVIEW__: boolean;

declare namespace App {
  interface Locals {
    /** Live preview: this request's content and classes, read once per request. */
    content?: Promise<import('./lib/content').Content>;
    classes?: Promise<import('./lib/types').UpcomingClass[]>;
  }
}

interface ImportMetaEnv {
  /** Maker Business Suite origin, e.g. https://app.example.com */
  readonly PUBLIC_BOOKING_URL?: string;
  /** Tiernan's workspace slug in the suite. */
  readonly PUBLIC_BOOKING_WORKSPACE?: string;
  readonly PUBLIC_SITE_URL?: string;
  /** `suite`: sign-ups go to her list in the suite (DATA_CONTRACT.md "Newsletter"). */
  readonly PUBLIC_NEWSLETTER?: string;
  /** Form POST URL of the newsletter provider (optional). */
  readonly PUBLIC_NEWSLETTER_ACTION?: string;
  /** Name of the email field the provider expects (default "email"). */
  readonly PUBLIC_NEWSLETTER_FIELD?: string;
  readonly USE_SAMPLE_CLASSES?: string;
  /** `files` (default) or `suite`. */
  readonly CONTENT_SOURCE?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
