# Tiernan Alexander website: build plan for Claude Code

Tiernan Alexander is a ceramic artist who teaches classes. This plan builds three things for her:

1. **A public website**: her portfolio plus an upcoming-classes section where people book and pay for a seat (Stripe).
2. **A CMS**: a simple dashboard where she adds photos, edits her bio and manages the site without touching code.
3. **A booking back office**: a class calendar, rosters, emailing attendees, automatic confirmations and reminders, and listing classes on Eventbrite.

Most of item 3 already exists in **TuftBooking** (`timeads/TuftBooking`), the booking app built for Tuft the World. Rather than build it again, this plan **makes TuftBooking multi-tenant** and adds Tiernan as a second tenant, with Stripe as her payment provider instead of Shopify. The CMS becomes new Portfolio and Site screens in the same admin dashboard.

**Two repos, two kinds of Claude Code session:**

| Repo | What changes |
|---|---|
| `timeads/TuftBooking` (existing) | Multi-tenancy, Stripe checkout, portfolio CMS, per-tenant Eventbrite and email, site rebuild trigger |
| Tiernan site repo (new, already on GitHub) | Astro website: design, pages, live seats, booking buttons |

The approved visual design is in `design-reference/` (sent with this plan). Copy it into the site repo. It's a static mockup, so its data and scripts are placeholders, but the layout, spacing, colors and type are final.

---

## 0. Decisions

| Topic | Decision |
|---|---|
| Website | Astro, static output plus small vanilla-JS pieces (live seats, checkout button, forms) |
| Backend | TuftBooking's existing Supabase project. Tiernan is tenant `tiernan`; TTW becomes tenant `ttw` |
| CMS | New Portfolio + Site screens in the TuftBooking admin dashboard |
| Payments | Stripe Checkout on **Tiernan's own Stripe account**. TTW keeps Shopify. The payment provider is set per tenant |
| Email/SMS | The existing Resend + Twilio senders, made tenant-aware (her own from-address and templates) |
| Eventbrite | The existing Eventbrite integration, made tenant-aware with her own organizer account and token |
| Hosting | **Cloudflare Pages**. TuftBooking's admin already deploys there, so it's one account for everything |
| Domain | Already owned. Pointed at Cloudflare Pages at launch (§12) |

### Why Cloudflare Pages
- The free plan includes unlimited bandwidth and requests, 500 builds a month, and custom domains.
- **Deploy hooks**: saving in the CMS triggers a rebuild of her site automatically.
- Every branch gets a preview URL, so Tiernan can see a change before it goes live.
- The TuftBooking admin is already hosted there, so you're adding a project to an account you already use.
- Alternatives considered:
  - **Netlify:** fine, but its free tier caps bandwidth and build minutes.
  - **Vercel:** its free plan is for non-commercial use only, and this site sells classes.
  - **Railway:** you already use it, but it's paid hosting for what is a static site.

**Expected running cost:** about $0/month for hosting, database (shared project) and email at her volume. On top of that, Stripe takes a fee per sale, Eventbrite takes its fees on Eventbrite sales only, and the domain renews yearly.

---

## 1. Accounts to set up (Tim and Tiernan, before or during the build)

Do these early. Claude Code needs the keys from them in Phases 3–5. **Never paste secret keys into chat or commit them to git.** They go into Supabase Vault through the admin Settings screen built in §4.6, or into `supabase secrets set`.

### 1.1 Stripe (Tiernan's account)
1. Go to stripe.com and create an account under Tiernan's email.
2. Complete the business profile. As a sole proprietor this uses her name and SSN, or an EIN if she has one; ask the accountant which. Add the bank account for payouts. Set the statement descriptor (e.g. `TIERNAN ALEXANDER`), which is what appears on customers' card statements.
3. Branding (Settings → Branding): logo or wordmark, brand color `#20296B`, accent `#E8B53A`. This styles the Checkout page.
4. Turn on the payment methods you want. Cards plus Apple Pay and Google Pay are the defaults and are enough.
5. Developers → API keys: you'll need the **secret key**, test mode first and live later. Add it in the admin Settings screen (§4.6). Don't email it.
6. Webhook: Claude Code creates the endpoint in Phase 3. You'll add it in Developers → Webhooks with the events `checkout.session.completed`, `checkout.session.expired` and `charge.refunded`, then copy the **signing secret** into admin Settings.
7. Decide the refund and cancellation policy. It goes on the class pages and in confirmation emails.

