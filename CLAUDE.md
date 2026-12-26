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
  call the suite, and both throw on bad data. Pages call `getContent(Astro.locals)` /
  `getUpcomingClasses(Astro.locals)`: once per static build, once per request on the live
  preview server. Never read content at module level.
- Content schema 2 (DATA_CONTRACT.md §4): pages and sections. `src/lib/pages.ts` holds the
  §4.1 rules (zod), section defaults, the §4.4 home page for schema 1 and the files, and the
  header nav. Schema 1 must keep rendering exactly as before.
- `menu` (§4.6): `menuSchema` in `pages.ts` checks it, `resolveMenu()` works out hrefs and the
  current item, `MenuBar.astro` + `src/scripts/menu.ts` show it. No menu = Header.astro as before.
- `LIVE_PREVIEW=true` (Railway only, README): Node server, draft per request, noindex,
  booking off, photos unresized, `data-section-id` + `src/scripts/live-preview.ts`. Static
  builds must stay unchanged by it.
- Fields in `.pages.yml` and the zod schemas in `content.ts` must stay in step.
- CMS text is plain text. Render it with `{}` / `paragraphs()`, never `set:html`.
- `USE_SAMPLE_CLASSES=true` uses `src/lib/sample-classes.ts`: noindex, booking off, refused on
  main-branch Cloudflare builds.

## Layout of the code
- `src/lib/config.ts` env + build guards · `format.ts` ET dates/prices · `seo.ts` OG image + JSON-LD
- `src/components/sections/` one component per section type · `Sections.astro` lays a page's
  sections out (§4.1 rules) · `PageView.astro` a content page · `Photo.astro` wraps `<Picture>`
  (AVIF/WebP; plain `<img>` on the live preview)
- `src/pages/[slug].astro` pages other than home · `src/pages/[slug]/[category].astro` work
  category pages (§4.7) · `src/middleware.ts` live-preview headers
- `src/components/ClassCard.astro` one class type as a card (classes `layout: "cards"`, §4.7)
- `src/scripts/` client JS: `api.ts` (live seats), `live-rows.ts` (class rows and card dates),
  `checkout.ts` (class page forms), `newsletter.ts`, `live-preview.ts` (editor messages)
- `src/styles/global.css` tokens, all section styles and the three section themes

## Commands
- npm run dev → http://localhost:4321
- npm run build && npm run preview
- Without the booking app: `USE_SAMPLE_CLASSES=true npm run dev`
- Live preview server: `npm run build:preview && npm run start:preview` (needs
  `CONTENT_SOURCE=suite`, `PUBLIC_BOOKING_URL`, `SITE_PREVIEW_TOKEN`)
