/**
 * Site content: pieces, site text and per-class extras. Two sources
 * (DATA_CONTRACT.md), picked by CONTENT_SOURCE in config.ts:
 *  - `files`: JSON in src/content and photos in src/assets/uploads, edited in
 *    Pages CMS (.pages.yml) (§1).
 *  - `suite`: the Website tool in Maker Business Suite, published or, on a
 *    preview build, the draft (§3).
 * Both are validated here; anything malformed fails the build, so a bad save
 * never replaces the live site. Pages and sections (schema 2, §4) are checked by the
 * schemas in pages.ts; schema 1 and the files get the §4.4 home page.
 *
 * Pages call getContent(Astro.locals). A static build reads the content once; the live
 * preview server (LIVE_PREVIEW, §4.5) reads it on every request, shared within the request.
 */
import type { ImageMetadata } from 'astro';
import { z } from 'astro/zod';
import siteJson from '../content/site.json';
import portfolioJson from '../content/portfolio.json';
import classesJson from '../content/classes.json';
import { contentEndpoint, contentSource, livePreview } from './config';
import {
  categoriesSchema, defaultHomePage, labelsSchema, menuSchema, pagesSchema, slugify, suitePhoto, toPages, DEFAULT_LABELS,
  EXTRA_PHOTOS_MAX, type SuitePage,
} from './pages';
import type { ImageRef, Labels, MenuItem, Page, PieceCategory, PortfolioItem, SiteSettings } from './types';

/** A photo before it has alt text: a file in this repo, or a URL from the suite. */
interface Photo {
  src: ImageMetadata | string;
  width: number;
  height: number;
}

/** Content as both sources hand it over, before the site derives anything from it. */
interface RawContent {
  /** Published version from the suite, `draft-<revision>` for a draft, 0 for the files. */
  version: number | string;
  draft: boolean;
  /** 2 when the answer has pages (§4); 1 for §3.1 answers and the files. */
  schema: 1 | 2;
  pages: SuitePage[] | null;
  /** §4.6; null = the automatic header. Never set by the files. */
  menu: MenuItem[] | null;
  labels: Labels;
  site: {
    display_name: string;
    tagline: string | null;
    intro: string | null;
    bio: string | null;
    about_photo: Photo | null;
    instagram_url: string | null;
    contact_email: string | null;
    cancellation_policy: string | null;
    seo_title: string | null;
    seo_description: string | null;
    footer_note: string | null;
  };
  /** Visible pieces only, in site order. */
  pieces: {
    /** The suite's id (sections refer to pieces by it); null for the files. */
    id: string | null;
    title: string;
    photo: Photo;
    alt: string | null;
    year: number | null;
    size: number | null;
    size_label: 'tall' | 'across' | 'wide';
    materials: string | null;
    hero: boolean;
    /** §4.7; empty for the files. */
    category_ids: string[];
  }[];
  /** Work categories (§4.7), in her order. Never set by the files. */
  categories: PieceCategory[];
  extras: {
    service: string;
    photo: Photo | null;
    /** More photos (§4.7); never set by the files. */
    photos: { photo: Photo; alt: string | null }[];
    summary: string | null;
    whats_included: string | null;
    what_to_bring: string | null;
  }[];
}

const text = z
  .string()
  .nullish()
  .transform((s) => (s && s.trim() ? s.trim() : null));
const num = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => (v === null || v === undefined || v === '' ? null : Number(v)))
  .refine((v) => v === null || Number.isFinite(v), 'must be a number');
const sizeLabel = z
  .enum(['tall', 'across', 'wide'])
  .nullish()
  .transform((v) => v ?? 'tall');

function parse<T extends z.ZodType>(schema: T, value: unknown, where: string): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n');
    throw new Error(`[content] ${where} is not valid:\n${issues}`);
  }
  return result.data;
}

// ---------------------------------------------------------------------------
// Source 1: the CMS files in this repo (§1)
// ---------------------------------------------------------------------------

const uploads = import.meta.glob<{ default: ImageMetadata }>('/src/assets/uploads/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true,
});

/** Pages CMS writes "/src/assets/uploads/name.jpg"; older or hand edits may drop the leading slash. */
function upload(path: string, where: string): Photo {
  const key = `/${path.replace(/^\/+/, '')}`;
  const meta = uploads[key]?.default;
  if (!meta) throw new Error(`[content] ${where}: photo "${path}" is not in src/assets/uploads.`);
  return { src: meta, width: meta.width, height: meta.height };
}