### 1.2 Eventbrite (Tiernan's organizer account)
1. Tiernan's existing Eventbrite organizer account is fine.
2. Account Settings → Developer Links → **API Keys** → create a key. The **private token** is what the integration uses.
3. Find her **organization ID**. Claude Code can look it up with the token (`GET /users/me/organizations/`).
4. Create her studio as a **venue** once on Eventbrite, or let the integration create it, and note its ID.
5. The webhook is created by the integration in Phase 5. Tim just has to approve it in Eventbrite if asked.

### 1.3 Email (Resend)
- Reuse the TTW Resend account and add Tiernan's domain to it (Domains → Add). Resend shows SPF and DKIM DNS records; add those at launch (§12). Send from something like `classes@<her domain>`, with reply-to set to her real inbox.
- The free tier allows 3,000 emails a month and 100 a day. That covers class emails. A newsletter to a big list would need batching or the paid tier.

### 1.4 SMS (optional)
- Reuse the TTW Twilio account with a separate Messaging Service or number for her, or leave SMS off for her tenant at launch.

### 1.5 Cloudflare
- Use the same Cloudflare account that hosts the TuftBooking admin. Add a new Pages project for her site (§12).

### 1.6 Domain
- Note where the domain is registered and whether it has email (MX records) in use. Both affect the DNS move (§12).

---

# PART 1 — TuftBooking repo

> **Read first:** `CLAUDE.md` and `SPEC.md` in TuftBooking. Every hard rule there still applies, especially:
> - All seat changes go through the `book_seats` / `release_seats` / `move_booking` RPCs. **Never write `sessions.seats_booked` directly.**
> - Webhook signatures are verified on the raw body, timing-safe.
> - Never drop a paid booking (oversell → book anyway, tag it).
> - Webhooks are idempotent. Notification sends are guarded by the `notification_log` unique constraint.
> - Schema changes happen only as new migration files.
> - Store UTC, display America/New_York with an "ET" suffix (per tenant timezone after this work).
>
> **Explicitly approved by this plan** (CLAUDE.md lists these as v1 non-goals, so this note overrides that for the Stripe flow): **seat holds at checkout time** (needed because Stripe checkout happens before payment, unlike the Shopify webhook flow) and a **waitlist** (Phase 6, optional).
>
> **TTW must keep working at every commit.** After each phase, run a full TTW booking through Shopify and confirm the confirmation email still sends.

## 2. Phase 0: Recon and safety net (no behavior changes)

1. Read the whole repo and write `docs/ARCHITECTURE.md`:
   - every table and column, RLS policy, RPC and edge function
   - which env secrets each function reads
   - every place that assumes a single business: the `settings` key/value table, `notification_templates.key` being unique, `workshops.shopify_product_id` being NOT NULL, the env-based secrets (`EVENTBRITE_PRIVATE_TOKEN`, `RESEND_FROM`, `SHOPIFY_*`), the hard-coded default location, and brand values in `admin/src/lib/brand.ts`
2. **Migration history:** the deploy workflow notes say the DB was bootstrapped through the SQL editor. Run `supabase migration list` against the remote project, reconcile with `supabase migration repair` if needed, and confirm `supabase db push` is safe **before** adding new migrations. Ask Tim before running anything against production.
3. Create a Supabase **branch**, or use a local stack, for all Phase 1–5 work. Apply migrations there and run `deno test supabase/functions/` plus the admin build.
4. Propose the exact migration list for Phase 1 and get Tim's OK.

## 3. Phase 1: Multi-tenancy

### 3.1 Tenants and members

```sql
create table tenants (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,                 -- 'ttw', 'tiernan'
  name text not null,
  timezone text not null default 'America/New_York',
  payment_provider text not null check (payment_provider in ('shopify','stripe')),
  features text[] not null default '{}',     -- e.g. {'supplies','budget','revenue','portfolio','gcal'}
  email_from text,                           -- 'Tiernan Alexander <classes@herdomain.com>'
  email_reply_to text,
  site_url text,                             -- https://herdomain.com (null for TTW)
  default_location text,
  brand_color text,
  created_at timestamptz not null default now()
);

create table tenant_members (
  tenant_id uuid not null references tenants(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff')),
  primary key (tenant_id, user_id)
);
```

- Seed `ttw` with `payment_provider='shopify'`, features `{supplies,budget,revenue,gcal}` and the current values. Seed `tiernan` with `payment_provider='stripe'` and features `{portfolio}`.
- Tim is a member of both. Create Tiernan's admin user (invite only, per hard rule #10) as a member of `tiernan` only.

