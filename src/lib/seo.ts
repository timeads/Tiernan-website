import { getImage } from 'astro:assets';
import type { ImageRef, SiteSettings, UpcomingClass } from './types';

/** 1200×630 share image cropped from a photo at build time. Returns an absolute URL. */
export async function ogImageUrl(image: ImageRef | null | undefined, site: URL | undefined): Promise<string | undefined> {
  if (!image || !site) return undefined;
  const img = await getImage({ src: image.src, width: 1200, height: 630, fit: 'cover', format: 'jpg', quality: 82 });
  return new URL(img.src, site).href;
}

export function personLd(settings: SiteSettings, site: URL, imageUrl?: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: settings.displayName,
    url: site.href,
    jobTitle: 'Ceramic artist',
    ...(settings.instagramUrl ? { sameAs: [settings.instagramUrl] } : {}),
    ...(imageUrl ? { image: imageUrl } : {}),
    ...(settings.intro ? { description: settings.intro } : {}),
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