/** A photo from src/assets/uploads with its alt text (used by the sample classes too). */
export function image(path: string, alt: string, where: string): ImageRef {
  return { ...upload(path, where), alt };
}

const fileSiteSchema = z.object({
  display_name: z.string().trim().min(1, 'Name is required'),
  tagline: text,
  intro: text,
  bio: text,
  about_photo: text,
  instagram_url: text,
  contact_email: text,
  cancellation_policy: text,
  seo_title: text,
  seo_description: text,
});

const filePieceSchema = z.object({
  title: z.string().trim().min(1, 'Every piece needs a title'),
  image: z.string().trim().min(1, 'Every piece needs a photo'),
  year: num,
  size: num,
  size_label: sizeLabel,
  materials: text,
  alt: text,
  hero: z.boolean().nullish().transform(Boolean),
  visible: z.boolean().nullish().transform((v) => v !== false),
});

const fileExtraSchema = z.object({
  service: z.string().trim().min(1),
  image: text,
  summary: text,
  whats_included: text,
  what_to_bring: text,
});

function fromFiles(): RawContent {
  const site = parse(fileSiteSchema, siteJson, 'src/content/site.json');
  const pieces = parse(z.object({ pieces: z.array(filePieceSchema).default([]) }), portfolioJson, 'src/content/portfolio.json').pieces;
  const extras = parse(z.object({ classes: z.array(fileExtraSchema).default([]) }), classesJson, 'src/content/classes.json').classes;
  return {
    version: 0,
    draft: false,
    schema: 1,
    pages: null,
    menu: null,
    labels: DEFAULT_LABELS,
    site: { ...site, footer_note: null, about_photo: site.about_photo ? upload(site.about_photo, 'site.json about_photo') : null },
    pieces: pieces
      .filter((p) => p.visible)
      .map(({ image, visible: _visible, ...p }) => ({
        ...p, id: null, category_ids: [], photo: upload(image, `portfolio.json "${p.title}"`),
      })),
    categories: [],
    extras: extras.map(({ image, ...e }) => ({ ...e, photos: [], photo: image ? upload(image, `classes.json "${e.service}"`) : null })),
  };
}

// ---------------------------------------------------------------------------
// Source 2: the suite's Website tool (§3.1, §3.2)
// ---------------------------------------------------------------------------

const suiteContentSchema = z.discriminatedUnion('found', [
  z
    .object({
    found: z.literal(true),
    version: z.number().int().nonnegative(),
    draft: z.boolean(),
    draft_revision: z.number().int().nonnegative().nullish(),
    schema: z.number().int().nullish(),
    pages: pagesSchema.nullish(),
    menu: menuSchema,
    labels: labelsSchema,
    site: z.object({
      display_name: z.string().trim().min(1, 'Name is required'),
      tagline: text,
      intro: text,
      bio: text,
      about_photo: suitePhoto.nullish(),
      instagram_url: text,
      contact_email: text,
      cancellation_policy: text,
      seo_title: text,
      seo_description: text,
      footer_note: text,
    }),
    pieces: z.array(
      z.object({
        id: text,
        title: z.string().trim().min(1, 'Every piece needs a title'),
        photo: suitePhoto,
        alt: text,
        year: num,
        size: num,
        size_label: sizeLabel,
        materials: text,
        hero: z.boolean().nullish().transform(Boolean),
        category_ids: z.array(z.string(), { error: 'category_ids must be a list of category ids' }).nullish().transform((v) => v ?? []),
      }),
    ),
    piece_categories: categoriesSchema,
    class_extras: z.array(
      z.object({
        service: z.string().trim().min(1),
        photo: suitePhoto.nullish(),
        photos: z
          .array(z.object({ photo: suitePhoto, alt: text }))
          .max(EXTRA_PHOTOS_MAX, `a class has at most ${EXTRA_PHOTOS_MAX} more photos`)
          .nullish()
          .transform((v) => v ?? []),
        summary: text,
        whats_included: text,
        what_to_bring: text,
      }),
    ),
  })
    .superRefine((d, ctx) => {
      // §4: pages make it schema 2. Anything else this site doesn't know how to show fails.
      if (d.pages && d.schema !== 2) ctx.addIssue({ code: 'custom', path: ['schema'], message: `pages need "schema": 2, got ${d.schema}` });
      if (!d.pages && d.schema != null && d.schema !== 1) {
        ctx.addIssue({ code: 'custom', path: ['pages'], message: `"schema": ${d.schema} needs pages` });
      }
      // §4.7: every category a piece or a work section names must be one of piece_categories.
      const known = new Set(d.piece_categories.map((c) => c.id));
      d.pieces.forEach((p, i) =>
        p.category_ids.forEach((id, j) => {
          if (!known.has(id)) {
            ctx.addIssue({
              code: 'custom', path: ['pieces', i, 'category_ids', j],
              message: `piece "${p.title}" is in category "${id}", which is not one of piece_categories`,
            });
          }
        }),
      );
      d.pages?.forEach((p, i) =>
        p.sections.forEach((s, j) => {
          if (s.type === 'work' && s.category_id && !s.piece_ids && !known.has(s.category_id)) {
            ctx.addIssue({
              code: 'custom', path: ['pages', i, 'sections', j, 'category_id'],
              message: `a work section on ${p.slug === '' ? 'the home page' : `page "${p.slug}"`} shows category "${s.category_id}", which is not one of piece_categories`,
            });
          }
        }),
      );
    }),
  z.object({ found: z.literal(false) }),
]);

