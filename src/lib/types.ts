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
}

export type SizeLabel = 'tall' | 'across' | 'wide';

export interface PortfolioItem {
  id: string;
  title: string;
  year: number | null;
  sizeValue: number | null;
  sizeLabel: SizeLabel;
  materials: string | null;
  hero: boolean;
  image: ImageRef;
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
  eventbriteUrl: string | null;
}