### 3.2 Per-tenant secrets

- Store per-tenant secrets in **Supabase Vault**, keyed by name, e.g. `tenant:tiernan:stripe_secret_key`, `tenant:tiernan:stripe_webhook_secret`, `tenant:tiernan:eventbrite_token`, `tenant:tiernan:eventbrite_webhook_secret`, `tenant:tiernan:cf_deploy_hook`.
- Shared helper `supabase/functions/_shared/tenant.ts`:
  - `getTenant(slugOrId)`
  - `getTenantSecret(tenant, name)`: reads Vault through a `security definer` RPC callable only by the service role. **Falls back to the current env var for `ttw`**, so TTW's existing secrets keep working untouched.
- Admin Settings gets a "Connections" panel (§4.6) to paste or replace these. Values are write-only in the UI: it shows "Connected ✓" and never displays the key.

### 3.3 Add `tenant_id` to business tables

**Tenant-scoped:** `workshops`, `sessions`, `bookings`, `capacity_groups`, `notification_templates`, `notification_log`, `settings`, `order_alerts`, `daily_digest_log`, `gcal_sync_state`, plus anything else Phase 0 finds that's per-business.

For each table:
1. Add `tenant_id uuid references tenants(id)`.
2. Backfill to `ttw`.
3. Set it `not null` and add an index.
4. Fix the uniqueness rules:
   - `notification_templates`: unique `(tenant_id, key)` instead of `key`.
   - `settings`: primary key `(tenant_id, key)`.

**TTW-only modules stay as they are:** supplies, vendors, budget, material costs, fixed expenses, other income and revenue. Their nav items and routes are shown only when the active tenant's `features` include them. Don't add `tenant_id` to these unless Phase 0 shows it's trivial; Tiernan will never see them.

**Workshops for a Stripe tenant:**
- Make `shopify_product_id` / `shopify_variant_id` nullable, with a check that requires them when the tenant's provider is `shopify`.
- Add `price_cents int`, `currency text default 'usd'`, `slug text`, `what_to_bring text`, `whats_included text`, `image_path text` and `published boolean default false`.

**Bookings:**
- Allow `source in ('shopify','manual','eventbrite','stripe')`.
- Add `stripe_checkout_session_id text unique`, `stripe_payment_intent_id text` and `amount_paid_cents int`.

### 3.4 RPCs

- `book_seats`: add `p_stripe_checkout_session_id` (dedupe like `p_eventbrite_order_id`) and derive `tenant_id` from the session. Shopify, Eventbrite and manual behavior stays identical. Follow the same drop-and-recreate pattern used in the Eventbrite migration, so PostgREST sees one signature.
- `notifications_due`, `eventbrite_linked_sessions`, `prior_attendance` and similar: return `tenant_id` and filter by it where they're called per tenant.
- Every RPC that takes a session or booking id must check that the caller is a member of that row's tenant, unless the service role calls it.

### 3.5 RLS

- Helper `is_tenant_member(t uuid) returns boolean` (security definer).
- Replace the current "authenticated admin" policies on tenant-scoped tables with `is_tenant_member(tenant_id)`.
- **Public (anon) read**, only through views:
  - `public_classes`: published workshops and their upcoming non-private sessions, with seats left, for tenants that have a `site_url`. No customer data.
  - `public_portfolio`: visible items.
  - `public_site_settings`
- Check that the existing Shopify widget's anon view still works for TTW.

### 3.6 Admin: tenant switcher and per-tenant UI

- After login, load the user's memberships and keep the active tenant in context and in the URL. If the user belongs to more than one tenant, show a switcher in `AppShell`.
- Every query in `admin/src/lib/api.ts` takes the active tenant.
- `brand.ts`: name, color and logo come from the tenant row.
- Nav shows only the modules the tenant has. Tiernan's nav:
  - **Dashboard, Classes, Calendar, Bookings, Customers, Portfolio, Site, Emails** (templates and log), **Eventbrite, Settings**

## 4. Phase 2: Portfolio CMS (new admin screens)

### 4.1 Tables

