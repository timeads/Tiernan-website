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
  "joins_list": false,   // optional (suite PR #22): bookings made here join her email list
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
  `phone`, `gone`, `full`, `taken`, `payments_off`, `closed` (inside the workspace's online
  booking cut-off; the feed sends `bookings_closed: true` for such a date) or `failed`.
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

## 3. Site content from the suite: **live since Dec 2026** (replaces §1)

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

## 4. Pages, sections and live preview (content schema 2): **live since Dec 2026**; §4.6 menu and §4.7 Classes page and Work portfolio: **site side built; suite side in progress**

Brief for the suite side: docs/WEBSITE_V2_BRIEF.md. Schema 2 adds to §3, it removes nothing:
a response without `pages` is schema 1 and the site lays the home page out as before (§4.4).

### 4.1 Response additions (`/api/site/content`, published and draft)

```jsonc
{
  "found": true, "version": 9, "draft": false,
  "schema": 2,
  "site": {                     // §3.1 fields stay. intro, bio and about_photo are still sent
                                // (copied from the home page's first hero / about section) for
                                // older builds, but a schema-2 site reads them from sections.
    "display_name": "…", "tagline": "…" | null, "instagram_url": "…" | null,
    "contact_email": "…" | null, "cancellation_policy": "…" | null,
    "seo_title": "…" | null, "seo_description": "…" | null,
    "footer_note": "…" | null    // new: one short line in the footer
  },
  "labels": { … },              // §4.3; every key optional, null = the site's default
  "pieces": [ … ],              // as §3.1 (visible pieces, site order, with ids)
  "class_extras": [ … ],        // as §3.1
  "pages": [ Page, … ]          // new; exactly one has "slug": ""
}
```

**Page**

```jsonc
{ "id": "uuid",
  "slug": "",                   // "" = home (exactly one, always first). Else ^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$
                                // and not reserved: api, assets, _astro, admin, 404,
                                // robots, sitemap, site-version, content-export, preview
                                // (`classes` was reserved until §4.7: now at most one page)
  "title": "Press",             // required; the page's <h1> unless its first section is a hero
  "in_nav": true,               // a link in the header (home is never listed; its sections are, §4.2)
  "nav_label": "Press" | null,  // header words; null = title
  "seo_title": "…" | null, "seo_description": "…" | null,
  "sections": [ Section, … ] }  // visible sections only, in page order (hidden ones are left out)
```

At most 20 pages and 30 sections a page. Pages come in header order.

**Section**: common fields, then one `type` with its own fields. All text is plain (a blank
line starts a paragraph; the site never renders HTML). Empty strings are sent as `null`.

```jsonc
{ "id": "uuid", "type": "text",
  "theme": "indigo" | "marigold" | "bone" | null,   // null = the type's default
  "anchor": "studio" | null,    // ^[a-z][a-z0-9-]{0,39}$, unique on its page; becomes the section's
                                // id (so /#studio and Button links work)
  "nav_label": "Studio" | null, // home page only: shown in the header, linking to #anchor
                                // (the site uses the type's default anchor when anchor is null)
  …type fields }
```

| `type` | Fields (all nullable unless marked) | Default theme · anchor | At most |
| --- | --- | --- | --- |
| `hero` | `heading` (null = `site.display_name`; its last word drops to the pink second line), `body`, `button` Button, `piece_id` (null = the piece marked hero, else the first), `photo` Photo + `alt` + `caption` (a photo set here wins over the piece) | indigo · — | 1 a page, first only |
| `classes` | `heading` ("Upcoming classes"), `empty_text` ("No classes on the calendar right now…") | marigold · `classes` | any number a page (§4.7, §4.8) |
| `work` | `heading` ("Work"), `piece_ids` uuid[] (null = every visible piece, less one shown in a hero on the same page), `show_count` (default true) | bone · `work` | — |
| `about` | `heading` ("About"), `body`, `photo` Photo + `alt` | indigo · `about` | — |
| `newsletter` | `heading` ("Hear about new classes first"), `body` ("One email when a new class opens. Nothing else."), `button_label` ("Sign up") | indigo · `news` | 1 a site |
| `text` | `heading`, `body` (**required**) | bone · — | — |
| `text_photo` | `heading`, `body` (**required**), `photo` Photo (**required**) + `alt`, `photo_side` "left" \| "right" (default right), `button` Button | bone · — | — |
| `gallery` | `heading`, `photos` (**required**, 1–24): `[{ "photo": Photo, "alt": …, "caption": … }]` | bone · — | — |
| `quote` | `text` (**required**), `attribution` | marigold · — | — |
| `faq` | `heading` ("Questions"), `items` (**required**, 1–30): `[{ "question": …, "answer": … }]` (both required) | bone · `faq` | — |
| `button` | `heading`, `body`, `button` Button (**required**) | marigold · — | — |

