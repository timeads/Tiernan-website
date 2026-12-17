# Data contract

The site has two sources:

1. **Content in this repo**, edited in Pages CMS: pieces, site text and optional class extras.
2. **Maker Business Suite** (`timeads/Maker-business-suite`), workspace `tiernan-alexander`: class
   dates, prices, seats, checkout and waitlist.

There are no keys in the site. It reads public JSON endpoints and posts plain HTML forms. The one
exception is planned in §3.2: preview builds hold a draft-read token in Cloudflare's Preview
environment, never in the repo.

---

## 1. Content files (`.pages.yml` ⇄ `src/lib/content.ts`)

Photos go to `src/assets/uploads/` and are written into JSON as `/src/assets/uploads/<file>`.
Allowed: jpg, jpeg, png, webp. Astro makes AVIF/WebP/JPEG at build time.

| File | Shape |
|---|---|
| `src/content/site.json` | `display_name` (required), `tagline`, `intro`, `bio` (blank line = new paragraph), `about_photo`, `instagram_url`, `contact_email`, `cancellation_policy`, `seo_title`, `seo_description` |
| `src/content/portfolio.json` | `{ "pieces": [ { title*, image*, year, size, size_label: tall\|across\|wide, materials, alt, hero, visible } ] }`. Order in the file is the order on the site. First piece with `hero: true` is the big photo (fallback: first piece) and is left out of the grid |
| `src/content/classes.json` | `{ "classes": [ { service*, image, summary, whats_included, what_to_bring } ] }`. `service` is the class's slug in the suite. Rows that match no suite class are ignored |

A save that breaks these rules fails the build, and Cloudflare keeps the last good deploy.

---

## 2. Maker Business Suite

`PUBLIC_BOOKING_URL` is the suite's origin. `PUBLIC_BOOKING_WORKSPACE` is `tiernan-alexander`.

### What Tiernan's workspace needs

- **Bookings module** open on her plan.
- **Stripe payouts** connected and ready, through Stripe Connect Standard on her own Stripe
  account. Without it the suite answers `payments_off`.
- **Workshop services** with a price, **not linked to a Shopify product**. A service with
  `shop_product_id` is treated as sold in a shop, and `reserve` refuses it.
- **Booking form questions** all optional, or none. The site sends no custom answers, so a
  required question makes every booking fail with `details`.

### 2.1 `GET /api/book/classes?workspace=tiernan-alexander`: **new, to add in the suite**

The site reads this at build time (class list and pages) and in the browser (live seats).
The existing `/api/book/upcoming` doesn't fit: it lists only Shopify-linked workshops, drops
sold-out dates, and has no price, service slug or description.

```json
{
  "found": true,
  "classes": [
    {
      "session_id": "uuid",
      "service_slug": "intro-to-clay",
      "service_name": "Intro to clay: hand-build a planter",
      "description": "plain text",
      "location": "Studio address",
      "starts_at": "2027-01-16T15:00:00Z",
      "ends_at": "2027-01-16T21:00:00Z",
      "price_cents": 16500,
      "currency": "usd",
      "capacity": 10,
      "seats_left": 3,
      "bookings_closed": false,
      "eventbrite_url": "https://www.eventbrite.com/e/123"
    }
  ]
}
```

- **Which sessions:** active `workshop` services of the workspace that are not shop-linked.
  Sessions that are not cancelled, not private, start in the future and start within 400 days.
  **Include sold-out and closed sessions** (the site shows "Sold out" and the waitlist).
- **`seats_left`:** the same figure `hold_booking` checks against, using `private.seats_left`,
  so shared seat groups and active holds count.
- **`capacity`:** the session's capacity. With a shared seat group, the smaller of the session's
  own limit and the group's (a group shared across classes can be larger than one class holds).
- **`bookings_closed`:** the session's own "closed" switch in the suite. There is no time cutoff.
- **`eventbrite_url`:** `https://www.eventbrite.com/e/{event_id}` from `eventbrite_listings`
  when the session is listed there; otherwise null.
- **Missing workspace or bookings module off:** answer `{ "found": false }` with 200. The site
  fails its build on this, by design.
- **Headers:** `Access-Control-Allow-Origin: *` and
  `Cache-Control: public, max-age=30, s-maxage=30` (CORS as `/api/book/upcoming` already does).
  Nothing here is private.

The site works out the status itself: past, then closed (`bookings_closed`), then sold out
(`seats_left` ≤ 0), then low (1–3 left), then open.

### 2.2 `POST /api/book/reserve`: exists; add `return_to`

The class page posts a normal form (`application/x-www-form-urlencoded`), so it works without JS:

| field | value |
|---|---|
| workspace | `tiernan` |
| service | service slug |
| session | session uuid |
| seats | 1–4 (the suite allows up to 10; the site caps at 4 and at seats left) |
| name, email | required |
| website | honeypot, always empty |
| return_to | the class page URL, e.g. `https://<her domain>/classes/intro-to-clay-2027-01-16` |

Today the suite answers 303 to Stripe Checkout, or back to its own `/book/...` page on errors.
On success Stripe returns to the suite's `/booking/paid`, which confirms the payment and opens
the customer's manage-booking page. **Keep that as it is.**

**Change requested:** accept `return_to` when its origin is on an allowlist for the workspace
(for example a "Website address" setting under Bookings). If it's allowed:

- Use `{return_to}?notice=cancelled` as Stripe's `cancel_url`.
- Redirect errors to `{return_to}?error=<reason>`, where the reason is one of `details`,
  `phone`, `gone`, `full`, `taken`, `payments_off` or `failed`.