const fromUrl = (p: z.infer<typeof suitePhoto>): Photo => ({ src: p.url, width: p.width, height: p.height });

async function fromSuite(): Promise<RawContent> {
  const url = contentEndpoint();
  // Never print the draft token.
  const shown = url.replace(/([?&]draft=)[^&]*/, '$1…');
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch (err) {
    throw new Error(`[content] Could not reach the booking app at ${shown}: ${(err as Error).message}`);
  }
  if (!res.ok) throw new Error(`[content] ${shown} answered ${res.status}.`);
  const data = parse(suiteContentSchema, await res.json(), shown);
  if (!data.found) {
    throw new Error(
      `[content] The booking app has no published website content for this workspace (or its Website tool is off). ` +
        'Publish from the Website tool first, or set CONTENT_SOURCE=files.',
    );
  }
  if (data.draft && data.draft_revision == null) {
    throw new Error(`[content] ${shown} sent a draft without draft_revision.`);
  }
  return {
    version: data.draft ? `draft-${data.draft_revision}` : data.version,
    draft: data.draft,
    schema: data.pages ? 2 : 1,
    pages: data.pages ?? null,
    menu: data.menu,
    labels: data.labels,
    site: { ...data.site, about_photo: data.site.about_photo ? fromUrl(data.site.about_photo) : null },
    pieces: data.pieces.map(({ photo, ...p }) => ({ ...p, photo: fromUrl(photo) })),
    categories: data.piece_categories,
    extras: data.class_extras.map(({ photo, photos, ...e }) => ({
      ...e,
      photo: photo ? fromUrl(photo) : null,
      photos: photos.map((x) => ({ photo: fromUrl(x.photo), alt: x.alt })),
    })),
  };
}

// ---------------------------------------------------------------------------
// What the pages use
// ---------------------------------------------------------------------------

export interface ClassExtras {
  image: ImageRef | null;
  /** More photos, after `image` (§4.7). */
  photos: ImageRef[];
  summary: string | null;
  whatsIncluded: string | null;
  whatToBring: string | null;
}

export interface Content {
  /** 1: §3.1 or the files, laid out as the §4.4 home page. 2: pages and sections (§4). */
  schema: 1 | 2;
  /** The content version shown: written to /site-version.json. */
  version: number | string;
  draft: boolean;
  settings: SiteSettings;
  /** Visible pieces in the order set by the editor. */
  portfolio: PortfolioItem[];
  /** The piece ticked "Top of the page", else the first visible piece. */
  heroItem: PortfolioItem | null;
  /** Work categories (§4.7), in her order; empty for the files and older answers. */
  categories: PieceCategory[];
  labels: Labels;
  /** Home first. */
  pages: Page[];
  /** The header she arranged herself (§4.6); null = the automatic header (§4.2). */
  menu: MenuItem[] | null;
  /** Extras for a suite class, by the class's slug in the suite. */
  classExtras(serviceSlug: string, title: string): ClassExtras | null;
  /** Today's content in the suite's §3.1 shape (§3.4). */
  exportJson(site: URL): Record<string, unknown>;
}

