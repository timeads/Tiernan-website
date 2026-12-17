# Tiernan Alexander — website

Portfolio and class booking site for ceramic artist Tiernan Alexander. Astro, static output,
hosted on Cloudflare Pages.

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
| Production env vars | `NODE_VERSION=22`, `PUBLIC_SITE_URL=https://tiernanalexander.com`, `PUBLIC_BOOKING_URL` (the suite's origin), `PUBLIC_BOOKING_WORKSPACE=tiernan-alexander`, optionally `PUBLIC_NEWSLETTER_ACTION` and `PUBLIC_NEWSLETTER_FIELD` |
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

Every build writes `/site-version.json` (which content it shows) and `/content-export.json`.
Preview builds (any non-main branch with the Preview environment) show the draft, a "Preview:
not published yet" bar, noindex and no booking.

## Giving Tiernan the editor

1. Sign in at app.pagescms.org with the GitHub account that owns this repo, and open the repo.
2. Settings → Collaborators → invite Tiernan by email. She doesn't need a GitHub account.
3. She edits **Pieces**, **Site text** and **Class extras**. Dates, prices and seats are set in
   Maker Business Suite.

Phone photos: upload JPEG or PNG. On iPhone, Settings → Camera → Formats → Most Compatible,
or share the photo as JPEG.
