/**
 * Build-time data, read from TuftBooking's public views with the anon key.
 * The column contract for each view is in docs/DATA_CONTRACT.md.
 *
 * Any query error fails the build, so a broken build never replaces the live
 * site with an empty one. Empty results (no classes yet) are fine.
 */
import { createClient } from '@supabase/supabase-js';
import { supabaseUrl, supabaseAnonKey, tenantSlug, useSampleData, storageUrl } from './config';
import { isoDateET, statusFor } from './format';
import type { ImageRef, PortfolioItem, SiteSettings, UpcomingClass, SizeLabel, ClassStatus } from './types';

const client = useSampleData
  ? null
  : createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } });

const memo = <T>(fn: () => Promise<T>) => {
  let p: Promise<T> | undefined;
  return () => (p ??= fn());
};

function fail(what: string, detail: unknown): never {
  const msg = detail instanceof Error ? detail.message : JSON.stringify(detail);
  throw new Error(`[data] Could not load ${what} for tenant "${tenantSlug}": ${msg}`);
}

// ---------- site settings ----------

interface SiteSettingsRow {
  display_name: string;
  tagline: string | null;
  intro: string | null;
  bio: string | null;
  about_photo_path: string | null;
  about_photo_width: number | null;
  about_photo_height: number | null;
  hero_item_id: string | null;
  instagram_url: string | null;
  contact_email: string | null;
  cancellation_policy: string | null;
  seo_title: string | null;
  seo_description: string | null;
}

export const getSiteSettings = memo(async (): Promise<SiteSettings> => {
  if (useSampleData) return (await import('./sample-data')).sampleSettings;
  const { data, error } = await client!
    .from('public_site_settings')
    .select('*')
    .eq('tenant_slug', tenantSlug)
    .maybeSingle();
  if (error) fail('site settings', error);
  const row = data as SiteSettingsRow | null;
  if (!row?.display_name) fail('site settings', 'no row in public_site_settings');
  const name = row.display_name;
  return {
    displayName: name,
    tagline: row.tagline,
    intro: row.intro,
    bio: row.bio,
    aboutPhoto:
      row.about_photo_path && row.about_photo_width && row.about_photo_height
        ? {
            src: storageUrl('portfolio', row.about_photo_path),
            width: row.about_photo_width,
            height: row.about_photo_height,
            alt: `Portrait of ${name}`,
          }
        : null,
    heroItemId: row.hero_item_id,
    instagramUrl: row.instagram_url,
    contactEmail: row.contact_email,
    cancellationPolicy: row.cancellation_policy,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
  };
});

// ---------- portfolio ----------

interface PortfolioRow {
  id: string;
  slug: string;
  title: string;
  year: number | null;
  size_value: number | null;
  size_label: SizeLabel;
  materials: string | null;
  notes: string | null;
  image_path: string;
  image_width: number | null;
  image_height: number | null;
  alt_text: string | null;
  sort_order: number;
}

export const getPortfolio = memo(async (): Promise<PortfolioItem[]> => {
  if (useSampleData) return (await import('./sample-data')).samplePortfolio;
  const settings = await getSiteSettings();
  const { data, error } = await client!
    .from('public_portfolio')
    .select('*')
    .eq('tenant_slug', tenantSlug)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });
  if (error) fail('portfolio', error);
  return ((data ?? []) as PortfolioRow[])
    .filter((r) => r.image_path)
    .map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      year: r.year,
      sizeValue: r.size_value == null ? null : Number(r.size_value),
      sizeLabel: r.size_label,
      materials: r.materials,
      notes: r.notes,
      image: {
        src: storageUrl('portfolio', r.image_path),
        // The CMS stores dimensions on upload; 3:4 is a safe fallback for older rows.
        width: r.image_width ?? 1800,
        height: r.image_height ?? 2400,
        alt: r.alt_text || `${r.title}, ceramic piece by ${settings.displayName}`,
      },
    }));
});

/** The hero piece: the one starred in the CMS, else the first visible piece. */
export async function getHeroItem(): Promise<PortfolioItem | null> {
  const [settings, items] = await Promise.all([getSiteSettings(), getPortfolio()]);
  return items.find((i) => i.id === settings.heroItemId) ?? items[0] ?? null;
}

// ---------- classes ----------

interface ClassRow {
  session_id: string;
  workshop_slug: string;
  title: string;
  description: string | null;
  whats_included: string | null;
  what_to_bring: string | null;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  price_cents: number;
  currency: string | null;
  capacity: number;
  seats_left: number;
  is_closed: boolean | null;
  image_path: string | null;
  image_width: number | null;
  image_height: number | null;
  eventbrite_url: string | null;
}

export const getUpcomingClasses = memo(async (): Promise<UpcomingClass[]> => {
  if (useSampleData) {
    return (await import('./sample-data')).sampleClasses.filter((c) => c.status !== 'past');
  }
  const { data, error } = await client!
    .from('public_classes')
    .select('*')
    .eq('tenant_slug', tenantSlug)
    .gt('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: true });
  if (error) fail('classes', error);
  const rows = (data ?? []) as ClassRow[];

  const used = new Set<string>();
  return rows.map((r) => {
    const startsAt = new Date(r.starts_at);
    let slug = `${r.workshop_slug}-${isoDateET(startsAt)}`;
    if (used.has(slug)) slug = `${slug}-${r.session_id.slice(0, 6)}`;
    used.add(slug);
    const seatsLeft = Math.max(0, r.seats_left);
    const status: ClassStatus = statusFor(seatsLeft, startsAt, Boolean(r.is_closed));
    const image: ImageRef | null =
      r.image_path && r.image_width && r.image_height
        ? { src: storageUrl('classes', r.image_path), width: r.image_width, height: r.image_height, alt: r.title }
        : null;
    return {
      sessionId: r.session_id,
      slug,
      workshopSlug: r.workshop_slug,
      title: r.title,
      description: r.description,
      whatsIncluded: r.whats_included,
      whatToBring: r.what_to_bring,
      startsAt,
      endsAt: r.ends_at ? new Date(r.ends_at) : null,
      location: r.location,
      priceCents: r.price_cents,
      currency: r.currency || 'usd',
      capacity: r.capacity,
      seatsLeft,
      status,
      image,
      eventbriteUrl: r.eventbrite_url,
    };
  });
});
