# Tiernan Alexander — website

Portfolio and class booking site for ceramic artist Tiernan Alexander. Astro, static output,
hosted on Cloudflare Pages; the same code also runs as a live preview server on Railway
(below).

- **Pieces and site text:** edited by Tiernan in [Pages CMS](https://app.pagescms.org) (`.pages.yml`).
  Each save is a commit, and Cloudflare rebuilds the site from it.
- **Classes, seats, checkout and waitlist:** Maker Business Suite, workspace `tiernan-alexander`.

Docs:
- [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md): what the site expects from the suite, and the content files
- [docs/DECISIONS.md](docs/DECISIONS.md): what changed from the original [build plan](docs/BUILD_PLAN.md)
- Approved design: [design-reference/index.html](design-reference/index.html)

## Run it

Needs Node 22.23+ (see `.nvmrc`).

```bash
npm install
cp .env.example .env        # set PUBLIC_BOOKING_URL to the suite address
npm run dev                 # http://localhost:4321
```

No booking app to hand? `USE_SAMPLE_CLASSES=true npm run dev` uses sample classes.

```bash
npm run build               # astro check + build into dist/
npm run preview
```

## Cloudflare Pages

Project `tiernan-alexander` (tiernan-alexander.pages.dev), on Tim's Cloudflare account, serving
tiernanalexander.com. www.tiernanalexander.com redirects there (a 301 Redirect Rule on the zone).

| Setting | Value |
|---|---|
| Framework preset | Astro |
| Build command | `npm run build` |
| Output directory | `dist` |
| Production branch | `main` |
| Production env vars | `NODE_VERSION=22`, `PUBLIC_SITE_URL=https://tiernanalexander.com`, `PUBLIC_BOOKING_URL` (the suite's origin), `PUBLIC_BOOKING_WORKSPACE=tiernan-alexander`, optionally `PUBLIC_NEWSLETTER=suite` (sign-ups to her list in the suite, once her sending domain is verified: DATA_CONTRACT.md "Newsletter"), or `PUBLIC_NEWSLETTER_ACTION` and `PUBLIC_NEWSLETTER_FIELD` for a hosted provider |
| Preview env vars | `NODE_VERSION=22`, `USE_SAMPLE_CLASSES=true` (sample classes, noindex, booking off) |

The domain is registered at Squarespace with Cloudflare's nameservers. Mail to
me@tiernanalexander.com is forwarded by Cloudflare Email Routing.

Then create a deploy hook (Settings → Builds → Deploy hooks) and add its URL as the GitHub repo
secret `CF_PAGES_DEPLOY_HOOK`, for the 6-hourly rebuild that picks up new class dates.

Production builds fail on purpose, leaving the live site untouched, when:
- `PUBLIC_SITE_URL` is missing
- `USE_SAMPLE_CLASSES` is set
- the suite can't be read
- a CMS save left invalid content

## Moving content to the suite's Website tool

The site can read pieces, text and class extras from Maker Business Suite instead of
`src/content` (docs/DATA_CONTRACT.md §3, docs/SITE_CONTENT_BRIEF.md). The code is ready; the
switch is settings only, once the suite's Website tool is released:

1. In the suite, Tiernan opens **Website** → **Import from my site** (it reads
   `/content-export.json` from the live site), checks it, and publishes once.
2. Cloudflare Pages → Settings → Builds → Deploy hooks: add one on branch **`preview`**
   (the workflow `preview-branch.yml` keeps that branch equal to `main`).
3. Preview environment variables: remove `USE_SAMPLE_CLASSES`; set `PUBLIC_BOOKING_URL`,
   `PUBLIC_BOOKING_WORKSPACE=tiernan-alexander`, `CONTENT_SOURCE=suite`, and
   `SITE_PREVIEW_TOKEN` (**Encrypt**) to the draft token from the Website tool's settings.
4. Production environment variables: add `CONTENT_SOURCE=suite`, then retry the latest
   production deployment.
5. In the Website tool's settings: live address `https://tiernanalexander.com`, preview address
   `https://preview.tiernan-alexander.pages.dev`, the production deploy hook (the existing
   "scheduled rebuild" one works) and the preview hook from step 2.
6. Remove Tiernan from Pages CMS. `src/content` and `src/assets/uploads` stay only as the
   `files` fallback.

### Header menu

With the suite's content, Tiernan can arrange the header herself in the Website tool: up to
8 items, each with up to 10 submenu items (docs/DATA_CONTRACT.md §4.6). When the content has
a `menu`, it replaces the automatic header (`src/components/MenuBar.astro`,
`src/scripts/menu.ts`); without one the header is exactly as before. Submenus open on hover,
keyboard focus or a click on the small toggle, and without JavaScript on hover/focus; on phones
the menu folds into one "Menu" disclosure. A menu that breaks the §4.6 rules fails the build,
naming the item.

### Classes page and Work portfolio

Also with the suite's content (docs/DATA_CONTRACT.md §4.7), classes and work can each have a
page of their own, with a short version on the home page linking to it:

- A page with the address `classes` is served at `/classes`, beside the class pages
  (`/classes/<slug>`); Button and menu links to `/classes`, the hero's and the class pages'
  "All classes" go to it. Without one they go to the classes section, as before.
- A classes section can show `cards` (one per class type: its photos, words, price, and every
  coming date with live seats and a Book link; `src/components/ClassCard.astro`) instead of
  rows, a `limit` and a button under the list. Class extras can have up to 12 more photos;
  they show on the cards and in a row on the class page.
- Pieces can be in categories. A work section can show one category, a `limit` and a button.
  One work section (not on home, not on the classes page) can show the categories as links;
  the site then builds `/<page>/<category>` for each category with visible pieces
  (`src/pages/[slug]/[category].astro`), with its own title and the category's words.
- Rules it can't show (two classes sections on a page, category links on home or twice, an
  unknown category, a limit out of range, …) fail the build with a message naming them.

Every build writes `/site-version.json` (which content it shows) and `/content-export.json`.
Preview builds (any non-main branch with the Preview environment) show the draft, a "Preview:
not published yet" bar, noindex and no booking.

## Live preview server (Railway)

The suite's Website tool shows Tiernan's real site beside the editor, updating on every saved
change, without a build (docs/DATA_CONTRACT.md §4.5). That is this repo built with
`LIVE_PREVIEW=true`: a Node server (`@astrojs/node`, standalone) that renders every page on
request from the Website tool's **draft**. Publishing is unchanged (a static build on
Cloudflare Pages); Cloudflare builds never set `LIVE_PREVIEW`, and a production build with it
fails.

