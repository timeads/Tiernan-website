# Brief: Maker Business Suite changes for Tiernan's website

Paste this into a Claude Code session on `timeads/Maker-business-suite`. That repo's default
branch is `phase-1-foundation`. Work on a new branch and open a PR. Don't merge it.

---

## Context

Tiernan Alexander is a ceramic artist. She will have her own workspace in the suite, slug
`tiernan`, with her own login, her own Stripe account through Connect Standard, and bookings
kept apart from Tuft's by the existing RLS. Her public website is a separate static Astro site
(`timeads/Tiernan-website`) on Cloudflare Pages. The site:

- reads her classes from the suite **at build time** and live seat counts **in the browser**
- posts **plain HTML forms** to the suite's existing `/api/book/reserve` and
  `/api/book/waitlist`, so booking works with JavaScript off
- holds no keys of any kind

The full contract is `docs/DATA_CONTRACT.md` §2 in the website repo. The site side is already
built and tested against a stub of the endpoints below. This session builds the suite side.

## Rules

- Follow the suite repo's own CLAUDE.md and conventions.
- **No production database changes without Tim's go-ahead.** Write migrations, test them on a
  Supabase branch or locally, and leave applying them to Tim.
- Never paste secret keys into chat and never commit them.
- Nothing in the existing flows may change for workspaces that don't use these features (Tuft's
  shop widget, `/book/...` pages, Stripe success flow).

---

## Task 1: `GET /api/book/classes?workspace=<slug>` (new)

Add `src/app/api/book/classes/route.ts`. Model it on `src/app/api/book/upcoming/route.ts`:
same CORS and OPTIONS handling, same 503 `{ "error": "unavailable" }` when bookings aren't
configured or the query throws. `/api/book/upcoming` itself doesn't fit and must stay as it is:
it is gated by the "upcoming" shop setting, goes through `shop_upcoming_classes`, lists only
Shopify-linked workshops, drops sold-out dates, and has no price, service slug or description.

**Answer (200):**

```json
{
  "found": true,
  "classes": [
    {
      "session_id": "uuid",
      "service_slug": "intro-to-clay",
      "service_name": "Intro to clay: hand-build a planter",
      "description": "plain text or null",
      "location": "Studio address or null",
      "starts_at": "2027-01-16T15:00:00Z",
      "ends_at": "2027-01-16T21:00:00Z",
      "price_cents": 16500,
      "currency": "usd",
      "capacity": 10,
      "seats_left": 3,
      "bookings_closed": false,
      "eventbrite_url": "https://www.eventbrite.com/e/123 or null"
    }
  ]
}
```

Field types must match exactly. The site validates with zod and **fails its build** on anything
else:

- `price_cents` and `capacity` are non-negative integers.
- `seats_left` is an integer.
- `eventbrite_url` is a valid URL or null.
- `description`, `location`, `ends_at`, `currency` and `bookings_closed` may be null.

**Which sessions to include:**
- Services of the workspace that are **active**, kind `workshop`, and **not** shop-linked
  (`shop_product_id` is null). `reserve()` already refuses shop-linked services with `gone`.
- Their sessions that are not cancelled, not private, start in the future and start within 400
  days. Sort by `starts_at`.
- **Include sold-out and closed sessions.** The site shows "Sold out" with a waitlist form,
  and "Booking closed".

**Field sources:**
- `seats_left` must be the **same figure `hold_booking` checks**: `private.seats_left`, so shared
  seat groups and active holds count. The existing `session_availability` RPC (see
  `getSessionAvailability` in `src/lib/bookings/server.ts`) may already give this per service.
  Prefer one query or RPC for the whole workspace over a call per service.
- `capacity` comes from the session, or from its seat group when it has one.
- `bookings_closed` is true when the booking cutoff has passed or bookings are otherwise shut
  for that session, using whatever rule the `/book/...` page already applies.
- `eventbrite_url` is `https://www.eventbrite.com/e/{event_id}` from `eventbrite_listings` when
  the session is listed there, otherwise null.
- `price_cents` and `currency` come from the service. `location` comes from the session or the
  service, as the `/book/...` page shows it.