```sql
create table portfolio_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  slug text not null,
  title text not null,
  year int,
  size_value numeric,                 -- 9
  size_label text not null default 'tall' check (size_label in ('tall','across','wide')),
  materials text,                     -- 'Stoneware, layered glazes'
  notes text,
  image_path text not null,           -- storage path
  image_width int, image_height int,
  alt_text text,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, slug)
);

create table site_settings (
  tenant_id uuid primary key references tenants(id) on delete cascade,
  display_name text not null,         -- 'Tiernan Alexander' (hero splits first/last onto two lines)
  tagline text,                       -- header bar: 'Ceramics · Classes · Philadelphia'
  intro text,                         -- hero paragraph
  hero_item_id uuid references portfolio_items(id) on delete set null,
  bio text,
  about_photo_path text,
  instagram_url text,
  contact_email text,
  cancellation_policy text,
  seo_title text,
  seo_description text,
  updated_at timestamptz not null default now()
);
```

**Storage:**
- A public bucket `portfolio`, with paths `{tenant_slug}/{item_id}/{uuid}.jpg`. Upload, update and delete are restricted to tenant members.
- A second public bucket `classes` for class images, with the same policy.

### 4.2 Portfolio screen
- A grid of thumbnails in the site's order.
- Drag to reorder, which saves `sort_order`.
- Eye icon to hide or show a piece. Star icon to make it the hero image (only one at a time).
- **Add piece** button and an empty state: "No pieces yet. Add your first piece to show it on your site."

### 4.3 Add / edit piece
- **Photo:** drag-and-drop or tap to choose (works from a phone). Accepts JPG, PNG and HEIC; convert HEIC in the browser.
  - **Resize in the browser before upload** to a long side of 2400px at JPEG quality ~85, since phone photos are 5–25 MB. Read and store width and height.
  - Preview with a 3:4 crop guide, because that's how the gallery shows it.
- **Fields:** title, year, size (number plus tall/across/wide), materials, notes (optional), and alt text (prefilled as "{title}, ceramic piece by Tiernan Alexander", editable).
- **Buttons:** **Save** and **Delete piece**. Delete asks for confirmation: "Delete this piece? It will be removed from your site."
- **After saving:** toast "Saved. Your site will update in a minute or two."

### 4.4 Site screen
- **Fields:** name, header tagline, intro, bio, about photo, Instagram link, contact email, cancellation policy, SEO title and description.
- A **Preview site** link that opens her live site.
- A "Last published" time, from the most recent rebuild trigger (§4.5).

### 4.5 Rebuild trigger
- Edge function `trigger-site-rebuild` (service role or member JWT): reads `tenant:{slug}:cf_deploy_hook` from Vault and POSTs to it.
- **Debounced:** record `rebuild_requested_at` on the tenant. A pg_cron job runs every minute and fires the hook when the newest request is ≥60s old and hasn't been sent yet. This way reordering ten pieces makes one build.
- **What requests a rebuild:** saves to `portfolio_items`, `site_settings`, and her workshops and sessions (title, date, price, published), using database triggers that only update the timestamp.
- A nightly rebuild at 4am ET is a safety net.

### 4.6 Settings → Connections (per tenant)
- **Stripe:** secret key and webhook signing secret, with a test/live badge.
- **Eventbrite:** private token, organization ID and default venue. **Test connection** calls `/users/me/`.
- **Email:** from name and address, and reply-to.
- **Site:** Cloudflare deploy hook URL, and the site URL.
- Keys are stored in Vault through a service-role edge function. The UI only ever shows "Connected ✓ (ends in …4f2a)".

## 5. Phase 3: Stripe checkout (new edge functions)

Every function takes `tenant` (slug). Public endpoints allow CORS only from the tenant's `site_url`, `https://*.pages.dev` previews of her project, and `http://localhost:4321`.

### 5.1 `public-availability` (GET)
- `?tenant=tiernan` returns `[{ session_id, seats_left, capacity, status }]`, where `status` is one of `open | low | sold_out | closed | past`. "Low" means 3 or fewer seats.
- `seats_left` = capacity (or capacity-group limit) − booked − **active holds**.
- Responses are cached for 30s.

### 5.2 Seat holds (new, approved above)

```sql
create table seat_holds (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id),
  session_id uuid not null references sessions(id),
  seats int not null check (seats > 0),
  stripe_checkout_session_id text unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
```

- New RPC `hold_seats(session_id, seats, ttl_minutes)`: takes a row lock on the session (same locking pattern as `book_seats`), checks availability including other active holds, and inserts a hold. Returns the hold id, or an error with `sold_out` / `not_enough_seats`.
- New RPC `release_hold(hold_id)`.
- A pg_cron job deletes expired holds every 5 minutes.
- Update `book_seats` so a booking that consumes a hold deletes it **in the same transaction**.
- The Eventbrite capacity push (§7) counts holds as taken.

