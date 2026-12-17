# Brief: a Website tool in Maker Business Suite

For the suite session (`timeads/Maker-business-suite`). The contract it must meet is
`docs/DATA_CONTRACT.md` §3 in `timeads/Tiernan-website`: read that first; this brief explains
the why and the product.

## Why

Tiernan Alexander (workspace `tiernan-alexander`, Starter + Bookings) has a static Astro site
at tiernanalexander.com on Cloudflare Pages. Its pieces, bio and class extras are edited today
in Pages CMS, a third-party editor on a separate login, with no preview: Save publishes. She
is not technical. Tim wants no third-party CMS and no friction: she should edit her website
where she already manages her classes, see a preview of her real site, then publish.

It is also a product feature: any maker on the suite with a static site (or one built later)
can edit its content the same way. Nothing in it may be specific to Tiernan or to Cloudflare
beyond the contract's field names; "build hook" means any deploy-hook URL that takes a POST.

## What she sees

A **Website** item in the workspace menu:

1. **Pieces**: a list in site order, drag to reorder (and up/down buttons for keyboard and
   phone). Each piece: photo (required), title (required), year, size and "measured"
   (tall / across / wide), materials, alt text (optional; explain it in plain words),
   "show at the top of the page" (hero; one at most: ticking one unticks the other),
   visible on the site. Add, duplicate, delete (with confirm).
2. **About and site text**: name, tagline, intro, bio, about photo, Instagram link, contact
   email, cancellation policy, search title and description. Plain text; a blank line in the
   bio starts a new paragraph. Show limits as hints, not errors, where the site has none.
3. **Class extras**: one card per bookable class in her workspace (by service), with a photo,
   summary, what's included, what to bring. Classes that have no extras show "Nothing extra".
4. **Preview** and **Publish** buttons, always visible, with a plain status line: "All
   changes published" / "Unpublished changes" / "Preview building… (about 2 minutes)" /
   "Preview ready: open it" / "Publishing… " / "Live". Preview links open the site's preview
   address in a new tab and are shareable (unlisted, noindex).
5. **History**: every published version with when and by whom; "Restore" copies an old
   version into the draft (she then previews and publishes as usual).
6. **Settings** (owner/admin only): live address, preview address, publish hook, preview
   hook, the draft token (show once, rotate), and a short "how to connect your site" note.

Edits save as a draft automatically (debounced) with a visible "Saved" state, so nothing is
lost if she closes the tab. Draft changes never reach the live site until Publish.

**Photos**: upload from phone or computer. Resize in the browser to a long edge of 2400px and
JPEG before upload (iOS Safari hands over JPEG for HEIC; still refuse what can't be decoded,
with a plain message). Check type and size on the server too. Store in Supabase Storage in a
public bucket under the workspace, at a new path per upload, never overwritten; keep every
photo any published version uses. Record width and height.

**Import**: on first open, if the workspace's live address serves `/content-export.json`
(contract §3.4), offer "Import from my site": copy text, pieces in order, class extras and
photos (download each and store it like an upload) into the draft. Once only, with a confirm.

## Rules it must follow

- Multi-tenant like the rest of the suite: RLS on every table, tenant_id everywhere, the
  tenant-isolation and member-tools schema tests passing, writes behind the tool's write guard.
- An entitlement feature key `website`, resolved in `lib/entitlements.ts`. **Default: open on
  every plan** (Tim may change this; keep it one switch). Admin tool extras must be able to
  grant it.
- Build hooks and the draft token are secrets: server-side only, never sent to the browser
  after saving, stored the way the suite already stores connection secrets.
- `GET /api/site/content` (contract §3.1–3.2): public, rate-limited like `/api/book/classes`,
  `found:false` for unknown/off/never-published, the draft only with the right token,
  `Cache-Control` as the contract says. Unit and DB tests for both.
- Publish is atomic: the snapshot row and the version number together; the hook is called
  after commit; a hook failure is shown to her ("Your site didn't start rebuilding. Try again")
  and doesn't undo the publish.
- Status polling (`/site-version.json`) happens server-side, with a timeout, only against the
  saved addresses, https only, and never follows redirects to other hosts.
- Accessible, plain-English copy, works on a phone. Match the suite's design system.
- Migration SQL in `supabase/migrations/`; Tim pastes it into the production SQL editor before
  releasing. Give him the exact SQL and a one-line check query in the PR description.

## Out of scope

The website's own code (the Tiernan-website session does it: reading §3.1, the preview mode,
`/site-version.json`, `/content-export.json`, the `preview` branch). The class list, booking,
pages beyond these sections, custom page building, blog, newsletter.

## How to run it

Work as the **lead**: you plan, split the work, hand pieces to sub-agents, review what comes
back, and integrate. Don't write every part yourself.

1. Read the codebase (CLAUDE.md, `docs/`, entitlements, an existing tool such as Bookings
   end to end, the admin migrations and `tests/db`), and the contract. Write the plan to
   `docs/website-tool.md`: tables, functions, routes, components, the order of work, and
   which parts are independent.
2. Hand independent parts to sub-agents (the Agent tool; a Workflow if your tools offer one),
   each with a narrow written brief: the files it owns, the contract lines it must meet, and
   the checks it must run. Likely parts: (a) migration + RLS + DB tests; (b) the public
   content endpoint + tests; (c) photo upload/storage; (d) the editor UI; (e) preview/publish
   /history/settings + polling; (f) import. Sequence what depends on what.
3. Review every hand-back yourself, then have a fresh reviewer agent read the full diff
   against this brief and the contract (security, tenant isolation, secrets, accessibility)
   before the PR. Fix what it finds.
4. Run everything CI runs (`npm run lint`, `npm run typecheck`, `npx vitest run` including
   `tests/db`, e2e if feasible) and get it green.
5. Open PRs into `main` (one, or one per phase if it gets large). Don't release to
   `production`; Tim does that after pasting the SQL. In each PR, list what you checked in a
   browser and what you didn't.

Tim's words, for this session: "Can we build a full cms on the backend of her site without a
third party service?" … "yes write the brief and start the suite session. utilize higher
level agents to manage lower agents."
