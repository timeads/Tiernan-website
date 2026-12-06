import type { ImageMetadata } from 'astro';

/** An image ready for <Picture>: a local asset (sample data) or a Supabase Storage URL. */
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
  heroItemId: string | null;
  instagramUrl: string | null;
  contactEmail: string | null;
  cancellationPolicy: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
}

export type SizeLabel = 'tall' | 'across' | 'wide';

export interface PortfolioItem {
  id: string;
  slug: string;
  title: string;
  year: number | null;
  sizeValue: number | null;
  sizeLabel: SizeLabel;
  materials: string | null;
  notes: string | null;
  image: ImageRef;
}

/** Same values the public-availability function returns. */
export type ClassStatus = 'open' | 'low' | 'sold_out' | 'closed' | 'past';

export interface UpcomingClass {
  sessionId: string;
  /** Page slug: {workshop-slug}-{yyyy-mm-dd}, unique across the site. */
  slug: string;
  workshopSlug: string;
  title: string;
  description: string | null;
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
