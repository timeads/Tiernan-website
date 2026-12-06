# Data contract: site ⇄ TuftBooking

What this site reads and calls. The TuftBooking sessions (Phases 1–4) should build the views
and functions to match. If one side needs to change, update this file in both repos.

All reads use the **anon key** and filter on `tenant_slug`. All times are `timestamptz` (UTC);
the site formats them in America/New_York with "ET".

## Views (anon `select` only)

### `public_site_settings`: one row per tenant that has a `site_url`

| column | type | notes |
|---|---|---|
| tenant_slug | text | |
| display_name | text, not null | Hero splits it at the first space onto two lines |
| tagline | text | Header bar label |
| intro | text | Hero paragraph |
| bio | text | Plain text; blank lines separate paragraphs |
| about_photo_path | text | Path in the `portfolio` bucket |
| about_photo_width, about_photo_height | int | Needed to render the about photo; it's skipped without them |
| hero_item_id | uuid | Falls back to the first visible piece |
| instagram_url, contact_email | text | Footer links |
| cancellation_policy | text | Shown on every class page |
| seo_title, seo_description | text | Fall back to display_name / intro |

**No row means a failed build** (by design).

### `public_portfolio`: visible items only (`is_visible = true`)

| column | type | notes |
|---|---|---|
| tenant_slug, id, slug, title | | |
| year | int | |
| size_value | numeric | Shown as "9 in tall" |
| size_label | 'tall' \| 'across' \| 'wide' | |
| materials, notes | text | Not shown yet (reserved for /work/[slug]) |
| image_path | text, not null | Path in the `portfolio` bucket |
| image_width, image_height | int | From the CMS upload; 3:4 is assumed if null |
| alt_text | text | Fallback: "{title}, ceramic piece by {display_name}" |
| sort_order | int | Site order (ties broken by id) |

### `public_classes`: one row per bookable session

Published workshops, non-private sessions, tenants with a `site_url`. **No customer data.**
The site also filters `starts_at > now()` at build time.

| column | type | notes |
|---|---|---|
| tenant_slug | text | |
| session_id | uuid | Matches `public-availability` and `create-checkout` |
| workshop_slug | text | Page URL is `/classes/{workshop_slug}-{yyyy-mm-dd ET}` |
| title, description | text | |
| whats_included, what_to_bring | text | The first line of whats_included also appears on the home page row |
| starts_at, ends_at | timestamptz | |
| location | text | Address text; used in Event JSON-LD |
| price_cents | int | |
| currency | text | default 'usd' |
| capacity | int | Session capacity, or the capacity-group limit |
| seats_left | int | capacity − booked − active holds (same number as `public-availability`) |
| is_closed | boolean | Booking closed by the admin |
| image_path | text | Path in the `classes` bucket |
| image_width, image_height | int | Needed to render the class image |
| eventbrite_url | text | Non-null on any row shows "Also listed on Eventbrite" |

## Storage

Public buckets `portfolio` and `classes`. URL:
`{SUPABASE_URL}/storage/v1/object/public/{bucket}/{path}`. Astro downloads each image at build
time and outputs AVIF/WebP/JPEG, so Storage serves only the build, not visitors.

## Edge functions

CORS must allow the tenant's `site_url`, `https://*.<project>.pages.dev` previews and
`http://localhost:4321`.

### `GET public-availability?tenant=tiernan`

```json
[{ "session_id": "uuid", "seats_left": 3, "capacity": 10, "status": "low" }]
```
`status`: `open | low | sold_out | closed | past` ("low" = 1–3 seats left). Sessions missing
from the response keep their build-time state. Cache 30s.

### `POST create-checkout`

Request: `{ "tenant": "tiernan", "session_id": "uuid", "seats": 1 }` (seats 1–4)

| Response | Site shows |
|---|---|
| `200 { "url": "https://checkout.stripe.com/..." }` | Redirects to it |
| `409 { "error": "sold_out" }` | "That class just sold out. Get notified when the next one opens." and switches to the sold-out state |
| `409 { "error": "not_enough_seats", "seats_left": N }` | "Only N seats left. Choose fewer seats." and limits the picker to N |
| anything else | Generic retry message |

`success_url`: `{site_url}/booking/success?session_id={CHECKOUT_SESSION_ID}`.
`cancel_url`: `{site_url}/classes/{page slug}?cancelled=1`. Use the page slug format above.
The view gives the function the parts it needs.

### `POST newsletter-subscribe`

- **JSON** (JS enabled): `{ "tenant", "email", "website", "source": "site" }`.
  `website` is the honeypot: if it's non-empty, return 200 and store nothing.
  Return 2xx on success (including already subscribed) and 400/422 for a bad email.
- **Form-encoded** (no JS): fields `tenant`, `email`, `website`. Respond
  `303 Location: {site_url}/newsletter/thanks`.

## Not covered yet
- `/booking/success` shows a generic "You're booked." Showing the class details would need a
  small public endpoint that resolves a Stripe Checkout session id to the class (title and
  date only). Optional.
- Waitlist (Phase 6): sold-out buttons say "Get notified" and link to `/#news`. Swap the
  link in `src/scripts/live-rows.ts`, `ClassRow.astro` and the class page once
  `waitlist-join` exists.
