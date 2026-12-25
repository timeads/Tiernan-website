/**
 * Content schema 2: pages, sections and labels (DATA_CONTRACT.md §4). The zod schemas here
 * check every rule of §4.1; content.ts runs them on the suite's answer, so anything the
 * contract forbids fails the build. Also the per-type defaults, the §4.4 home page for
 * schema 1 and the CMS files, and the header nav (§4.2).
 */
import { z } from 'astro/zod';
import type { ButtonLink, Labels, NavItem, Page, PortfolioItem, Section, SectionType, Theme } from './types';

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
export const ANCHOR_RE = /^[a-z][a-z0-9-]{0,39}$/;
export const RESERVED_SLUGS = new Set([
  'classes', 'api', 'assets', '_astro', 'admin', '404', 'robots', 'sitemap', 'site-version', 'content-export', 'preview',
]);
export const MAX_PAGES = 20;
export const MAX_SECTIONS = 30;

/**
 * A Button link (§4.1): https://…, mailto:…, /, /<slug>, #<anchor>, /<slug>#<anchor>,
 * /#<anchor> or /classes. Format only: a link to a page or anchor that doesn't exist is not
 * checked here (the suite owns that; a dangling link is a broken link, not a broken build).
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
    error: (i) => `"${String(i.input)}" is not a link the site allows (https://…, mailto:…, /page, #anchor, /page#anchor or /classes)`,
  }),
});

const common = {
  id: required('Section id'),
  theme: z.enum(['indigo', 'marigold', 'bone']).nullish().transform((v) => v ?? null),
  anchor: text.refine((a) => a === null || ANCHOR_RE.test(a), 'anchor must match ^[a-z][a-z0-9-]{0,39}$'),
  nav_label: text,
};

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
  z.object({ ...common, type: z.literal('classes'), heading: text, empty_text: text }),
  z.object({
    ...common,
    type: z.literal('work'),
    heading: text,
    piece_ids: z.array(z.string()).nullish(),
    show_count: z.boolean().nullish().transform((v) => v !== false),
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
    for (const type of ['classes', 'newsletter'] as const) {
      const n = pages.reduce((sum, p) => sum + p.sections.filter((s) => s.type === type).length, 0);
      if (n > 1) ctx.addIssue({ code: 'custom', message: `at most one "${type}" section on the site, got ${n}` });
    }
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
      return { ...base, type: 'classes', heading: s.heading, emptyText: s.empty_text };
    case 'work':
      return {
        ...base, type: 'work', heading: s.heading, showCount: s.show_count,
        items: s.piece_ids ? s.piece_ids.map((id) => r.pieceById(id)).filter((p): p is PortfolioItem => Boolean(p)) : null,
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
    { id: 'classes', type: 'classes', theme: 'marigold', anchor: 'classes', navLabel: 'Classes', heading: null, emptyText: null },
    { id: 'work', type: 'work', theme: 'bone', anchor: 'work', navLabel: 'Work', heading: null, items: null, showCount: true },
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

/** A Button link as an href. `/classes` goes to wherever the classes section is. */
export function buttonHref(b: ButtonLink, pages: Page[], fromSlug: string): string {
  if (b.link === '/classes') return sectionHref(pages, 'classes', fromSlug) ?? '/';
  return b.link;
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