- Optional: show a "Back to {site}" link on the manage-booking page.

Ignore `return_to` when its origin isn't allowed. Without it, behavior stays exactly as today.
A class that was removed or switched off in the suite also comes back as `?error=gone`.

**As built** (suite branch `claude/website-classes-feed`): the allowlist is the setting
Settings → Bookings → "Your website", up to five https addresses. List both the `www` and bare
address if the site answers on both.
The site already reads these `error` and `notice` values and shows a message for each.

### 2.3 `POST /api/book/waitlist`: exists; add `return_to`

Fields: `workspace`, `service`, `session`, `name`, `email`, `website`, `return_to`.
**Change requested:** the same allowlist. Redirect to `{return_to}?notice=waitlisted` on
success and `{return_to}?error=details|gone|failed` on failure.

### 2.4 Rebuilds

A new date, a changed price or a renamed class appears on the site after its next build. Seat
counts and sold-out status are live and don't need a build.

- `.github/workflows/scheduled-rebuild.yml` calls the Cloudflare deploy hook every 6 hours.
  Set it up with the repo secret `CF_PAGES_DEPLOY_HOOK`.
- **Optional suite addition:** call the workspace's deploy hook, debounced about 60s, when a
  session or service is added, moved, cancelled or edited. Then the site updates within a
  couple of minutes.

---

## 3. Site content from the suite: **site side built; suite side in progress** (replaces §1 when switched)

Brief: `docs/SITE_CONTENT_BRIEF.md`. The site picks its source with `CONTENT_SOURCE`
(`files`, the default, is §1; `suite` is this section). Switching is settings only: README,
"Moving content to the suite's Website tool". With `suite`, a `found:false` answer or an
unreachable suite fails the build, as for classes.

### 3.1 `GET /api/site/content?workspace=tiernan-alexander`

Public, cacheable (`s-maxage=60`). The **published** version only. The site adds `&t=<build
time>` so a build started right after Publish skips the cache; the suite ignores unknown
parameters.

```jsonc
{
  "found": true,
  "version": 7,                       // increases by one on every publish
  "published_at": "2027-01-10T15:02:11Z",
  "draft": false,
  "site": {
    "display_name": "Tiernan Alexander",   // required, non-empty
    "tagline": "…", "intro": "…",
    "bio": "…",                        // plain text; blank line = new paragraph
    "about_photo": Photo | null,
    "instagram_url": "https://…" | null,
    "contact_email": "…" | null,
    "cancellation_policy": "…" | null,
    "seo_title": "…" | null, "seo_description": "…" | null
  },
  "pieces": [                          // visible pieces only, in site order
    { "id": "uuid", "title": "…", "photo": Photo, "alt": "…" | null,
      "year": 2026 | null, "size": 14 | null, "size_label": "tall" | "across" | "wide",
      "materials": "…" | null, "hero": false }
  ],
  "class_extras": [
    { "service": "<suite service slug>", "photo": Photo | null,
      "summary": "…" | null, "whats_included": "…" | null, "what_to_bring": "…" | null }
  ]
}
// Photo = { "url": "https://…", "width": 2400, "height": 3200 }
//   public, permanent, never changed in place (a new upload is a new URL); JPEG/PNG/WebP;
//   long edge at most 2400px. The site makes its own AVIF/WebP sizes at build.
```

`{ "found": false }` when the workspace doesn't exist, its website tool is off, or it has
never published. Text fields are plain text (the site never renders them as HTML); empty
strings are sent as `null`. Order of `pieces` is the order on the site.

### 3.2 Drafts: `GET /api/site/content?workspace=…&draft=<token>`

Same shape with `"draft": true`, `"draft_revision": <int>` (goes up on every saved draft
change) and the workspace's **unpublished** content (falls back to the published version where
nothing has changed; `version` is the last published one, or 0). `Cache-Control: no-store`. A wrong or missing
token is treated as no token (published content). The token is per workspace, random, shown and
rotatable in the suite's Website settings. On Cloudflare it is the **Preview** environment's
`SITE_PREVIEW_TOKEN` (encrypted variable; never in this repo, never `PUBLIC_`).

### 3.3 Preview and Publish buttons in the suite

The workspace saves two **build hooks** (deploy-hook URLs; secret, server-side only):
- **Publish hook**: production branch (`main`). Publish = snapshot the draft as version n+1,
  then POST the hook.
- **Preview hook**: the site's `preview` branch, built with the Preview environment (draft
  content, real classes, noindex, booking forms off, a "Preview, not published" bar).

Every build writes `/site-version.json`: `{ "content_version": 7, "draft": false,
"built_at": "…" }` (draft builds: `"content_version": "draft-<draft_revision>"`). The suite polls it on the
**live address** / **preview address** to show "Live" / "Preview ready": a preview is ready
once its draft revision is at least the one saved when Preview was clicked.

### 3.4 Moving content over

Every build also writes `/content-export.json`: today's content in the §3.1 shape, with each
photo as its full-size URL on the live site. The suite's Website tool offers "Import from my
site" once, which copies text and photos from it into the draft.

---

## Newsletter

Not part of the suite. The form posts to `PUBLIC_NEWSLETTER_ACTION`, a hosted provider's
form URL (Buttondown, Kit, Mailchimp and similar). The email field is named by
`PUBLIC_NEWSLETTER_FIELD`. Without a provider, the section shows an email link to
`contact_email`.