**When there's nothing to show:**
- Unknown workspace, or the plan has no bookings module: return `{ "found": false }` with
  status 200. The site's build fails on this by design.
- A real workspace with no upcoming classes returns `{ "found": true, "classes": [] }`.

**Headers:**
- `Access-Control-Allow-Origin: *`.
- `Cache-Control: public, max-age=30, s-maxage=30`. The browser polls this for live seats, so
  keep it short.
- A short server memo like `upcomingMemo` is fine, at 30 seconds or less.
- Only public facts go in the answer: no customer data, no attendee names.

**Tests:** cover all of these, in the repo's existing test style:
- sold-out sessions included
- shop-linked services excluded
- cancelled and private sessions excluded
- past sessions excluded
- `found:false` for an unknown workspace
- shared seat group counting
- active holds reducing `seats_left`

## Task 2: `return_to` on `POST /api/book/reserve`

Today every error redirects to `${site}/book/${tenant.slug}/${service.slug}?error=...`, and
Stripe's `cancel_url` in `reserve()` is `${site}/book/${tenant.slug}/${service.slug}?notice=cancelled`.

**Add an optional form field `return_to`** (the class page URL on Tiernan's site, e.g.
`https://tiernanalexander.com/classes/intro-to-clay-2027-01-16`):

- Accept it only when its **origin** is on the workspace's allowlist. Add a Bookings setting,
  for example "Your website address", stored the way other bookings configs are. Allow https
  only. Compare origins exactly after `new URL()` parsing, and ignore any `return_to` that fails
  to parse.
- If it's allowed:
  - Errors redirect (303) to `{return_to}?error=<reason>`, where reason is one of `details`,
    `phone`, `gone`, `full`, `taken`, `payments_off` or `failed`. Replace any query string the
    `return_to` already has; don't append to it.
  - Stripe `cancel_url` becomes `{return_to}?notice=cancelled`. This means passing the return
    URL into `reserve()` via `ReserveInput`.
  - **`success_url` stays `/booking/paid?...` unchanged.** That page confirms the payment and
    opens the manage-booking page. Free bookings keep going straight to the manage page.
- If it's missing or not allowed, behave **exactly as today**.
- Optional: on the manage-booking page, show a "Back to {site name}" link to the allowed origin
  when the booking came from it.

The site posts these fields: `workspace`, `service`, `session`, `seats` (1–4), `name`,
`email`, `website` (honeypot, empty) and `return_to`. It sends no custom form answers, so
Tiernan's booking form must have no required questions. A note to that effect in the settings
UI would help.

## Task 3: `return_to` on `POST /api/book/waitlist`

Use the same allowlist check. If it's allowed:
- success redirects to `{return_to}?notice=waitlisted`
- bad input redirects to `{return_to}?error=details`
- a session that's gone redirects to `{return_to}?error=gone`
- the honeypot redirects to `{return_to}?error=failed`

Otherwise, unchanged. Leave the `embed` handling alone.

## Task 4 (optional): rebuild ping

When a session or service of a workspace is added, moved, cancelled or edited, POST to that
workspace's **site deploy hook URL**, debounced to about 60 seconds per workspace. Store the
URL as a per-workspace setting next to the website address. It's a secret-ish URL: keep it out
of any public answer and out of logs. Then new dates show on her site within a couple of minutes,
instead of waiting for the 6-hourly scheduled rebuild. Seat counts are live already and don't
need this.

---

## Done means

- Tasks 1–3 are implemented with tests, and the existing tests, lint and typecheck pass.
- Check these four by hand against a local or preview build:
  - `curl '<origin>/api/book/classes?workspace=<a test workspace>'` returns the shape above.
  - A form POST to `/api/book/reserve` with an allowed `return_to` and bad details 303s to
    `{return_to}?error=details`.
  - The same POST with a disallowed `return_to` 303s to the suite's own `/book/...` page.
  - The waitlist endpoint behaves the same way.
- Migrations (if any) are written but not applied to production.
- The PR description lists:
  - the new setting(s)
  - where Tiernan sets her website address
  - what Tim must apply or deploy
  - anything in the contract that had to change. If it changed, tell the website session so
    `docs/DATA_CONTRACT.md` and the site's zod schema can be updated to match.
