import type { ImageMetadata } from 'astro';

/** An image ready for <Picture>: a file in src/assets/uploads, or a photo URL from the suite, with its size. */
export interface ImageRef {
  src: ImageMetadata | string;
  width: number;
  height: number;
  alt: string;
}

export interface SiteSettings {
  displayName: string;
  tagline: string | null;
  intro: string | null;
  bio: string | null;
  aboutPhoto: ImageRef | null;
  instagramUrl: string | null;
  contactEmail: string | null;
  cancellationPolicy: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  /** One short line in the footer (schema 2). */
  footerNote: string | null;
}

export type SizeLabel = 'tall' | 'across' | 'wide';

export interface PortfolioItem {
  /** Slug made from the title, unique on the site. */
  id: string;
  /** The suite's id for the piece (schema 2 sections refer to it); null for the CMS files. */
  pieceId: string | null;
  title: string;
  year: number | null;
  sizeValue: number | null;
  sizeLabel: SizeLabel;
  materials: string | null;
  hero: boolean;
  image: ImageRef;
  /** Ids of the categories it is in (§4.7); empty for the CMS files. */
  categoryIds: string[];
}

/** A work category (`piece_categories`, DATA_CONTRACT.md §4.7). */
export interface PieceCategory {
  id: string;
  /** Its address under the page with the category links: /<page slug>/<slug>. */
  slug: string;
  name: string;
  description: string | null;
}

/** Derived from seats_left, bookings_closed and the start time; same rules on the site and in the browser. */
export type ClassStatus = 'open' | 'low' | 'sold_out' | 'closed' | 'past';

export interface UpcomingClass {
  sessionId: string;
  /** Page slug: {service-slug}-{yyyy-mm-dd ET}, unique across the site. */
  slug: string;
  serviceSlug: string;
  title: string;
  description: string | null;
  /** Short line under the title on the home page (from the CMS class extras). */
  summary: string | null;
  whatsIncluded: string | null;
  whatToBring: string | null;
  startsAt: Date;
  endsAt: Date | null;
  location: string | null;
  priceCents: number;
  currency: string;
  capacity: number;
  seatsLeft: number;
  status: ClassStatus;
  image: ImageRef | null;
  /** More photos of the class (class extras `photos`, §4.7), after `image`. */
  photos: ImageRef[];
  eventbriteUrl: string | null;
}

// ---------------------------------------------------------------------------
// Pages and sections (DATA_CONTRACT.md §4), after validation
// ---------------------------------------------------------------------------

export type Theme = 'indigo' | 'marigold' | 'bone';

export interface ButtonLink {
  label: string;
  /** As sent: https://…, mailto:…, /, /<slug>, #<anchor>, /<slug>#<anchor>, /#<anchor>, /classes or /<slug>/<category slug>. */
  link: string;
}

interface SectionBase {
  id: string;
  theme: Theme;
  /** The section's id attribute: its anchor, the type's default, or null. Unique on the page. */
  anchor: string | null;
  /** Header words (home page only). */
  navLabel: string | null;
}

export interface Caption {
  title: string;
  /** Right-hand part of the caption (a piece's year). */
  meta: string | null;
}

export type Section = SectionBase &
  (
    | {
        type: 'hero';
        heading: string | null;
        body: string | null;
        /** `auto` = today's schema-1 button: "See upcoming classes" (or "Classes") to the classes section. */
        button: ButtonLink | 'auto' | null;
        image: ImageRef | null;
        caption: Caption | null;
        /** The piece shown, so an automatic work grid on the same page can leave it out. */
        pieceId: string | null;
      }
    | {
        type: 'classes';
        heading: string | null;
        emptyText: string | null;
        /** §4.7: `rows`, one row per date (as always), or `cards`, one card per class type. */
        layout: 'rows' | 'cards';
        /** Rows: how many dates. Cards: how many class types. null = all. */
        limit: number | null;
        /** Shown under the list. */
        button: ButtonLink | null;
        /** §4.8: only dates of these class types (service slugs); null = every class, [] = none. */
        classTypes: string[] | null;
      }
    | {
        type: 'work';
        heading: string | null;
        /** From `piece_ids`; null = every visible piece (less the hero's). */
        items: PortfolioItem[] | null;
        showCount: boolean;
        /** §4.7: only pieces in this category (null when `piece_ids` is set). */
        categoryId: string | null;
        /** How many pieces, after the above. null = all. */
        limit: number | null;
        /** Category links above the grid, and a page per category. */
        showFilter: boolean;
        /** Shown under the grid. */
        button: ButtonLink | null;
      }
    | { type: 'about'; heading: string | null; body: string | null; image: ImageRef | null }
    | { type: 'newsletter'; heading: string | null; body: string | null; buttonLabel: string | null }
    | { type: 'text'; heading: string | null; body: string }
    | {
        type: 'text_photo';
        heading: string | null;
        body: string;
        image: ImageRef;
        photoSide: 'left' | 'right';
        button: ButtonLink | null;
      }
    | { type: 'gallery'; heading: string | null; photos: { image: ImageRef; caption: string | null }[] }
    | { type: 'quote'; text: string; attribution: string | null }
    | { type: 'faq'; heading: string | null; items: { question: string; answer: string }[] }
    | { type: 'button'; heading: string | null; body: string | null; button: ButtonLink }
  );

export type SectionType = Section['type'];
export type SectionOf<T extends SectionType> = Extract<Section, { type: T }>;

export interface Page {
  id: string;
  /** "" = home. */
  slug: string;
  title: string;
  inNav: boolean;
  navLabel: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  sections: Section[];
}

/** Site-wide words (§4.3), defaults filled in. */
export interface Labels {
  classEyebrow: string;
  classAboutHeading: string;
  classIncludedHeading: string;
  classBringHeading: string;
  classPolicyHeading: string;
  bookButton: string;
  waitlistButton: string;
  waitlistNote: string;
  soldOut: string;
  eventbriteNote: string;
  notFoundText: string;
}

/** A `menu` item (§4.6), after validation. Submenu items have no children and always a link. */
export interface MenuItem {
  id: string;
  label: string;
  /** A Button link (§4.1); null only on a top-level item with children. */
  link: string | null;
  children: MenuItem[];
}

/** A menu item ready for the header: its href worked out for the page it's shown on. */
export interface ResolvedMenuItem {
  id: string;
  label: string;
  /** null = a heading that only opens its submenu. */
  href: string | null;
  /** `https:` to another site (rel="noopener"). */
  external: boolean;
  /** For the scroll-spy and the pink mark: a home section's anchor, `page:<slug>` ("page:" = home), or null (https:, mailto:). */
  key: string | null;
  /** This item is the page shown, or leads to it (pink). */
  current: boolean;
  /** Its link is the page shown, exactly (aria-current="page"). */
  currentPage: boolean;
  /** One of its submenu items is current: marked too. */
  childCurrent: boolean;
  children: ResolvedMenuItem[];
}

export interface NavItem {
  /** Section anchor on home, or `page:<slug>`. */
  key: string;
  label: string;
  href: string;
}
