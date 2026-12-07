# Tiernan Alexander — website

Portfolio and class booking site for ceramic artist Tiernan Alexander. Astro, static output,
hosted on Cloudflare Pages.

- **Pieces and site text:** edited by Tiernan in [Pages CMS](https://app.pagescms.org) (`.pages.yml`).
  Each save is a commit, and Cloudflare rebuilds the site from it.
- **Classes, seats, checkout and waitlist:** Maker Business Suite, workspace `tiernan`.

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

| Setting | Value |
|---|---|
| Framework preset | Astro |
| Build command | `npm run build` |
| Output directory | `dist` |
| Production branch | `main` |
| Env vars | `PUBLIC_BOOKING_URL`, `PUBLIC_BOOKING_WORKSPACE=tiernan`, `PUBLIC_SITE_URL`, `NODE_VERSION=22`, optionally `PUBLIC_NEWSLETTER_ACTION` and `PUBLIC_NEWSLETTER_FIELD` |

Then create a deploy hook (Settings → Builds → Deploy hooks) and add its URL as the GitHub repo
secret `CF_PAGES_DEPLOY_HOOK`, for the 6-hourly rebuild that picks up new class dates.

Production builds fail on purpose, leaving the live site untouched, when:
- `PUBLIC_SITE_URL` is missing
- `USE_SAMPLE_CLASSES` is set
- the suite can't be read
- a CMS save left invalid content

## Giving Tiernan the editor

1. Sign in at app.pagescms.org with the GitHub account that owns this repo, and open the repo.
2. Settings → Collaborators → invite Tiernan by email. She doesn't need a GitHub account.
3. She edits **Pieces**, **Site text** and **Class extras**. Dates, prices and seats are set in
   Maker Business Suite.

Phone photos: upload JPEG or PNG. On iPhone, Settings → Camera → Formats → Most Compatible,
or share the photo as JPEG.