`Button = { "label": "Book a class", "link": "…" }`, both required. `link` is one of
`https://…`, `mailto:…`, `/` or `/<page slug>`, `#<anchor>` or `/<page slug>#<anchor>`
(`/#<anchor>` for home), or `/classes`, or (§4.7) `/<page slug>/<category slug>`. Anything else is refused by the suite and fails the build.

Layout rules the site applies (the suite's preview shows them as the site does):
- An `about` followed directly by a `newsletter`, both on the indigo theme, share one
  two-column block (as in design-reference/index.html).
- `classes` lists the coming classes from §2.1; `piece_id` / `piece_ids` that aren't visible
  pieces are skipped.

### 4.2 Header

Home page: every home section with a `nav_label`, in page order, linking to `/#<anchor>`.
Then every other page with `in_nav`, linking to `/<slug>`. A `menu` (§4.6) replaces all of this. A schema-1 site shows Work, Classes,
About, Newsletter as today; once it moves to schema 2 the header follows page order (Classes,
Work, About, Newsletter for the §4.4 page), which is accepted.

### 4.3 `labels`: site-wide words

Every key is optional; null or missing means the default shown.

| Key | Default |
| --- | --- |
| `class_eyebrow` | Class |
| `class_about_heading` | About the class |
| `class_included_heading` | What’s included |
| `class_bring_heading` | What to bring |
| `class_policy_heading` | Cancellation policy |
| `book_button` | Book a seat |
| `waitlist_button` | Join the waitlist |
| `waitlist_note` | This class is full. Join the waitlist and you’ll get an email if a seat opens up. |
| `sold_out` | Sold out |
| `eventbrite_note` | Also listed on Eventbrite |
| `not_found_text` | That page doesn’t exist, or the class has already happened. |

### 4.4 Schema 1 and the CMS files

A response without `pages` (or `CONTENT_SOURCE=files`) gets a home page made from §3.1:
hero (`intro`, the hero piece), classes, work, about (`bio`, `about_photo`), newsletter, with
`nav_label`s Work, Classes, About, Newsletter. So the site keeps working while the suite moves
to schema 2, and the suite's first schema-2 draft is made the same way.

### 4.5 Live preview

The editor shows the real site beside the fields, without a build:

- **Preview server.** This repo, run with `LIVE_PREVIEW=true`, renders every page on request
  from the draft (§3.2). It runs on Railway (Node adapter) next to the suite, with the
  Preview environment's variables (`CONTENT_SOURCE=suite`, `SITE_PREVIEW_TOKEN`, the booking
  ones) plus `FRAME_ANCESTORS=<suite origin>`. It sends `X-Robots-Tag: noindex`,
  `Content-Security-Policy: frame-ancestors <FRAME_ANCESTORS>` and `Cache-Control: no-store`,
  shows the preview bar, and turns booking off. Photos are shown from their suite URLs
  (no resizing). `/site-version.json` answers with the draft it just read.
- **The suite** saves this server's address as the preview address, shows it in an iframe
  beside the editor (on the page being edited), and after each saved change posts
  `{ "type": "site-preview:reload" }` to the iframe. The page reloads in place, keeping its
  scroll position.
- **Click to edit.** In live preview each section carries `data-section-id="<id>"`; a click
  on one posts `{ "type": "site-preview:select", "section": "<id>", "page": "<slug>" }` to the
  parent window (only to `FRAME_ANCESTORS`). The editor opens that section. The editor can post
  `{ "type": "site-preview:show", "section": "<id>" }` to scroll the preview to a section.
  Messages from any other origin are ignored.
- **Publish** is unchanged: a static build on Cloudflare Pages (§3.3). The Cloudflare
  `preview` branch and Preview hook stay as a fallback but are no longer needed.

---

### 4.6 Menu: the header she arranges herself (**site side built; suite side in progress**)

An optional `menu` in the response (published and draft) replaces the automatic header of
§4.2. `null` or absent means the automatic header, as today.

```jsonc
"menu": [
  { "id": "uuid", "label": "Classes", "link": "/#classes", "children": [] },
  { "id": "uuid", "label": "About",   "link": null,        // a heading that only opens its submenu
    "children": [
      { "id": "uuid", "label": "Her story", "link": "/#about" },
      { "id": "uuid", "label": "Press",     "link": "/press" }
    ] },
  { "id": "uuid", "label": "Shop", "link": "https://…", "children": [] }
]
```

