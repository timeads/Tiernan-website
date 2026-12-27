/**
 * Content schema 2: pages, sections and labels (DATA_CONTRACT.md §4). The zod schemas here
 * check every rule of §4.1; content.ts runs them on the suite's answer, so anything the
 * contract forbids fails the build. Also the per-type defaults, the §4.4 home page for
 * schema 1 and the CMS files, the header nav (§4.2) and the menu she arranges herself (§4.6).
 */
import { z } from 'astro/zod';
import type {
  ButtonLink, Labels, MenuItem, NavItem, Page, PieceCategory, PortfolioItem, ResolvedMenuItem, Section, SectionOf, SectionType, Theme,
} from './types';

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
export const ANCHOR_RE = /^[a-z][a-z0-9-]{0,39}$/;
/** Page addresses the site keeps for itself. `classes` may be one page's address (§4.7). */
export const RESERVED_SLUGS = new Set([
  'api', 'assets', '_astro', 'admin', '404', 'robots', 'sitemap', 'site-version', 'content-export', 'preview',
]);
/** The page served at /classes, beside the class pages at /classes/<slug> (§4.7). */
export const CLASSES_PAGE = 'classes';
export const MAX_PAGES = 20;
export const MAX_SECTIONS = 30;
export const MAX_CATEGORIES = 20;
export const CATEGORY_NAME_MAX = 40;
export const CLASSES_LIMIT_MAX = 50;
/** §4.8: how many class types one classes section may pick. */
export const CLASS_TYPES_MAX = 20;
export const WORK_LIMIT_MAX = 200;
export const EXTRA_PHOTOS_MAX = 12;

/** What the build-failure messages list as allowed links. */
export const LINK_FORMS = 'https://…, mailto:…, /page, #anchor, /page#anchor, /page/category or /classes';

/**
 * A Button link (§4.1): https://…, mailto:…, /, /<slug>, #<anchor>, /<slug>#<anchor>,
 * /#<anchor>, /classes or (§4.7) /<slug>/<category slug>. Format only: a link to a page,
 * anchor or category that doesn't exist is not checked here (the suite owns that; a dangling
 * link is a broken link, not a broken build).
 */
