/**
 * Site content: pieces, site text and per-class extras. Two sources
 * (DATA_CONTRACT.md), picked by CONTENT_SOURCE in config.ts:
 *  - `files`: JSON in src/content and photos in src/assets/uploads, edited in
 *    Pages CMS (.pages.yml) (§1).
 *  - `suite`: the Website tool in Maker Business Suite, published or, on a
 *    preview build, the draft (§3).
 * Both are validated here; anything malformed fails the build, so a bad save
 * never replaces the live site.
 */
import type { ImageMetadata } from 'astro';
import { z } from 'astro/zod';
import siteJson from '../content/site.json';
import portfolioJson from '../content/portfolio.json';
import classesJson from '../content/classes.json';
import { contentEndpoint, contentSource } from './config';
import type { ImageRef, PortfolioItem, SiteSettings } from './types';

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
  };
  /** Visible pieces only, in site order. */
  pieces: {
    title: string;
    photo: Photo;
    alt: string | null;
    year: number | null;
    size: number | null;
    size_label: 'tall' | 'across' | 'wide';
    materials: string | null;
    hero: boolean;
  }[];
  extras: {
    service: string;
    photo: Photo | null;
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
    site: { ...site, about_photo: site.about_photo ? upload(site.about_photo, 'site.json about_photo') : null },
    pieces: pieces
      .filter((p) => p.visible)
      .map(({ image, visible: _visible, ...p }) => ({ ...p, photo: upload(image, `portfolio.json "${p.title}"`) })),
    extras: extras.map(({ image, ...e }) => ({ ...e, photo: image ? upload(image, `classes.json "${e.service}"`) : null })),
  };
}

// ---------------------------------------------------------------------------
// Source 2: the suite's Website tool (§3.1, §3.2)
// ---------------------------------------------------------------------------

const suitePhoto = z.object({
  url: z.url().refine((u) => u.startsWith('https://'), 'photos must be https'),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

const suiteContentSchema = z.discriminatedUnion('found', [
  z.object({
    found: z.literal(true),
    version: z.number().int().nonnegative(),
    draft: z.boolean(),
    draft_revision: z.number().int().nonnegative().nullish(),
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
    }),
    pieces: z.array(
      z.object({
        title: z.string().trim().min(1, 'Every piece needs a title'),
        photo: suitePhoto,
        alt: text,
        year: num,
        size: num,
        size_label: sizeLabel,
        materials: text,
        hero: z.boolean().nullish().transform(Boolean),
      }),
    ),
    class_extras: z.array(
      z.object({
        service: z.string().trim().min(1),
        photo: suitePhoto.nullish(),
        summary: text,
        whats_included: text,
        what_to_bring: text,
      }),
    ),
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
    site: { ...data.site, about_photo: data.site.about_photo ? fromUrl(data.site.about_photo) : null },
    pieces: data.pieces.map(({ photo, ...p }) => ({ ...p, photo: fromUrl(photo) })),
    extras: data.class_extras.map(({ photo, ...e }) => ({ ...e, photo: photo ? fromUrl(photo) : null })),
  };
}

const raw: RawContent = contentSource === 'suite' ? await fromSuite() : fromFiles();

// ---------------------------------------------------------------------------
// What the pages use
// ---------------------------------------------------------------------------

const withAlt = (photo: Photo, alt: string): ImageRef => ({ ...photo, alt });

/** The content version this build shows: written to /site-version.json. */
export const contentVersion = raw.version;
export const contentIsDraft = raw.draft;

export const siteSettings: SiteSettings = {
  displayName: raw.site.display_name,
  tagline: raw.site.tagline,
  intro: raw.site.intro,
  bio: raw.site.bio,
  aboutPhoto: raw.site.about_photo ? withAlt(raw.site.about_photo, `Portrait of ${raw.site.display_name}`) : null,
  instagramUrl: raw.site.instagram_url,
  contactEmail: raw.site.contact_email,
  cancellationPolicy: raw.site.cancellation_policy,
  seoTitle: raw.site.seo_title,
  seoDescription: raw.site.seo_description,
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'piece';

/** Visible pieces in the order set by the editor. */
export const portfolio: PortfolioItem[] = (() => {
  const used = new Set<string>();
  return raw.pieces.map((p, i) => {
    let id = slugify(p.title);
    if (used.has(id)) id = `${id}-${i + 1}`;
    used.add(id);
    return {
      id,
      title: p.title,
      year: p.year,
      sizeValue: p.size,
      sizeLabel: p.size_label,
      materials: p.materials,
      hero: p.hero,
      image: withAlt(p.photo, p.alt || `${p.title}, ceramic piece by ${raw.site.display_name}`),
    };
  });
})();

/** The hero piece: the first one ticked "Top of the page", else the first visible piece. */
export const heroItem: PortfolioItem | null = portfolio.find((p) => p.hero) ?? portfolio[0] ?? null;

export interface ClassExtras {
  image: ImageRef | null;
  summary: string | null;
  whatsIncluded: string | null;
  whatToBring: string | null;
}

/** Extras for a suite class, by the class's slug in the suite. */
export function classExtras(serviceSlug: string, title: string): ClassExtras | null {
  const e = raw.extras.find((x) => x.service === serviceSlug);
  if (!e) return null;
  return {
    image: e.photo ? withAlt(e.photo, `${title}, class at ${raw.site.display_name}'s studio`) : null,
    summary: e.summary,
    whatsIncluded: e.whats_included,
    whatToBring: e.what_to_bring,
  };
}

/**
 * Today's content in the suite's shape (§3.4), for the Website tool's "Import from my site".
 * Photos are full-size URLs on this site, or the suite's own URLs.
 */
export function contentExport(site: URL) {
  const photo = (p: Photo | null) =>
    p ? { url: typeof p.src === 'string' ? p.src : new URL(p.src.src, site).href, width: p.width, height: p.height } : null;
  return {
    found: true,
    version: typeof raw.version === 'number' ? raw.version : 0,
    published_at: null,
    draft: false,
    site: { ...raw.site, about_photo: photo(raw.site.about_photo) },
    pieces: raw.pieces.map(({ photo: p, ...rest }) => ({ ...rest, photo: photo(p) })),
    class_extras: raw.extras.map(({ photo: p, ...rest }) => ({ ...rest, photo: photo(p) })),
  };
}