Rules (the suite refuses anything else on save, and the site's build fails on it):
- Two levels only: top-level items and their submenu items. A submenu item has no `children`.
- `label`: 1–30 characters, plain text. `id`: the item's uuid, unique in the menu.
- `link`: the Button link rules (§4.1). It may be `null` only on a top-level item with at least
  one submenu item; such an item opens its submenu and goes nowhere itself.
- At most 8 top-level items, 10 submenu items under one item, 40 items in all. An empty
  array is the same as `null`.
- Order is the array order, top to bottom / left to right.
- Hidden or unfinished items don't exist: the suite leaves them out of both answers, as with
  sections.
- A link `#<anchor>` means the home page's section (the header is on every page), the same as
  `/#<anchor>`.
- A submenu item's `children` may be absent, `null` or `[]`; anything else is refused. An empty
  string `link` counts as `null`. `label` length is counted in Unicode code points after trimming.
- The suite sends `menu` only in schema-2 answers (a site with pages).

The site:
- Desktop: top-level items in a row. An item with a submenu opens it on hover, on keyboard
  focus and on click or tap (`aria-expanded`, Escape closes). An item with both a link and a
  submenu shows the link plus a separate small toggle for the submenu.
- Phones: the header may fold into one "Menu" disclosure; submenus show indented under their item.
- Every link is reachable without JavaScript (a `<details>` or CSS focus fallback).
- An `https:` link to another site opens in the same tab with `rel="noopener"`.
- The current page's item, or the home section scrolled into view, is marked as now.
- With a `menu`, page `in_nav` and section `nav_label` no longer drive the header. They still
  give sections their default anchors.

### 4.7 A Classes page and a Work portfolio (**site side built; suite side in progress**)

Classes and work can each have a page of their own, with a short version on the home page
linking to it. Everything here adds to §4.1; a response without these fields renders as before.

**Pages.** `classes` stops being reserved for one page: at most one page may have the slug
`classes` (it's served at `/classes`, beside the class pages at `/classes/<slug>`). `work` was
never reserved. The Button link `/classes` goes to that page when it exists, else to the first
classes section, as before.

**`classes` section**: new fields, all optional.

| Field | Meaning |
| --- | --- |
| `layout` | `"rows"` (default: today's list, one row per date) or `"cards"`: one card per class type, with its photos (class extras), name, summary (else description), price and location, and under it every coming date of that type with places left and a link to book. |
| `limit` | 1–50 or null (null = all). Rows: how many dates. Cards: how many class types (each card still lists all its dates). |
| `button` | Button or null, shown under the list, e.g. `{ "label": "See all classes", "link": "/classes" }`. |

The "1 a site" limit becomes **1 a page** (and with §4.8, any number a page). Default anchor stays `classes` on every page.

**`class_extras`** (§3.1): each entry gains `photos`: `[{ "photo": Photo, "alt": "…" | null }]`, 0–12,
after `photo`. Cards show `photo` then `photos` (first one large, the rest small); the class page
shows them as a row of photos under the description. No zoom on any photo.

**Work categories.** A new top-level list, in her order:

```jsonc
"piece_categories": [ { "id": "uuid", "slug": "vases", "name": "Vases", "description": "…" | null } ]
```

At most 20; `slug` matches the page slug rule and is unique; `name` 1–40 characters. Each piece
in `pieces` gains `category_ids`: uuid[] (0 or more, each one of `piece_categories`).

**`work` section**: new fields, all optional.

| Field | Meaning |
| --- | --- |
| `category_id` | uuid or null: only pieces in that category. Ignored when `piece_ids` is set. |
| `limit` | 1–200 or null (null = all): how many pieces, after the above. |
| `show_filter` | true/false (default false). Shows the categories as links above the grid ("All", then each category with visible pieces). Only on a page other than home, and only one work section with it per site. |
| `button` | Button or null, under the grid, e.g. `{ "label": "See all work", "link": "/work" }`. |

With `show_filter`, the site also builds `/<page slug>/<category slug>` for every category that has
visible pieces: the same page with that category picked. The filter links are plain links (no
JavaScript), the picked one is marked, and each category page has its own title ("Vases · Work ·
Tiernan Alexander") and the category's description under the heading. Menu and Button links may
point at `/<page slug>/<category slug>` (an addition to the Button link rules), and the suite
warns when the category doesn't exist or has no visible pieces.

**Suite helpers** (editor only; the response is the usual pages and sections):
- "Give classes their own page": makes a page `classes` titled "Classes" with a classes section
  (`layout: "cards"`, `limit: null`), sets the home classes section to `limit: 3` with the button
  "See all classes" → `/classes`, points the home hero's button at `/classes`, and in the
  automatic header (§4.2) moves the Classes link from the home section to the new page.
- "Give your work its own page": the same for `work`, with `show_filter: true` there, and the
  home work section set to `limit: 6` with "See all work" → `/work`.
- Both can be undone by hand (delete the page, clear the limit and button).
- The helpers set the new page's classes / work section `heading` to words that don't
  repeat the page title: "Coming up" on the Classes page, "All work" on the Work page.

**Settled while building the site** (the suite refuses these on save, as the site fails the build):
- `show_filter` is refused on the `classes` page (`/classes/<x>` is a class page).
- A work section's `category_id` must be one of `piece_categories`.
- A category page shows every visible piece in that category (less one in a hero on the page),
  then `limit`; it ignores the section's `piece_ids` and `category_id`. "All" shows the section's
  usual selection.
- Filter links on a section that isn't first on its page end in `#<anchor>`.
- Category page `<title>`: `<category name> · <page title or seo_title>`; description: the
  category's, else the page's.
- Cards with dates at different prices show "From $<lowest>" and each date's price; different
  locations move onto each date.

### 4.8 Classes sections by class type (**site side built; suite side in progress**)

For when she runs more than one kind of class (ceramics, printmaking, …) and wants them in
separate sections. Adds to §4.1 and §4.7; a response without these fields renders as before.

**`classes` section**: one new field, optional.

| Field | Meaning |
| --- | --- |
| `class_types` | string[] or null. Each is a class type's slug, as `service_slug` in §2.1. null or absent = every class (today). A list = only dates of those types, then `layout` and `limit` as before (`[]` = none: the section shows `empty_text`). At most 20 entries, no repeats. |

- **Several classes sections on a page.** The "1 a page" limit of §4.7 goes: any number on a page,
  each with its own anchor. Without one the site uses `classes`, then `classes-2`, `classes-3`, …
  The suite gives a new classes section an anchor from its heading (e.g. `printmaking`), and refuses
  the same anchor twice on a page, as for every section.
- **The suite stores class types by id** and writes their current slugs into `class_types` on
  every response (published and draft), so renaming a type or changing its slug never breaks a
  section. A type that's been deleted is left out of the list; if that leaves it empty, the suite
  writes `[]` (the section then shows `empty_text`) and warns in the editor.
- **A slug with no coming dates** (or one the site doesn't know) is simply not matched: the site
  never fails the build over `class_types`. It does fail on a value that isn't a list of strings,
  on an empty string, or on more than 20.
- `/classes` links (Button, menu) still go to the `classes` page, else the first classes section.
- Class pages (`/classes/<slug>`) and `class_extras` are unchanged: a class page is one date of one
  type, whatever section links to it.
- **Suite editor:** a "Which classes" choice on each classes section: "All classes" (default) or
  "Only these class types" with a checkbox per class type of the workspace (active, not
  shop-linked, as §2.1). The editor warns when a class type with coming dates is shown in no
  section on any page, so a new kind of class isn't missed.

## Newsletter

Two ways, chosen by build env vars:

**Her list in the suite** (`PUBLIC_NEWSLETTER=suite`; suite PR #22, `docs/email-list.md` there).
The form posts to `POST {PUBLIC_BOOKING_URL}/api/site/subscribe` with `workspace`, `email`,
`return_to` (this page on `PUBLIC_SITE_URL`, with the section's `#anchor`) and the honeypot
`website` (empty). Double opt-in: the suite emails a confirmation link from her own domain.
- Without JS: 303 to `return_to` with `?notice=subscribe_check` | `?error=email` |
  `?error=failed`, the `#anchor` kept. The suite never says whether an address is already on the
  list (always `subscribe_check`); the site still understands `subscribed`. The site shows the message only when the
  hash is the newsletter's anchor (class pages use `?error=` for bookings).
- With JS: the same POST with `Accept: application/json` (no preflight: plain form data) answers
  `{ok: true, status: "check_email"}` or `{ok: false, error: "email" | "busy" |
  "failed"}` (400 / 429 / 503); `busy` is shown as `failed`. CORS for her website origins only;
  if the request is blocked the form posts the plain way.
- The suite answers `failed` until her sending domain is verified and her postal address is set,
  so set `PUBLIC_NEWSLETTER=suite` only after that.
- The booking form's notice ("We’ll also send you occasional news. Unsubscribe any time.")
  doesn't depend on this: it follows `joins_list` in `GET /api/book/classes` (top-level boolean,
  true exactly while "Add people who book to my list" is on). Rendered at build and updated live
  in the browser; absent = false.

**A hosted provider** (`PUBLIC_NEWSLETTER_ACTION`, used when `PUBLIC_NEWSLETTER` isn't `suite`):
the form posts to the provider's form URL (Buttondown, Kit, Mailchimp and similar), the email
field named by `PUBLIC_NEWSLETTER_FIELD`.

Without either, the section shows an email link to `contact_email`.