const withAlt = (photo: Photo, alt: string): ImageRef => ({ ...photo, alt });

function derive(raw: RawContent): Content {
  const name = raw.site.display_name;
  const used = new Set<string>();
  const portfolio: PortfolioItem[] = raw.pieces.map((p, i) => {
    let id = slugify(p.title) || 'piece';
    if (used.has(id)) id = `${id}-${i + 1}`;
    used.add(id);
    return {
      id,
      pieceId: p.id,
      title: p.title,
      year: p.year,
      sizeValue: p.size,
      sizeLabel: p.size_label,
      materials: p.materials,
      hero: p.hero,
      image: withAlt(p.photo, p.alt || `${p.title}, ceramic piece by ${name}`),
      categoryIds: p.category_ids,
    };
  });
  const heroItem = portfolio.find((p) => p.hero) ?? portfolio[0] ?? null;
  const aboutPhoto = raw.site.about_photo ? withAlt(raw.site.about_photo, `Portrait of ${name}`) : null;

  const pages = raw.pages
    ? toPages(raw.pages, {
        photo: (p, alt) => withAlt(fromUrl(p), alt),
        pieceById: (id) => portfolio.find((p) => p.pieceId === id),
        heroPiece: heroItem,
        displayName: name,
      })
    : [defaultHomePage({ intro: raw.site.intro, bio: raw.site.bio, aboutPhoto, heroPiece: heroItem })];

  return {
    schema: raw.schema,
    version: raw.version,
    draft: raw.draft,
    settings: {
      displayName: name,
      tagline: raw.site.tagline,
      intro: raw.site.intro,
      bio: raw.site.bio,
      aboutPhoto,
      instagramUrl: raw.site.instagram_url,
      contactEmail: raw.site.contact_email,
      cancellationPolicy: raw.site.cancellation_policy,
      seoTitle: raw.site.seo_title,
      seoDescription: raw.site.seo_description,
      footerNote: raw.site.footer_note,
    },
    portfolio,
    heroItem,
    categories: raw.categories,
    labels: raw.labels,
    pages,
    menu: raw.menu,
    classExtras(serviceSlug, title) {
      const e = raw.extras.find((x) => x.service === serviceSlug);
      if (!e) return null;
      const alt = `${title}, class at ${name}'s studio`;
      return {
        image: e.photo ? withAlt(e.photo, alt) : null,
        photos: e.photos.map((x) => withAlt(x.photo, x.alt ?? alt)),
        summary: e.summary,
        whatsIncluded: e.whats_included,
        whatToBring: e.what_to_bring,
      };
    },
    // For the Website tool's "Import from my site". Photos are full-size URLs on this site,
    // or the suite's own URLs. Pages are left out: the suite makes them from this (§4.4),
    // and so are the §4.7 additions (categories, more class photos), which only the suite has.
    exportJson(site) {
      const photo = (p: Photo | null) =>
        p ? { url: typeof p.src === 'string' ? p.src : new URL(p.src.src, site).href, width: p.width, height: p.height } : null;
      const { footer_note: _note, ...siteFields } = raw.site;
      return {
        found: true,
        version: typeof raw.version === 'number' ? raw.version : 0,
        published_at: null,
        draft: false,
        site: { ...siteFields, about_photo: photo(raw.site.about_photo) },
        pieces: raw.pieces.map(({ photo: p, id: _id, category_ids: _cats, ...rest }) => ({ ...rest, photo: photo(p) })),
        class_extras: raw.extras.map(({ photo: p, photos: _photos, ...rest }) => ({ ...rest, photo: photo(p) })),
      };
    },
  };
}

/** Reads and validates the content now. Throws on anything invalid. */
export async function loadContent(): Promise<Content> {
  return derive(contentSource === 'suite' ? await fromSuite() : fromFiles());
}

let memo: Promise<Content> | undefined;

/**
 * The content for this page. Static builds read it once for the whole build; the live
 * preview server reads it once per request (kept on `locals`), so every request shows the
 * latest draft.
 */
export function getContent(locals: App.Locals): Promise<Content> {
  if (livePreview) return (locals.content ??= loadContent());
  return (memo ??= loadContent());
}
