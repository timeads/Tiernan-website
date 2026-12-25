# Brief: Website tool v2, pages, sections and live preview (suite side)

For the Maker Business Suite session that built the Website tool (`claude/website-tool`, PR #8).
The contract is **docs/DATA_CONTRACT.md §4** in `timeads/Tiernan-website` (read it first; §3 is
what you built). The website side (rendering schema 2, the live-preview server) is built in
that repo in parallel; build against the contract, not against its code.

## Why

Tiernan is not technical. Today she can change her pieces and a handful of text fields, and
Preview means pressing a button, waiting two minutes and opening another site (and when nothing
has changed it shows nothing, which reads as broken). Tim wants a full editor:

1. **Live preview while editing**: her real site beside the fields, updating as she saves.
2. **Every section editable**: every heading and block of words on the site, not a fixed list.
3. **Pages and sections**: add pages (Press, FAQ, Studio…), and add, reorder, hide or remove
   sections on any page (text, text and photo, gallery, quote, questions, button, plus the
   built-in hero, classes, work, about and newsletter).

Publishing stays the same: Publish snapshots the draft and calls the publish hook.

## What to build

### Data
- Tables for pages and sections (tenant-scoped, RLS like the other `website_*` tables; the
  schema tests apply). A section's type-specific fields can live in a validated `jsonb`
  column; validate each type's fields in one place (TS and SQL), with the limits in §4.1.
- `website_text` gains `footer_note` and the `labels` of §4.3 (or a `labels jsonb`).
- Photos in sections use `website_photos` like pieces do (same upload path, same rules).
- Every draft change bumps `draft_revision` (as now). Publish snapshots pages and sections
  into `website_versions` with the rest; History → Restore brings them back.
- **Moving to schema 2:** the first time a workspace opens v2, make its home page from its
  current content exactly as §4.4 says (hero from `intro` and the hero piece; classes; work;
  about from `bio` and `about_photo`; newsletter; nav labels Work, Classes, About,
  Newsletter). The site must look the same before and after. Keep sending `intro`, `bio`,
  `about_photo` in `site` (copied from the home page) for older builds.

### Endpoint
- `/api/site/content` returns `schema: 2`, `pages`, `labels` and `site.footer_note` (§4.1),
  published and draft. Hidden sections are left out. Refuse to save (not to serve) anything
  §4.1 forbids: bad slugs, reserved slugs, two homes, bad button links, duplicate anchors,
  too many pages or sections, missing required fields. The published snapshot must always
  validate, so a Publish can never break the site build.

### Editor (Website → …)
- **Pages**: the list of pages in header order (drag/arrows, like Pieces). Add a page
  (title; the address is made from it and can be changed; "Show in the header"), rename,
  hide from the header, delete (with confirm; restore via History). Home can't be deleted.
- **Page editor**: the page's sections as a list of cards, in order. Each card shows the
  section's kind and its first words. "Add a section" opens a picker with a one-line
  explanation and a small sketch of each kind, and inserts below the chosen spot. Move up/down
  or drag, hide/show, duplicate, delete. Opening a card shows that kind's fields, in plain
  words with help text (like the About form). "Show in the header" on home sections (sets
  `nav_label`, with the anchor made from it). Theme as three color swatches named for what
  they look like (Indigo, Marigold, Bone), not "theme".
- **Site-wide**: name, tagline, Instagram, email, cancellation policy, search title and
  description, footer note, and a "Words on class pages" group for the §4.3 labels (each
  showing its default as the placeholder).
- **Live preview pane** (desktop: right half, resizable or toggled; phone: a "Preview" tab).
  An iframe of the preview address at the page being edited, with a phone/desktop width
  toggle. After each successful autosave, post `site-preview:reload`. Listen for
  `site-preview:select` from the preview origin only and open that section; post
  `site-preview:show` when a section card is opened. If the preview can't load, say so in one
  line with a "Try again", and never block editing.
- Keep "Preview" / "Publish" in the bar. Preview now just opens the preview address in a new
  tab (no hook needed when the preview address is a live preview server: detect it by
  `/site-version.json` reporting the current draft revision right away). Fix today's
  confusing state: when there is nothing unpublished, the bar says "All changes published"
  **and** still offers "Open preview".
- Settings → Website: the preview address field's help explains the live preview server.

### Not in scope
Free-form layout, custom colors or fonts, HTML or rich text, blog posts, forms other than the
newsletter. Blocks are styled by the site from the design; the editor only picks the kind,
the words, the photos and one of three themes.

## Quality bar
- Same conventions as PR #8: plain-English UI copy, autosave with Saved / Try again,
  keyboard-accessible reordering, confirm dialogs for deletes, everything restorable.
- Tests: DB tests for RLS, validation, migration from v1, publish/restore of pages and sections;
  unit tests for link and slug rules and the §4.4 default page; the content endpoint's schema 2
  output checked against the contract (including a fixture the website repo can reuse); e2e:
  add a page with a text-and-photo section, reorder, publish.
- One migration file; the production SQL steps and a `website_ready`-style check query in
  the PR description, as before.
- Open a PR into `main`; don't merge or release.
