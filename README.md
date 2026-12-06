# Tiernan Alexander — website

Portfolio and class booking site for ceramic artist Tiernan Alexander. Astro, static output,
hosted on Cloudflare Pages. Content comes from the TuftBooking admin (tenant `tiernan`); saving
in the admin triggers a rebuild through a Cloudflare deploy hook.

- Build plan: [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md) (this repo is Part 2, §9–§11)
- What the site expects from TuftBooking: [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md)
- Approved design: [design-reference/index.html](design-reference/index.html)

## Run it

Needs Node 22.23+ (see `.nvmrc`).

```bash
npm install
cp .env.example .env        # fill in the Supabase URL and anon key
npm run dev                 # http://localhost:4321
```

No backend yet? `USE_SAMPLE_DATA=true npm run dev` uses the mockup's pieces and classes.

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
| Env vars | `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_TENANT_SLUG=tiernan`, `PUBLIC_FUNCTIONS_URL`, `PUBLIC_SITE_URL`, `NODE_VERSION=22` |

Production builds (branch `main`) fail on purpose if `PUBLIC_SITE_URL` is missing, if
`USE_SAMPLE_DATA` is set, or if site settings, portfolio or classes can't be read. A failed
build leaves the live site untouched.

Preview branches may set `USE_SAMPLE_DATA=true`. Those builds are `noindex`, and booking and
sign-up are switched off.
