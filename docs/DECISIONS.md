# Changes from docs/BUILD_PLAN.md

The build plan was written around TuftBooking. These decisions replace the parts they cover.

| Plan said | Now | Why |
|---|---|---|
| Make TuftBooking multi-tenant, add Tiernan as tenant `tiernan` (Phases 0–1) | Tiernan is a workspace in **Maker Business Suite** | The suite already is multi-tenant, with Stripe Connect checkout into the tenant's own Stripe account, seat holds, waitlist, Eventbrite, booking emails and texts |
| Supabase public views + new edge functions (`public-availability`, `create-checkout`, `stripe-webhook`) | Suite endpoints: **new** `GET /api/book/classes`, existing `POST /api/book/reserve` and `/api/book/waitlist` (plus `return_to`) | Booking, payment and webhooks already exist in the suite. See DATA_CONTRACT.md §2 |
| Portfolio CMS as new admin screens (Phase 2) | **Pages CMS** editing JSON and photos in this repo | Chosen to keep content separate from the suite. Saves are commits, so Cloudflare rebuilds on its own: no deploy-hook plumbing or debounce |
| Anon Supabase key in the site | **No keys at all** | The site reads a public endpoint and posts forms |
| JS POST to `create-checkout`, then redirect | **Plain form post** to the suite, which redirects to Stripe | Works without JS. JS only checks fields and shows "Opening checkout…" |
| `/booking/success` page on the site | Removed. After paying, Stripe returns to the suite's `/booking/paid`, which confirms and opens the manage-booking page | That page confirms the payment straight away; skipping it would lean on the webhook alone |
| Waitlist as optional Phase 6 | **Live now**: sold-out classes show a waitlist form | The suite already has it |
| Newsletter via a new `subscribers` table | A hosted newsletter provider's form (`PUBLIC_NEWSLETTER_ACTION`) | The suite has no newsletter. Provider still to be chosen |
| Pages CMS for content (earlier decision above) | **Website tool in the suite** (`CONTENT_SOURCE=suite`), with Preview and Publish; Pages CMS until the switch | Tim wants no third-party editor and no friction for Tiernan: one login, a preview of her real site, history with restore. See DATA_CONTRACT.md §3 |
| Preview = Cloudflare `preview` branch build (~2 min) | **Live preview server** (this repo with `LIVE_PREVIEW=true`, Node adapter, on Railway) shown beside the editor; pages and sections (content schema 2) | Tim wants a full editor: live preview while editing, every section editable, add pages and sections. Cloudflare's Astro adapter now targets Workers, not Pages, so the server runs on Railway next to the suite. See DATA_CONTRACT.md §4 |
| Low-seats color `#9E2A4A`, marigold focus ring everywhere | `#86213F`; focus ring indigo on light sections | WCAG AA contrast |
| Up to 4 seats per booking | Up to 10, the suite's own limit (`/api/book/reserve`) | Tim: no need for a lower limit on the site |
| Classes shown as a list only | A classes section with every date (no `limit`) also has a List / Calendar switch: a month calendar, Sunday first, ET. Without JS only the list shows | Tim asked for a calendar view. Site-only: no contract field |
| Tagline at the top left of every page | Home: nothing there. Other pages: her name, then the tagline, both linking home | Tim |
| One classes section a page, every class in it | Any number of classes sections a page, each showing all classes or only the class types picked (`class_types`, DATA_CONTRACT.md §4.8) | Tim: room for other kinds of class (e.g. printmaking) in their own sections |

Still to do in the suite (separate session, needs push access there): DATA_CONTRACT.md §2.1–2.3,
and optionally §2.4.
