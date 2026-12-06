# Tiernan Alexander — site

Astro static site for ceramic artist Tiernan Alexander: portfolio + class booking.
Data: TuftBooking's Supabase project, tenant `tiernan`, via public views + edge functions.

## Rules
- Match design-reference/index.html. Specs: docs/BUILD_PLAN.md §10.
- Archivo only, no serif fonts. No zoom/magnifier on photos.
- Anon key only in this repo. All writes go through edge functions (create-checkout, newsletter-subscribe).
- The build must fail if site settings can't load — never deploy an empty site.
- Vanilla JS only for live seats, checkout and forms. Keep pages fast.
- Times display in America/New_York with "ET".

## Data
- The exact view columns and function request/response shapes this site expects are in
  docs/DATA_CONTRACT.md. Change the contract there first, then here and in TuftBooking.
- `src/lib/data.ts` is the only place that talks to Supabase. Any query error throws.
- CMS text is plain text. Render it with `{}` / `paragraphs()`, never `set:html`.
- `USE_SAMPLE_DATA=true` builds from `src/lib/sample-data.ts` (mockup content). It sets
  `noindex`, turns off live seats/checkout, and is refused on main-branch Cloudflare builds.

## Layout of the code
- `src/lib/config.ts` env + build guards · `format.ts` ET dates/prices · `seo.ts` OG image + JSON-LD
- `src/components/` one component per page section · `Photo.astro` wraps `<Picture>` (AVIF/WebP)
- `src/scripts/` client JS: `api.ts` (function calls), `live-rows.ts` (home seats),
  `checkout.ts` (class page), `newsletter.ts`
- `src/styles/global.css` tokens and all section styles

## Commands
- npm run dev → http://localhost:4321
- npm run build && npm run preview
- Local without a backend: `USE_SAMPLE_DATA=true npm run dev`
