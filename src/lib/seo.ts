import { getImage } from 'astro:assets';
import type { Content } from './content';
import type { ImageRef, Page, PieceCategory, SiteSettings, UpcomingClass } from './types';

/** 1200×630 share image cropped from a photo at build time. Returns an absolute URL. */
export async function ogImageUrl(image: ImageRef | null | undefined, site: URL | undefined): Promise<string | undefined> {
  if (!image || !site) return undefined;
  const img = await getImage({ src: image.src, width: 1200, height: 630, fit: 'cover', format: 'jpg', quality: 82 });
  return new URL(img.src, site).href;
}

const excerpt = (text: string, max = 160) => {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};

/**
 * Title, description and share photo of a page: its own seo_title / seo_description, else
 * the site's (home) or "<title> · <name>" and its first words (other pages). A category
 * page (§4.7) puts the category's name first ("Vases · Work · Tiernan Alexander") and
 * takes its description, and its first piece as the photo.
 */
export function pageMeta(
  page: Page,
  content: Content,
  category: PieceCategory | null = null,
): { title: string; description: string; image: ImageRef | null } {
  if (category) {
    const meta = pageMeta(page, content);
    const first = content.portfolio.find((p) => p.categoryIds.includes(category.id));
    return {
      title: `${category.name} · ${meta.title}`,
      description: category.description ? excerpt(category.description) : meta.description,
      image: first?.image ?? meta.image,
    };
  }
  const { settings } = content;
  const home = page.slug === '';
  const hero = page.sections[0]?.type === 'hero' ? page.sections[0] : null;
  let firstWords: string | null = null;
  for (const s of page.sections) {
    if (s.type === 'hero' || s.type === 'text' || s.type === 'text_photo' || s.type === 'about' || s.type === 'button') firstWords = s.body;
    else if (s.type === 'quote') firstWords = s.text;
    if (firstWords) break;
  }
  const image =
    page.sections
      .map((s) => (s.type === 'hero' || s.type === 'text_photo' || s.type === 'about' ? s.image : s.type === 'gallery' ? s.photos[0].image : null))
      .find(Boolean) ?? null;
  return {
    title: page.seoTitle ?? (home ? settings.seoTitle || settings.displayName : `${page.title} · ${settings.displayName}`),
    description:
      page.seoDescription ??
      (home ? settings.seoDescription || hero?.body || '' : (firstWords && excerpt(firstWords)) || settings.seoDescription || ''),
    image: home ? (hero?.image ?? content.heroItem?.image ?? null) : (image ?? content.heroItem?.image ?? null),
  };
}

export function personLd(settings: SiteSettings, site: URL, imageUrl?: string, description?: string | null) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: settings.displayName,
    url: site.href,
    jobTitle: 'Ceramic artist',
    ...(settings.instagramUrl ? { sameAs: [settings.instagramUrl] } : {}),
    ...(imageUrl ? { image: imageUrl } : {}),
    ...(description ? { description } : {}),
  };
}

export function eventLd(c: UpcomingClass, settings: SiteSettings, pageUrl: string, imageUrl?: string) {
  const soldOut = c.status === 'sold_out';
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: c.title,
    startDate: c.startsAt.toISOString(),
    ...(c.endsAt ? { endDate: c.endsAt.toISOString() } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    ...(c.description ? { description: c.description } : {}),
    ...(imageUrl ? { image: [imageUrl] } : {}),
    location: {
      '@type': 'Place',
      name: c.location || `${settings.displayName} studio`,
      address: c.location || 'Philadelphia, PA',
    },
    organizer: { '@type': 'Person', name: settings.displayName, url: new URL('/', pageUrl).href },
    offers: {
      '@type': 'Offer',
      url: pageUrl,
      price: (c.priceCents / 100).toFixed(2),
      priceCurrency: c.currency.toUpperCase(),
      availability: soldOut ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
    },
    maximumAttendeeCapacity: c.capacity,
    remainingAttendeeCapacity: c.seatsLeft,
  };
}
