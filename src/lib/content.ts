/**
 * Site content edited in Pages CMS (.pages.yml): JSON files in src/content
 * and photos in src/assets/uploads. Validated here; anything malformed fails
 * the build, so a bad save never replaces the live site.
 */
import type { ImageMetadata } from 'astro';
import { z } from 'astro/zod';
import siteJson from '../content/site.json';
import portfolioJson from '../content/portfolio.json';
import classesJson from '../content/classes.json';
import type { ImageRef, PortfolioItem, SiteSettings } from './types';

const uploads = import.meta.glob<{ default: ImageMetadata }>('/src/assets/uploads/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true,
});

/** Pages CMS writes "/src/assets/uploads/name.jpg"; older or hand edits may drop the leading slash. */
export function image(path: string, alt: string, where: string): ImageRef {
  const key = `/${path.replace(/^\/+/, '')}`;
  const meta = uploads[key]?.default;
  if (!meta) throw new Error(`[content] ${where}: photo "${path}" is not in src/assets/uploads.`);
  return { src: meta, width: meta.width, height: meta.height, alt };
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

const siteSchema = z.object({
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

const pieceSchema = z.object({
  title: z.string().trim().min(1, 'Every piece needs a title'),
  image: z.string().trim().min(1, 'Every piece needs a photo'),
  year: num,
  size: num,
  size_label: z.enum(['tall', 'across', 'wide']).nullish().transform((v) => v ?? 'tall'),
  materials: text,
  alt: text,
  hero: z.boolean().nullish().transform(Boolean),
  visible: z.boolean().nullish().transform((v) => v !== false),
});

const classExtraSchema = z.object({
  service: z.string().trim().min(1),
  image: text,
  summary: text,
  whats_included: text,
  what_to_bring: text,
});

function parse<T extends z.ZodType>(schema: T, value: unknown, file: string): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n');
    throw new Error(`[content] ${file} is not valid:\n${issues}`);
  }
  return result.data;
}

const site = parse(siteSchema, siteJson, 'src/content/site.json');

export const siteSettings: SiteSettings = {
  displayName: site.display_name,
  tagline: site.tagline,
  intro: site.intro,
  bio: site.bio,
  aboutPhoto: site.about_photo ? image(site.about_photo, `Portrait of ${site.display_name}`, 'site.json about_photo') : null,
  instagramUrl: site.instagram_url,
  contactEmail: site.contact_email,
  cancellationPolicy: site.cancellation_policy,
  seoTitle: site.seo_title,
  seoDescription: site.seo_description,
};

const pieces = parse(z.object({ pieces: z.array(pieceSchema).default([]) }), portfolioJson, 'src/content/portfolio.json').pieces;

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'piece';

/** Visible pieces in the order set in the CMS. */
export const portfolio: PortfolioItem[] = (() => {
  const used = new Set<string>();
  return pieces
    .filter((p) => p.visible)
    .map((p, i) => {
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
        image: image(p.image, p.alt || `${p.title}, ceramic piece by ${site.display_name}`, `portfolio.json "${p.title}"`),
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

const extras = parse(z.object({ classes: z.array(classExtraSchema).default([]) }), classesJson, 'src/content/classes.json').classes;

/** CMS extras for a suite class, by the class's slug in the suite. */
export function classExtras(serviceSlug: string, title: string): ClassExtras | null {
  const e = extras.find((x) => x.service === serviceSlug);
  if (!e) return null;
  return {
    image: e.image ? image(e.image, `${title}, class at ${site.display_name}'s studio`, `classes.json "${e.service}"`) : null,
    summary: e.summary,
    whatsIncluded: e.whats_included,
    whatToBring: e.what_to_bring,
  };
}