### 5.3 `create-checkout` (POST)
- **Body:** `{ tenant, session_id, seats (1–4) }`.
- **Steps:**
  1. Load the session and workshop. Confirm both are published, not private, not closed and in the future.
  2. `hold_seats(..., 30)`.
  3. Create a Stripe Checkout Session with the tenant's secret key:
     - `mode=payment`
     - `line_items[0].price_data` built from `price_cents` and the workshop title plus the date ("Sat Jan 17, 10am ET")
     - `quantity = seats`
     - Require a phone number only if SMS is enabled for the tenant. Collect the email.
     - `metadata = { tenant, session_id, hold_id, seats }`
     - `expires_at = now + 30 min`
     - `success_url = {site_url}/booking/success?session_id={CHECKOUT_SESSION_ID}`
     - `cancel_url = {site_url}/classes/{slug}?cancelled=1`
  4. Save the Stripe session id on the hold, then return `{ url }`.
- **Errors** (the site shows these): `sold_out` → "That class just sold out. Join the waitlist instead."; `not_enough_seats` → "Only N seats left. Choose fewer seats."

### 5.4 `stripe-webhook` (POST, `?tenant=tiernan`)
- Verify the `Stripe-Signature` header against the **raw body** with the tenant's webhook secret (hard rule #2), and reject with 401 on mismatch.
- **`checkout.session.completed`** (paid): call `book_seats(..., p_source='stripe', p_stripe_checkout_session_id=...)` with the customer's name, email and phone from the session.
  - It is idempotent on the Stripe session id.
  - If the hold expired and the class filled in the meantime, **book anyway and tag it oversold** (hard rule #3), then alert Tim and Tiernan.
- **`checkout.session.expired`:** `release_hold`.
- **`charge.refunded`:** don't cancel automatically. Add a tag and a notice in the admin. (Refund-and-cancel is done from the roster, §5.5.)
- Return 200 fast. Confirmation sending is picked up by the existing `send-notifications` cron.

### 5.5 Roster actions for Stripe bookings
- **Cancel + refund:** calls a new `stripe-refund` function (full or partial), then `release_seats`. Show this button only on Stripe-sourced bookings.
- Existing manual booking, move and resize keep working for her tenant.

## 6. Phase 4: Email, calendar and reminders (mostly existing, made tenant-aware)

TuftBooking already has:
- the Sessions calendar
- per-session rosters with **Email attendees** (broadcast through `send-notifications`)
- confirmation, 48h, 2h and follow-up templates
- the notification log
- an email opt-in on bookings

Make these per tenant:
- **`send-notifications`:**
  - Render with the booking's tenant templates.
  - Send from `tenants.email_from` with `email_reply_to`.
  - Format times in `tenants.timezone`.
  - Use the tenant's manage link and location defaults.
  - TTW falls back to the current env values.
- **Templates:** seed Tiernan's set (confirmation, 48h reminder, 24h follow-up; 2h SMS off by default) with ceramics-studio wording.
  - The confirmation includes date and time (ET), address, what to bring, the cancellation policy, a calendar link or `.ics` attachment, and a reply-to for questions.
  - The follow-up includes a thank-you, a link to upcoming classes on her site, and a newsletter opt-in link.
- **Email attendees:** works as is, scoped to her tenant.
- **Calendar:** works as is. Add a "Copy booking link" action on each session that copies `{site_url}/classes/{slug}`.
- **Newsletter (new, small):**
  - A `subscribers` table (`tenant_id`, `email`, `name`, `source`, `consent_at`, `unsubscribed_at`, unique `(tenant_id, email)`).
  - Public `newsletter-subscribe` (rate-limited by IP, honeypot field) and a signed `newsletter-unsubscribe` link.
  - A simple **Newsletter** admin screen: subscriber list with CSV export, and "Email your list" (subject, body, preview, send test to me, send). Respect Resend's daily limit by batching.
  - Booking customers **aren't** added automatically. They opt in through the follow-up link or a checkbox at booking.

## 7. Phase 5: Eventbrite (existing integration, made tenant-aware)

TuftBooking already links sessions to Eventbrite events (`eventbrite_event_id`, `eventbrite_ticket_class_id`), ingests orders through `eventbrite-webhook` into `book_seats`, and runs `eventbrite-sync` on a cron to push remaining seats.

Changes:
- **Secrets:** replace `EVENTBRITE_PRIVATE_TOKEN` / `EVENTBRITE_WEBHOOK_SECRET` with per-tenant lookups (TTW falls back to env).
- **Webhook:** register per tenant, with the endpoint carrying `?tenant=…`. Verify the signature, look the session up **within that tenant**, and keep the order-id dedupe.
- **Capacity push:** use seats left including active holds (§5.2).
- **New: Publish to Eventbrite from the admin.** The current flow links sessions to events that already exist; add creation. On her session screen, a toggle "Also list on Eventbrite":
  1. Create the event as a draft (title, description, start/end in the tenant timezone, venue, currency).
  2. Create a ticket class (price, quantity = seats left).
  3. Publish, then save the ids on the session.
  4. Push edits to title, time, price or capacity. Cancelling the session cancels the event, after a confirm prompt in the admin.
  5. **Check every endpoint and field against the current Eventbrite API docs.** Don't rely on memory.
- **Eventbrite admin page:** show it per tenant, with connection status, linked sessions and the last sync result.
- **Known limit:** Eventbrite can't record sales made elsewhere, so direct buyers won't show in Eventbrite's attendee list. The admin roster is the full list.

## 8. Phase 6 (optional, after launch): Waitlist
- A `waitlist` table: tenant, session, name, email, created_at, notified_at.
- A public `waitlist-join` function, plus "Join the waitlist" on sold-out classes.
- When seats are released, email the waitlist in order ("A seat opened up. Book it here.") with a first-come link. No auto-booking.

---

# PART 2 — Site repo (new, Astro)

## 9. Phase 7: Astro site

### 9.1 Setup
```bash
npm create astro@latest .       # minimal template, TypeScript strict
npm i @supabase/supabase-js @fontsource-variable/archivo
npx astro add sitemap
```
- `output: 'static'` and `site: 'https://<her domain>'`.
- Images: allow the Supabase Storage host in `image.remotePatterns` and use `<Image>`/`<Picture>` from `astro:assets`. Output AVIF/WebP, at 600/900/1200w for gallery tiles and 900/1400w for the hero, with width and height always set.
- Env vars (Cloudflare Pages settings and a local `.env`). Anon key only:
  ```
  PUBLIC_SUPABASE_URL=
  PUBLIC_SUPABASE_ANON_KEY=
  PUBLIC_TENANT_SLUG=tiernan
  PUBLIC_FUNCTIONS_URL=https://<project>.supabase.co/functions/v1
  ```
- Copy this plan to `docs/BUILD_PLAN.md`, `design-reference/` into the repo root, and add the `CLAUDE.md` in §11.

### 9.2 Pages

| Route | Content |
|---|---|
| `/` | Header bar → hero → upcoming classes → work gallery → about + newsletter → footer |
| `/classes/[slug]` | One per upcoming session: title, date/time ET, location, price, image, description, what's included and what to bring, cancellation policy, live seats, seat picker (1–4), **Book a seat**. Has Event JSON-LD |
| `/booking/success` | "You're booked." plus "Check your email for the details." (and class details if the session id resolves) |
| `/404` | On-brand, with links to Home and Classes |
| `/work/[slug]` | *(later)* a larger single-piece page |

Class slugs look like `/classes/intro-to-clay-hand-build-a-planter-2027-01-17`.

### 9.3 Build-time data (`src/lib/data.ts`)
- `getSiteSettings()`, `getPortfolio()` (visible items in `sort_order`) and `getUpcomingClasses()`, read from the public views with the anon key.
- **Fail the build** if site settings can't be loaded, so a broken build never replaces the live site with an empty one.
- **Empty classes state:** "No classes on the calendar right now. Sign up below to hear when the next one opens."

### 9.4 Live behavior (vanilla JS, no framework)
- On `/` and on class pages, fetch `public-availability` once and update each class row:
  - **Low:** "3 of 10 seats left" in the low-stock color.
  - **Sold out:** the price line reads "Sold out" and the button becomes **Join the waitlist** (ghost style). Before Phase 6 ships, it's "Get notified" and goes to the newsletter form.
- **Book a seat:** POST to `create-checkout`, then redirect to the returned URL.
  - Loading state: "Opening checkout…"
  - Errors show inline as specific messages (§5.3).
  - Without JS, the button is a plain link to the class page.
- **Newsletter form:** POST to `newsletter-subscribe`.
  - Success: "You're on the list."
  - Error: "Enter a valid email address."

## 10. Design spec (match `design-reference/index.html`)

### 10.1 Tokens
```css
:root{
  --indigo:#20296B;   /* hero, about/footer blocks, text on light */
  --deep:#171E52;     /* header bar */
  --bone:#F3EFE6;     /* page background, text on indigo */
  --pink:#F2A7B8;     /* second line of name, active nav */
  --marigold:#E8B53A; /* classes block, primary buttons on indigo */
  --haze:#9AA0C8;     /* small labels on indigo */
  --mute:#565C8C;     /* small labels on bone */
  --rule:rgba(32,41,107,.18);
}
```

**Type:** Archivo variable, self-hosted (weight 100–900, width 62–125%). No serif fonts anywhere.

| Use | Weight | Width | Size | Other |
|---|---|---|---|---|
| Name / display | 800 | `font-stretch:125%` | 104px desktop, 52px mobile | letter-spacing −0.035em, line-height .9 |
| h2 | 800 | 118% | 40px desktop, 32px mobile | |
| Body | 400 | 100% | 17px | line-height 1.55 |
| Labels | 600 | 112% | 12px | uppercase, letter-spacing .09em |

**Buttons:** pill shape (999px), weight 700, 15px. On indigo, the primary button is marigold with indigo text. In the classes block, it's indigo with bone text. Ghost buttons get a 1.5px border.

**Photos:** rectangular, no rounded corners, `object-fit:cover`. Gallery tiles are 3:4. The hero is 4:5. **No zoom/magnifier circles** (Tiernan's note).

### 10.2 Sections (desktop, top to bottom)

**1. Header bar** (`--deep`, padding 20px 56px)
- Tagline label on the left in `--haze`.
- Nav on the right: Work · Classes · About · Newsletter (anchor links). The active item is pink.

**2. Hero** (`--indigo`, grid `1fr 440px`, gap 56px, padding 64px 56px 72px)
- Left:
  - The name on two lines: the first line bone, the second line pink.
  - The intro paragraph (21px, max 30ch).
  - **See upcoming classes** button.
- Right: the hero piece photo (4:5), with a caption row underneath (title on the left, year on the right, in labels).

**3. Upcoming classes** (`--marigold`, padding 64px 56px)
- Heading, with the label "Also listed on Eventbrite" on the right.
- Rows use a grid of `120px 1fr 170px 180px`:
  - **Date:** the day number (38px, 800, width 125%) with a "Jan 2027" label under it.
  - **Class:** title (20px, 600) with a details line under it ("Sat 10am–4pm · Clay, tools and firing included").
  - **Price:** with the seats label under it. Low seats use `#9E2A4A`.
  - **Button.**
- Rows are divided by 1.5px rules in indigo at 28% opacity.

**4. Work** (`--bone`, padding 72px 56px 80px)
- "Work" heading, with a count label on the right ("6 pieces · 2025"), and a rule under them.
- A 3-column grid with a gap of 56px 40px. Each tile is a 3:4 photo with a caption row underneath: title (18px, 600) and a label ("2025 · 9 in tall").
- Hover: the image scales to 1.03 over .5s. Turn this off under `prefers-reduced-motion`.

**5. About + newsletter** (`--indigo`, two columns, gap 64px, padding 72px 56px)
- **Left:** About heading and the bio.
- **Right:**
  - "Hear about new classes first"
  - "One email when a new class opens. Nothing else."
  - A rounded email input with a bone border, and a marigold **Sign up** button.

**6. Footer** (`--indigo`, top rule bone at 18% opacity)
- © year and name on the left.
- Instagram · Email on the right.

### 10.3 Mobile (≤760px)
- 20px side padding throughout.
- The header stacks. The hero is a single column with the photo below the text.
- Class rows stack, with a full-width button.
- The gallery becomes **2 columns** (gap 28px 14px), and captions stack.
- About and newsletter stack.

### 10.4 Quality floor
- Visible focus rings (2px marigold outline, 3px offset) on every interactive element.
- Check `--haze` and `--mute` labels at 12px against WCAG AA and darken them slightly if they fail.
- Every image gets alt text.
- Preload the font. No layout shift.
- Lighthouse targets on mobile: Performance ≥95, Accessibility 100, SEO 100.

### 10.5 SEO
- Title and description from site settings. Canonical URLs. Open Graph and Twitter cards, using a 1200×630 crop of the hero piece generated at build time.
- JSON-LD:
  - `Person` on `/` (name, url, `sameAs` Instagram, jobTitle "Ceramic artist").
  - `Event` on each class page: `eventStatus`, `OfflineEventAttendanceMode`, `location`, and `offers` (price, USD, InStock/SoldOut, url). This is what lets classes show up in Google's event results.
- `sitemap.xml` and `robots.txt`. Submit the sitemap in Search Console after launch.

## 11. `CLAUDE.md` for the site repo

```md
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

## Commands
- npm run dev → http://localhost:4321
- npm run build && npm run preview
```

---

# PART 3 — Launch

## 12. Phase 8: Hosting, domain, DNS

**Cloudflare Pages (her site):**
1. Workers & Pages → Create → Pages → connect the site repo. Preset: Astro. Build command `npm run build`. Output directory `dist`.
2. Add the env vars from §9.1.
3. Settings → Builds → **Deploy hooks**: create "cms-save" and paste its URL into TuftBooking admin → Settings → Connections → Site.

**Domain (recommended path):**
1. Add the domain to Cloudflare (free plan) and change the nameservers at the current registrar to the two Cloudflare gives you. You don't need to transfer the registration.
2. Before switching, **check that Cloudflare imported every existing record**, especially MX and TXT records if the domain has email.
3. In the Pages project → Custom domains: add the apex and `www`, and redirect one to the other.

If the DNS has to stay at the registrar: add a CNAME `www → <project>.pages.dev`. The apex needs ALIAS/ANAME or flattening support, or a registrar redirect from apex to `www`.

**Other DNS records:**
- **Email:** add Resend's SPF, DKIM and DMARC records for her domain.
- **Stripe:** in her Stripe account, add the webhook `https://<project>.supabase.co/functions/v1/stripe-webhook?tenant=tiernan` (the events listed in §1.1) and paste the signing secret into Connections.

## 13. Phase 9: Test and launch checklist

**Staging** (Pages preview URL, Stripe test mode, Supabase branch or test data):
- [ ] **TTW unchanged:** full Shopify booking → roster → confirmation email → Eventbrite capacity push
- [ ] Tiernan logs in and sees only her tenant and her nav. Tim can switch between both
- [ ] **CMS:** add (phone photo), edit, reorder, hide, set hero, delete → site rebuilds once, updated within ~2 minutes
- [ ] **Book a seat:** Stripe test card → success page → confirmation email (her from-address, ET times, .ics) → roster updated → seats drop on the site **and** on Eventbrite
- [ ] **Race:** two browsers try for the last seat → one gets checkout, the other sees the sold-out message
- [ ] **Abandoned checkout:** the hold expires after 30 minutes and the seat comes back
- [ ] **Eventbrite:** publish from the admin → event live with the right time, price and quantity. Test order → appears in the roster, seats drop on the site, our confirmation email sends
- [ ] **Email attendees** from her roster works, scoped to her tenant
- [ ] Refund + cancel from the roster → Stripe refund issued, seat released
- [ ] **Newsletter:** sign-up → confirmation → unsubscribe link works
- [ ] Real phones: iOS Safari and Android Chrome. Keyboard-only pass through the page. Lighthouse targets met. Rich Results test passes for a class page

**Launch:**
- [ ] Stripe live keys and live webhook secret in Connections
- [ ] DNS switched, SSL active on the apex and `www`
- [ ] Sitemap submitted to Google Search Console
- [ ] One real low-price test booking end to end, then refund it

## 14. Content Tiernan provides

- **For each piece:** the final photo (plain background, sharp), title, year, size and materials
- **Hero piece:** which one goes at the top of the page
- **For each class:** name, description, date and time, price, seats, location, what's included and what to bring
- **Policies and profile:** cancellation and refund policy, a 2–4 sentence bio, and an optional photo of her
- **Contact:** Instagram handle and her public email

## 15. Order of Claude Code sessions

1. **TuftBooking:** Phase 0, recon plus migration-history check. Stop for Tim's OK.
2. **TuftBooking:** Phase 1, multi-tenancy. Deploy, then verify TTW is unchanged.
3. **TuftBooking:** Phase 2, the portfolio CMS and rebuild trigger. Tiernan can start adding photos at this point.
4. **Site repo:** Phase 7, the Astro site with real CMS data. Deploy to a Pages preview URL.
5. **TuftBooking:** Phase 3, Stripe checkout, then wire up Book a seat on the site.
6. **TuftBooking:** Phase 4, her email templates, newsletter and calendar touches.
7. **TuftBooking:** Phase 5, Eventbrite per tenant plus publishing from the admin.
8. **Launch:** Phases 8–9.
9. **Later:** Phase 6, the waitlist.