```bash
npm run build:preview       # LIVE_PREVIEW=true astro check + build into dist/server, dist/client
npm run start:preview       # node dist/server/entry.mjs on $HOST (default 0.0.0.0) and $PORT
```

What it does differently from the static site:
- Content and classes are read from the suite on every request (nothing is cached), so a
  saved change shows on the next reload. `/site-version.json` reports the draft it just read
  (`"content_version": "draft-<revision>"`).
- Every response has `X-Robots-Tag: noindex`, `Cache-Control: no-store` and
  `Content-Security-Policy: frame-ancestors <FRAME_ANCESTORS>`; robots.txt disallows all; the
  "Preview: not published yet" bar shows and booking forms are off.
- Photos come straight from their suite URLs (no resizing).
- Sections carry `data-section-id`, and a small script talks to the editor around the frame:
  `site-preview:reload` reloads in place (keeping the scroll position), a click in a section
  posts `site-preview:select` to the editor, `site-preview:show` scrolls to a section. Only
  `FRAME_ANCESTORS` origins are listened to or posted to.

### Setting it up on Railway

1. New service from this GitHub repo (branch `main`). `railway.json` sets the build
   (`npm run build:preview`), the start command (`npm run start:preview`) and a health check on
   `/robots.txt`. Node comes from `.nvmrc`.
2. Variables (Service → Variables). They are needed at build time too, except the token:
   | Variable | Value |
   |---|---|
   | `CONTENT_SOURCE` | `suite` |
   | `PUBLIC_BOOKING_URL` | the suite's origin, e.g. `https://app.example.com` |
   | `PUBLIC_BOOKING_WORKSPACE` | `tiernan-alexander` |
   | `SITE_PREVIEW_TOKEN` | the draft token from the Website tool's settings (read when the server runs; never built in) |
   | `FRAME_ANCESTORS` | the suite's origin (space-separate several); without it only the server itself may frame the pages |
   | `PUBLIC_SITE_URL` | optional: `https://tiernanalexander.com`, for canonical links |
   | `PUBLIC_NEWSLETTER`, `PUBLIC_NEWSLETTER_ACTION`, `PUBLIC_NEWSLETTER_FIELD` | optional, as on Cloudflare |

   `LIVE_PREVIEW` is set by the npm scripts; `PORT` is set by Railway, and `HOST` defaults to
   `0.0.0.0`.
3. Settings → Networking → Generate Domain (or add a custom one, e.g. `preview.tiernanalexander.com`).
4. In the Website tool's settings, set the **preview address** to that domain.

Without `CONTENT_SOURCE=suite` the build fails; without `SITE_PREVIEW_TOKEN` every request
(the health check included) answers 500, with the reason in the deploy logs. Changing a `PUBLIC_*`
variable needs a redeploy (they are built in); the token and `FRAME_ANCESTORS` need a restart.

## Giving Tiernan the editor

1. Sign in at app.pagescms.org with the GitHub account that owns this repo, and open the repo.
2. Settings → Collaborators → invite Tiernan by email. She doesn't need a GitHub account.
3. She edits **Pieces**, **Site text** and **Class extras**. Dates, prices and seats are set in
   Maker Business Suite.

Phone photos: upload JPEG or PNG. On iPhone, Settings → Camera → Formats → Most Compatible,
or share the photo as JPEG.