export function isValidLink(link: string): boolean {
  if (/\s/.test(link)) return false;
  if (link.startsWith('https://')) {
    try {
      return new URL(link).protocol === 'https:';
    } catch {
      return false;
    }
  }
  if (link.startsWith('mailto:')) return /^mailto:[^@\s]+@[^@\s]+$/.test(link.split('?')[0]);
  if (link === '/' || link === '/classes') return true;
  const cat = /^\/([^#/]+)\/([^#/]+)$/.exec(link);
  if (cat) return SLUG_RE.test(cat[1]) && !RESERVED_SLUGS.has(cat[1]) && SLUG_RE.test(cat[2]);
  const m = /^(?:\/([^#/]*))?(?:#(.*))?$/.exec(link);
  if (!m) return false;
  const [, slug, anchor] = m;
  if (slug === undefined && anchor === undefined) return false;
  if (slug !== undefined && slug !== '' && (!SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug))) return false;
  if (anchor !== undefined && !ANCHOR_RE.test(anchor)) return false;
  // "/<slug>" or "/<slug>#a" or "/#a" or "#a"; a bare "/" was handled above.
  return !(slug === '' && anchor === undefined);
}

export const DEFAULT_THEME: Record<SectionType, Theme> = {
  hero: 'indigo',
  classes: 'marigold',
  work: 'bone',
  about: 'indigo',
  newsletter: 'indigo',
  text: 'bone',
  text_photo: 'bone',
  gallery: 'bone',
  quote: 'marigold',
  faq: 'bone',
  button: 'marigold',
};

export const DEFAULT_ANCHOR: Partial<Record<SectionType, string>> = {
  classes: 'classes',
  work: 'work',
  about: 'about',
  newsletter: 'news',
  faq: 'faq',
};

/** Default words for sections (§4.1 table). */
export const SECTION_DEFAULTS = {
  classesHeading: 'Upcoming classes',
  workHeading: 'Work',
  aboutHeading: 'About',
  newsletterHeading: 'Hear about new classes first',
  newsletterBody: 'One email when a new class opens. Nothing else.',
  newsletterButton: 'Sign up',
  faqHeading: 'Questions',
};

export const DEFAULT_LABELS: Labels = {
  classEyebrow: 'Class',
  classAboutHeading: 'About the class',
  classIncludedHeading: 'What’s included',
  classBringHeading: 'What to bring',
  classPolicyHeading: 'Cancellation policy',
  bookButton: 'Book a seat',
  waitlistButton: 'Join the waitlist',
  waitlistNote: 'This class is full. Join the waitlist and you’ll get an email if a seat opens up.',
  soldOut: 'Sold out',
  eventbriteNote: 'Also listed on Eventbrite',
  notFoundText: 'That page doesn’t exist, or the class has already happened.',
};

// ---------------------------------------------------------------------------
// Zod schemas for the suite's answer
// ---------------------------------------------------------------------------

const text = z
  .string()
  .nullish()
  .transform((s) => (s && s.trim() ? s.trim() : null));
const required = (what: string) => z.string({ error: `${what} is required` }).trim().min(1, `${what} is required`);

export const suitePhoto = z.object({
  url: z.url().refine((u) => u.startsWith('https://'), 'photos must be https'),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type SuitePhoto = z.infer<typeof suitePhoto>;

const button = z.object({
  label: required('Button label'),
  link: required('Button link').refine(isValidLink, {
    error: (i) => `"${String(i.input)}" is not a link the site allows (${LINK_FORMS})`,
  }),
});

const common = {
  id: required('Section id'),
  theme: z.enum(['indigo', 'marigold', 'bone']).nullish().transform((v) => v ?? null),
  anchor: text.refine((a) => a === null || ANCHOR_RE.test(a), 'anchor must match ^[a-z][a-z0-9-]{0,39}$'),
  nav_label: text,
};

/** An optional `limit` (§4.7): a whole number from 1 to max, or null = all. */
const limit = (type: string, max: number) =>
  z
    .number({ error: `a ${type} section's limit must be a whole number from 1 to ${max}, or empty for all` })
    .int(`a ${type} section's limit must be a whole number from 1 to ${max}, or empty for all`)
    .min(1, { error: (i) => `a ${type} section's limit must be from 1 to ${max} (or empty for all), got ${String(i.input)}` })
    .max(max, { error: (i) => `a ${type} section's limit must be from 1 to ${max} (or empty for all), got ${String(i.input)}` })
    .nullish()
    .transform((v) => v ?? null);

const sectionSchema = z.discriminatedUnion('type', [
  z.object({
    ...common,
    type: z.literal('hero'),
    heading: text,
    body: text,
    button: button.nullish(),
    piece_id: text,
    photo: suitePhoto.nullish(),
    alt: text,
    caption: text,
  }),
  z.object({
    ...common,
    type: z.literal('classes'),
    heading: text,
    empty_text: text,
    layout: z.enum(['rows', 'cards'], { error: 'classes layout must be "rows" or "cards"' }).nullish().transform((v) => v ?? 'rows'),
    limit: limit('classes', CLASSES_LIMIT_MAX),
    button: button.nullish().transform((v) => v ?? null),
    // §4.8: only dates of these class types (service slugs). null = every class; [] = none.
    // A slug with no coming dates is simply not matched; repeats are dropped.
    class_types: z
      .array(z.string({ error: 'class_types must be a list of class type slugs' }).trim().min(1, 'a class_types entry is empty'), {
        error: 'class_types must be a list of class type slugs',
      })
      .max(CLASS_TYPES_MAX, `class_types has at most ${CLASS_TYPES_MAX} entries`)
      .nullish()
      .transform((v) => (v ? [...new Set(v)] : null)),
  }),
  z.object({
    ...common,
    type: z.literal('work'),
    heading: text,
    piece_ids: z.array(z.string()).nullish(),
    show_count: z.boolean().nullish().transform((v) => v !== false),
    category_id: text,
    limit: limit('work', WORK_LIMIT_MAX),
    show_filter: z.boolean().nullish().transform(Boolean),
    button: button.nullish().transform((v) => v ?? null),
  }),
  z.object({ ...common, type: z.literal('about'), heading: text, body: text, photo: suitePhoto.nullish(), alt: text }),
  z.object({ ...common, type: z.literal('newsletter'), heading: text, body: text, button_label: text }),
  z.object({ ...common, type: z.literal('text'), heading: text, body: required('Text body') }),
  z.object({
    ...common,
    type: z.literal('text_photo'),
    heading: text,
    body: required('Text and photo body'),
    photo: suitePhoto,
    alt: text,
    photo_side: z.enum(['left', 'right']).nullish().transform((v) => v ?? 'right'),
    button: button.nullish(),
  }),
  z.object({
    ...common,
    type: z.literal('gallery'),
    heading: text,
    photos: z
      .array(z.object({ photo: suitePhoto, alt: text, caption: text }))
      .min(1, 'a gallery needs at least one photo')
      .max(24, 'a gallery has at most 24 photos'),
  }),
  z.object({ ...common, type: z.literal('quote'), text: required('Quote text'), attribution: text }),
  z.object({
    ...common,
    type: z.literal('faq'),
    heading: text,
    items: z
      .array(z.object({ question: required('Question'), answer: required('Answer') }))
      .min(1, 'questions need at least one item')
      .max(30, 'questions have at most 30 items'),
  }),
  z.object({ ...common, type: z.literal('button'), heading: text, body: text, button }),
]);
export type SuiteSection = z.infer<typeof sectionSchema>;

const pageSchema = z
  .object({
    id: required('Page id'),
    slug: z
      .string()
      .refine((s) => s === '' || SLUG_RE.test(s), { error: (i) => `"${String(i.input)}" is not a valid page address` })
      .refine((s) => !RESERVED_SLUGS.has(s), { error: (i) => `"${String(i.input)}" is reserved and can't be a page address` }),
    title: required('Page title'),
    in_nav: z.boolean().nullish().transform(Boolean),
    nav_label: text,
    seo_title: text,
    seo_description: text,
    sections: z.array(sectionSchema).max(MAX_SECTIONS, `a page has at most ${MAX_SECTIONS} sections`),
  })
  .superRefine((page, ctx) => {
    const anchors = new Set<string>();
    page.sections.forEach((s, i) => {
      if (s.type === 'hero' && i !== 0) {
        ctx.addIssue({ code: 'custom', path: ['sections', i, 'type'], message: 'a hero can only be the first section of a page' });
      }
      if (s.anchor) {
        if (anchors.has(s.anchor)) {
          ctx.addIssue({ code: 'custom', path: ['sections', i, 'anchor'], message: `anchor "${s.anchor}" is used twice on this page` });
        }
        anchors.add(s.anchor);
      }
    });
  });
export type SuitePage = z.infer<typeof pageSchema>;

export const pagesSchema = z
  .array(pageSchema)
  .min(1, 'pages must include the home page')
  .max(MAX_PAGES, `at most ${MAX_PAGES} pages`)
  .superRefine((pages, ctx) => {
    const homes = pages.filter((p) => p.slug === '').length;
    if (homes !== 1) ctx.addIssue({ code: 'custom', message: `exactly one home page (slug "") is required, got ${homes}` });
    else if (pages[0].slug !== '') ctx.addIssue({ code: 'custom', path: [0, 'slug'], message: 'the home page must come first' });
    const slugs = new Set<string>();
    pages.forEach((p, i) => {
      if (slugs.has(p.slug)) ctx.addIssue({ code: 'custom', path: [i, 'slug'], message: `page address "${p.slug}" is used twice` });
      slugs.add(p.slug);
    });
    const n = pages.reduce((sum, p) => sum + p.sections.filter((s) => s.type === 'newsletter').length, 0);
    if (n > 1) ctx.addIssue({ code: 'custom', message: `at most one "newsletter" section on the site, got ${n}` });
    // §4.7: the work section with the category links, and its /<page>/<category> pages.
    const filters: string[] = [];
    pages.forEach((p, i) =>
      p.sections.forEach((s, j) => {
        if (s.type !== 'work' || !s.show_filter) return;
        const where = p.slug === '' ? 'the home page' : `page "${p.slug}"`;
        filters.push(where);
        const path = [i, 'sections', j, 'show_filter'];
        if (p.slug === '') {
          ctx.addIssue({ code: 'custom', path, message: 'show_filter (category links) is only for a page other than home' });
        } else if (p.slug === CLASSES_PAGE) {
          ctx.addIssue({
            code: 'custom', path,
            message: 'show_filter (category links) can\'t be on the classes page: /classes/<…> are the class pages',
          });
        }
      }),
    );
    if (filters.length > 1) {
      ctx.addIssue({ code: 'custom', message: `only one work section on the site may show_filter (category links), got ${filters.length}: ${filters.join(', ')}` });
    }
  });

// ---------------------------------------------------------------------------
// `piece_categories` (§4.7)
// ---------------------------------------------------------------------------

/** `piece_categories`: her work categories, in her order. null or absent = none. */
export const categoriesSchema = z
  .array(
    z.object({
      id: required('Category id'),
      slug: z.string({ error: 'a category slug is required' }).trim(),
      name: z.string({ error: 'a category name is required' }).trim(),
      description: text,
    }),
    { error: 'piece_categories must be a list' },
  )
  .max(MAX_CATEGORIES, `at most ${MAX_CATEGORIES} piece categories`)
  .nullish()
  .superRefine((cats, ctx) => {
    const ids = new Set<string>();
    const slugs = new Map<string, string>();
    (cats ?? []).forEach((c, i) => {
      const who = c.name ? `category "${c.name}"` : `category ${i + 1}`;
      const len = [...c.name].length;
      if (len === 0) ctx.addIssue({ code: 'custom', path: [i, 'name'], message: `${who}: a name is required` });
      else if (len > CATEGORY_NAME_MAX) {
        ctx.addIssue({ code: 'custom', path: [i, 'name'], message: `${who}: a name has at most ${CATEGORY_NAME_MAX} characters, this one has ${len}` });
      }
      if (!SLUG_RE.test(c.slug)) {
        ctx.addIssue({ code: 'custom', path: [i, 'slug'], message: `${who}: "${c.slug}" is not a valid category address (a-z, 0-9 and -, as a page address)` });
      } else if (slugs.has(c.slug)) {
        ctx.addIssue({ code: 'custom', path: [i, 'slug'], message: `${who}: address "${c.slug}" is also used by ${slugs.get(c.slug)}; category addresses must be unique` });
      } else slugs.set(c.slug, who);
      if (ids.has(c.id)) ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `${who}: id "${c.id}" is used twice` });
      ids.add(c.id);
    });
  })
  .transform((cats): PieceCategory[] => (cats ?? []).map((c) => ({ id: c.id, slug: c.slug, name: c.name, description: c.description })));

// ---------------------------------------------------------------------------
// `menu` (§4.6): the header she arranges herself
// ---------------------------------------------------------------------------

export const MENU_MAX_TOP = 8;
export const MENU_MAX_CHILDREN = 10;
export const MENU_MAX_ITEMS = 40;
export const MENU_MAX_LABEL = 30;

// Shapes only; every §4.6 rule is checked below, where the message can name the item.
// Unknown keys on items are dropped.
const menuFields = {
  id: z.string({ error: 'a menu item id must be text' }).nullish(),
  label: z.string({ error: 'a menu item label must be text' }).nullish(),
  link: z.string({ error: 'a menu item link must be text or null' }).nullish(),
};
const menuChildEntry = z.object({ ...menuFields, children: z.unknown().optional() });
const menuTopEntry = z.object({
  ...menuFields,
  children: z.array(menuChildEntry, { error: 'children must be a list of submenu items' }).nullish(),
});
type MenuEntry = z.infer<typeof menuChildEntry>;

const clean = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

/**
 * `menu` (§4.6). null, absent or [] = the automatic header (§4.2). Anything §4.6 forbids
 * fails the build, with the item named in the message.
 */
export const menuSchema = z
  .array(menuTopEntry, { error: 'menu must be a list of items, or null' })
  .nullish()
  .superRefine((menu, ctx) => {
    if (!menu?.length) return;
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
    const ids = new Map<string, string>();
    const name = (e: MenuEntry, n: number, parent?: string) => {
      const label = clean(e.label);
      const self = label ? `"${label}"` : `item ${n}`;
      return parent ? `submenu item ${self} (under ${parent})` : `menu item ${self}`;
    };
    const check = (e: MenuEntry, path: (string | number)[], who: string) => {
      const label = clean(e.label);
      if (!label) issue([...path, 'label'], `${who}: a label is required`);
      else if ([...label].length > MENU_MAX_LABEL) {
        issue([...path, 'label'], `${who}: a label has at most ${MENU_MAX_LABEL} characters, this one has ${[...label].length}`);
      }
      const id = clean(e.id);
      if (!id) issue([...path, 'id'], `${who}: an id is required`);
      else if (ids.has(id)) issue([...path, 'id'], `${who}: id "${id}" is also used by ${ids.get(id)}; ids must be unique in the menu`);
      else ids.set(id, who);
      const link = clean(e.link);
      if (link && !isValidLink(link)) {
        issue([...path, 'link'], `${who}: "${link}" is not a link the site allows (${LINK_FORMS})`);
      }
    };

    if (menu.length > MENU_MAX_TOP) issue([], `the menu has ${menu.length} top-level items; at most ${MENU_MAX_TOP}`);
    const total = menu.reduce((n, e) => n + 1 + (e.children?.length ?? 0), 0);
    if (total > MENU_MAX_ITEMS) issue([], `the menu has ${total} items in all; at most ${MENU_MAX_ITEMS}`);

    menu.forEach((top, i) => {
      const who = name(top, i + 1);
      check(top, [i], who);
      const children = top.children ?? [];
      if (!clean(top.link) && children.length === 0) {
        issue([i, 'link'], `${who} has no link and no submenu items: give it a link, or at least one submenu item`);
      }
      if (children.length > MENU_MAX_CHILDREN) {
        issue([i, 'children'], `${who} has ${children.length} submenu items; at most ${MENU_MAX_CHILDREN}`);
      }
      const parent = clean(top.label) ? `"${clean(top.label)}"` : `item ${i + 1}`;
      children.forEach((child, j) => {
        const path = [i, 'children', j];
        const childWho = name(child, j + 1, parent);
        check(child, path, childWho);
        if (!clean(child.link)) {
          issue([...path, 'link'], `${childWho} needs a link: only a top-level item with a submenu can go without one`);
        }
        const nested = child.children;
        if (nested != null && !(Array.isArray(nested) && nested.length === 0)) {
          issue([...path, 'children'], `${childWho} has its own submenu: the menu has two levels only`);
        }
      });
    });
  })
  .transform((menu): MenuItem[] | null => {
    if (!menu?.length) return null;
    const item = (e: MenuEntry, children: MenuItem[]): MenuItem => ({
      id: clean(e.id)!,
      label: clean(e.label)!,
      link: clean(e.link),
      children,
    });
    return menu.map((top) => item(top, (top.children ?? []).map((c) => item(c, []))));
  });

const labelKeys = {
  class_eyebrow: 'classEyebrow',
  class_about_heading: 'classAboutHeading',
  class_included_heading: 'classIncludedHeading',
  class_bring_heading: 'classBringHeading',
  class_policy_heading: 'classPolicyHeading',
  book_button: 'bookButton',
  waitlist_button: 'waitlistButton',
  waitlist_note: 'waitlistNote',
  sold_out: 'soldOut',
  eventbrite_note: 'eventbriteNote',
  not_found_text: 'notFoundText',
} as const satisfies Record<string, keyof Labels>;

/** `labels` (§4.3): every key optional; null or missing = the default. Unknown keys are ignored. */
export const labelsSchema = z
  .object(Object.fromEntries(Object.keys(labelKeys).map((k) => [k, text])) as Record<keyof typeof labelKeys, typeof text>)
  .nullish()
  .transform((raw): Labels => {
    const out = { ...DEFAULT_LABELS };
    for (const [key, prop] of Object.entries(labelKeys) as [keyof typeof labelKeys, keyof Labels][]) {
      const v = raw?.[key];
      if (v) out[prop] = v;
    }
    return out;
  });

// ---------------------------------------------------------------------------
// From the suite's pages to what the components render
// ---------------------------------------------------------------------------

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Gives every section its id attribute: its own anchor, else the type's default (made unique). */
function assignAnchors(sections: Section[], isHome: boolean): Section[] {
  const taken = new Set(sections.map((s) => s.anchor).filter((a): a is string => Boolean(a)));
  return sections.map((s) => {
    if (s.anchor) return s;
    let base = DEFAULT_ANCHOR[s.type] ?? null;
    // A home section in the header needs somewhere to link to.
    if (!base && isHome && s.navLabel) base = slugify(s.navLabel).replace(/^[^a-z]+/, '').slice(0, 40) || 'section';
    if (!base) return s;
    let anchor = base;
    for (let n = 2; taken.has(anchor); n++) anchor = `${base}-${n}`;
    taken.add(anchor);
    return { ...s, anchor };
  });
}

export interface Resolvers {
  photo: (p: SuitePhoto, alt: string) => import('./types').ImageRef;
  pieceById: (id: string) => PortfolioItem | undefined;
  heroPiece: PortfolioItem | null;
  displayName: string;
}

function toSection(s: SuiteSection, r: Resolvers): Section {
  const base = { id: s.id, theme: s.theme ?? DEFAULT_THEME[s.type], anchor: s.anchor, navLabel: s.nav_label };
  switch (s.type) {
    case 'hero': {
      if (s.photo) {
        return {
          ...base, type: 'hero', heading: s.heading, body: s.body, button: s.button ?? null,
          image: r.photo(s.photo, s.alt ?? s.caption ?? ''),
          caption: s.caption ? { title: s.caption, meta: null } : null,
          pieceId: null,
        };
      }
      const piece = (s.piece_id ? r.pieceById(s.piece_id) : undefined) ?? r.heroPiece;
      return {
        ...base, type: 'hero', heading: s.heading, body: s.body, button: s.button ?? null,
        image: piece?.image ?? null,
        caption: piece ? { title: piece.title, meta: piece.year != null ? String(piece.year) : null } : null,
        pieceId: piece?.id ?? null,
      };
    }
    case 'classes':
      return {
        ...base, type: 'classes', heading: s.heading, emptyText: s.empty_text,
        layout: s.layout, limit: s.limit, button: s.button, classTypes: s.class_types,
      };
    case 'work':
      return {
        ...base, type: 'work', heading: s.heading, showCount: s.show_count,
        items: s.piece_ids ? s.piece_ids.map((id) => r.pieceById(id)).filter((p): p is PortfolioItem => Boolean(p)) : null,
        categoryId: s.piece_ids ? null : s.category_id,
        limit: s.limit, showFilter: s.show_filter, button: s.button,
      };
    case 'about':
      return {
        ...base, type: 'about', heading: s.heading, body: s.body,
        image: s.photo ? r.photo(s.photo, s.alt ?? `Portrait of ${r.displayName}`) : null,
      };
    case 'newsletter':
      return { ...base, type: 'newsletter', heading: s.heading, body: s.body, buttonLabel: s.button_label };
    case 'text':
      return { ...base, type: 'text', heading: s.heading, body: s.body };
    case 'text_photo':
      return {
        ...base, type: 'text_photo', heading: s.heading, body: s.body, photoSide: s.photo_side, button: s.button ?? null,
        image: r.photo(s.photo, s.alt ?? s.heading ?? ''),
      };
    case 'gallery':
      return {
        ...base, type: 'gallery', heading: s.heading,
        photos: s.photos.map((p) => ({ image: r.photo(p.photo, p.alt ?? p.caption ?? ''), caption: p.caption })),
      };
    case 'quote':
      return { ...base, type: 'quote', text: s.text, attribution: s.attribution };
    case 'faq':
      return { ...base, type: 'faq', heading: s.heading, items: s.items };
    case 'button':
      return { ...base, type: 'button', heading: s.heading, body: s.body, button: s.button };
  }
}

export function toPages(pages: SuitePage[], r: Resolvers): Page[] {
  return pages.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    inNav: p.slug !== '' && p.in_nav,
    navLabel: p.nav_label,
    seoTitle: p.seo_title,
    seoDescription: p.seo_description,
    sections: assignAnchors(
      p.sections.map((s) => toSection(s, r)).map((s) => (p.slug === '' ? s : { ...s, navLabel: null })),
      p.slug === '',
    ),
  }));
}

/** §4.4: the home page for schema 1 and the CMS files, laid out as the site always was. */
export function defaultHomePage(opts: {
  intro: string | null;
  bio: string | null;
  aboutPhoto: import('./types').ImageRef | null;
  heroPiece: PortfolioItem | null;
}): Page {
  const { intro, bio, aboutPhoto, heroPiece } = opts;
  const sections: Section[] = [
    {
      id: 'hero', type: 'hero', theme: 'indigo', anchor: null, navLabel: null, heading: null, body: intro, button: 'auto',
      image: heroPiece?.image ?? null,
      caption: heroPiece ? { title: heroPiece.title, meta: heroPiece.year != null ? String(heroPiece.year) : null } : null,
      pieceId: heroPiece?.id ?? null,
    },
    {
      id: 'classes', type: 'classes', theme: 'marigold', anchor: 'classes', navLabel: 'Classes', heading: null, emptyText: null,
      layout: 'rows', limit: null, button: null, classTypes: null,
    },
    {
      id: 'work', type: 'work', theme: 'bone', anchor: 'work', navLabel: 'Work', heading: null, items: null, showCount: true,
      categoryId: null, limit: null, showFilter: false, button: null,
    },
    { id: 'about', type: 'about', theme: 'indigo', anchor: 'about', navLabel: 'About', heading: null, body: bio, image: aboutPhoto },
    { id: 'newsletter', type: 'newsletter', theme: 'indigo', anchor: 'news', navLabel: 'Newsletter', heading: null, body: null, buttonLabel: null },
  ];
  return { id: 'home', slug: '', title: 'Home', inNav: false, navLabel: null, seoTitle: null, seoDescription: null, sections };
}

/**
 * Where a section lives, as a link from `fromSlug`'s page: "#a" on the same page, else
 * "/slug#a" ("/#a" for home). `fromSlug` null = from a page that isn't a content page.
 */
export function sectionHref(pages: Page[], type: SectionType, fromSlug: string | null): string | null {
  for (const p of pages) {
    const s = p.sections.find((x) => x.type === type);
    if (s?.anchor) return p.slug === fromSlug ? `#${s.anchor}` : `/${p.slug}#${s.anchor}`;
  }
  return null;
}

/**
 * Where `/classes` goes (§4.1, §4.7): the `classes` page when there is one, else the first
 * classes section (as a link from `fromSlug`'s page), else null.
 */
export function classesHref(pages: Page[], fromSlug: string | null): string | null {
  if (pages.some((p) => p.slug === CLASSES_PAGE)) return `/${CLASSES_PAGE}`;
  return sectionHref(pages, 'classes', fromSlug);
}

/** A Button link as an href. `/classes` goes to the classes page, else wherever the classes section is. */
export function buttonHref(b: ButtonLink, pages: Page[], fromSlug: string): string {
  if (b.link === '/classes') return classesHref(pages, fromSlug) ?? '/';
  return b.link;
}

// ---------------------------------------------------------------------------
// Work categories (§4.7)
// ---------------------------------------------------------------------------

/** The work section with category links (at most one on the site) and its page. */
export function filterSection(pages: Page[]): { page: Page; section: SectionOf<'work'> } | null {
  for (const page of pages) {
    if (page.slug === '' || page.slug === CLASSES_PAGE) continue;
    const section = page.sections.find((s): s is SectionOf<'work'> => s.type === 'work' && s.showFilter);
    if (section) return { page, section };
  }
  return null;
}

/** Categories with at least one visible piece, in her order: the ones that get a page and a link. */
export function categoriesWithPieces(categories: PieceCategory[], portfolio: PortfolioItem[]): PieceCategory[] {
  return categories.filter((c) => portfolio.some((p) => p.categoryIds.includes(c.id)));
}

/**
 * The pieces a work section shows (§4.1, §4.7): `piece_ids` if set; else every visible piece
 * (less the one in this page's hero), narrowed to `category_id`; then `limit`. On a category
 * page (`picked`), the section with the category links shows that category instead.
 */
export function workItems(
  s: SectionOf<'work'>,
  portfolio: PortfolioItem[],
  heroPieceId: string | null,
  picked: PieceCategory | null = null,
): PortfolioItem[] {
  const allButHero = portfolio.filter((p) => p.id !== heroPieceId);
  const auto = allButHero.length > 0 ? allButHero : portfolio;
  let items: PortfolioItem[];
  if (picked && s.showFilter) items = auto.filter((p) => p.categoryIds.includes(picked.id));
  else if (s.items) items = s.items;
  else if (s.categoryId) items = auto.filter((p) => p.categoryIds.includes(s.categoryId!));
  else items = auto;
  return s.limit ? items.slice(0, s.limit) : items;
}

/**
 * Header items (§4.2). Schema 1 keeps today's order (Work, Classes, About, Newsletter);
 * schema 2 lists home sections with a nav_label in page order, then pages with in_nav.
 */
export function navItems(pages: Page[], schema: 1 | 2, onHome: boolean): NavItem[] {
  const home = pages[0];
  const base = onHome ? '' : '/';
  const sectionItems = home.sections
    .filter((s) => s.navLabel && s.anchor)
    .map((s) => ({ key: s.anchor!, label: s.navLabel!, href: `${base}#${s.anchor}` }));
  if (schema === 1) {
    const order = ['work', 'classes', 'about', 'news'];
    return order.map((k) => sectionItems.find((i) => i.key === k)).filter((i): i is NavItem => Boolean(i));
  }
  const pageItems = pages
    .filter((p) => p.slug !== '' && p.inNav)
    .map((p) => ({ key: `page:${p.slug}`, label: p.navLabel ?? p.title, href: `/${p.slug}` }));
  return [...sectionItems, ...pageItems];
}

/**
 * The page a header is shown on, for marking the current menu item. A category page
 * (§4.7) is its parent page with `category` set.
 */
export type MenuHere =
  | { kind: 'home' }
  | { kind: 'page'; slug: string; category?: string }
  | { kind: 'class' }
  | { kind: 'other' };

/** Where an internal menu link goes: a page ("" = home), maybe a category page under it, and maybe an anchor. */
interface MenuTarget {
  page: string;
  anchor: string | null;
  category?: string;
}

/**
 * A menu link's target. `/classes` goes to wherever the classes section is (as on a Button).
 * A bare `#anchor` means a home section: the header is on every page, so "this page" would
 * change from page to page. null = https: or mailto:.
 */
function menuTarget(link: string, pages: Page[]): MenuTarget | null {
  if (link.startsWith('https://') || link.startsWith('mailto:')) return null;
  if (link === '/classes') {
    if (pages.some((p) => p.slug === CLASSES_PAGE)) return { page: CLASSES_PAGE, anchor: null };
    for (const p of pages) {
      const s = p.sections.find((x) => x.type === 'classes');
      if (s?.anchor) return { page: p.slug, anchor: s.anchor };
    }
    return { page: '', anchor: null };
  }
  const cat = /^\/([^#/]+)\/([^#/]+)$/.exec(link);
  if (cat) return { page: cat[1], anchor: null, category: cat[2] };
  const m = /^(?:\/([^#]*))?(?:#(.*))?$/.exec(link);
  return { page: m?.[1] ?? '', anchor: m?.[2] || null };
}

function targetHref(t: MenuTarget, onHome: boolean): string {
  if (t.page === '') return t.anchor ? `${onHome ? '' : '/'}#${t.anchor}` : '/';
  if (t.category) return `/${t.page}/${t.category}`;
  return `/${t.page}${t.anchor ? `#${t.anchor}` : ''}`;
}

/**
 * The menu (§4.6) as the header shows it on `here`: hrefs, keys for the scroll-spy and
 * which items are current. On a page, its own item is current (else an item leading to an
 * anchor on it); on a class page, the item leading to the classes page or section; on home,
 * the item for `/` until the scroll-spy marks the section in view. A category page (§4.7)
 * counts as its parent page; an item for that category itself is marked too. A parent of a
 * current submenu item is marked too.
 */
export function resolveMenu(menu: MenuItem[], pages: Page[], here: MenuHere): ResolvedMenuItem[] {
  const classesTarget = menuTarget('/classes', pages)!;
  const onHome = here.kind === 'home';
  const targets = new Map<MenuItem, MenuTarget | null>();
  const all = menu.flatMap((i) => [i, ...i.children]);
  for (const i of all) targets.set(i, i.link ? menuTarget(i.link, pages) : null);
  const hereSlug = here.kind === 'page' ? here.slug : null;
  const hereCategory = here.kind === 'page' ? (here.category ?? null) : null;
  const isPage = (t: MenuTarget | null | undefined) => !!t && !t.anchor && !t.category;
  const exactHere = hereSlug !== null && all.some((i) => targets.get(i)?.page === hereSlug && isPage(targets.get(i)));
  const exactCategory =
    hereCategory !== null && all.some((i) => targets.get(i)?.page === hereSlug && targets.get(i)?.category === hereCategory);

  const one = (i: MenuItem): ResolvedMenuItem => {
    const t = targets.get(i) ?? null;
    let current = false;
    let currentPage = false;
    if (t) {
      if (here.kind === 'home') currentPage = current = t.page === '' && !t.anchor;
      else if (here.kind === 'page' && t.page === here.slug) {
        if (t.category) {
          // An item for a category page: the page shown if it's this category.
          currentPage = current = t.category === hereCategory;
        } else {
          // On a category page, the parent page's item is aria-current only if no item is for the category itself.
          currentPage = !t.anchor && !(hereCategory !== null && exactCategory);
          current = !t.anchor || !exactHere;
        }
      } else if (here.kind === 'class') {
        current =
          i.link === '/classes' ||
          (t.page === classesTarget.page && t.anchor === classesTarget.anchor && (!!t.anchor || (classesTarget.page === CLASSES_PAGE && !t.category)));
      }
    }
    const children = i.children.map(one);
    return {
      id: i.id,
      label: i.label,
      href: !i.link ? null : t ? targetHref(t, onHome) : i.link,
      external: !!i.link?.startsWith('https://'),
      key: t ? (t.page === '' && t.anchor ? t.anchor : `page:${t.page}`) : null,
      current,
      currentPage,
      childCurrent: children.some((c) => c.current),
      children,
    };
  };
  return menu.map(one);
}
