# Tiernan Alexander — site

Astro static site for ceramic artist Tiernan Alexander: portfolio + class booking.
- **Content** (pieces, site text, class extras): JSON in `src/content/` + photos in
  `src/assets/uploads/`, edited by Tiernan in Pages CMS (`.pages.yml`). Each save is a commit.
- **Classes, seats, checkout, waitlist**: Maker Business Suite (`timeads/Maker-business-suite`),
  workspace `tiernan-alexander`, through its public `/api/book/*` endpoints.

## Rules
- Match design-reference/index.html. Specs: docs/BUILD_PLAN.md §10 (but see docs/DECISIONS.md
  for what changed from that plan).
- Archivo only, no serif fonts. No zoom/magnifier on photos.
- No keys or secrets in this repo. The site only reads public endpoints and posts plain forms.
- The build must fail if content is invalid or the suite can't be read — never deploy an empty site.
- Vanilla JS only for live seats and form checks. Booking and waitlist forms must keep working without JS.
- Times display in America/New_York with "ET".

## Data
- What the site expects from the suite, and the content file shapes: docs/DATA_CONTRACT.md.
  Brief for the suite-side work: docs/SUITE_BRIEF.md. Planned move of content into the suite
  (Website tool): DATA_CONTRACT.md §3 and docs/SITE_CONTENT_BRIEF.md.
  Change the contract there first, then here and in the suite.
- `src/lib/content.ts` reads and validates the content: the CMS files, or with
  `CONTENT_SOURCE=suite` the suite's Website tool (the draft on preview builds, via
  `SITE_PREVIEW_TOKEN`). `src/lib/classes.ts` reads the classes. They are the only places that
  call the suite at build time, and both throw on bad data.
- Fields in `.pages.yml` and the zod schemas in `content.ts` must stay in step.
- CMS text is plain text. Render it with `{}` / `paragraphs()`, never `set:html`.
- `USE_SAMPLE_CLASSES=true` uses `src/lib/sample-classes.ts`: noindex, booking off, refused on
  main-branch Cloudflare builds.

## Layout of the code
- `src/lib/config.ts` env + build guards · `format.ts` ET dates/prices · `seo.ts` OG image + JSON-LD
- `src/components/` one component per page section · `Photo.astro` wraps `<Picture>` (AVIF/WebP)
- `src/scripts/` client JS: `api.ts` (live seats), `live-rows.ts` (home rows),
  `checkout.ts` (class page forms), `newsletter.ts`
- `src/styles/global.css` tokens and all section styles

## Commands
- npm run dev → http://localhost:4321
- npm run build && npm run preview
- Without the booking app: `USE_SAMPLE_CLASSES=true npm run dev`
