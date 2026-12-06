/**
 * Sample data for local development (USE_SAMPLE_DATA=true), taken from the
 * approved mockup in design-reference/. Titles, sizes, classes and bio are
 * placeholders. Never used on production builds (see config.ts).
 */
import type { ImageMetadata } from 'astro';
import type { PortfolioItem, SiteSettings, UpcomingClass, ImageRef } from './types';
import { isoDateET, statusFor } from './format';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/sample/*.jpg', { eager: true });
function img(name: string, alt: string): ImageRef {
  const meta = files[`../assets/sample/${name}.jpg`]?.default;
  if (!meta) throw new Error(`Missing sample image ${name}.jpg`);
  return { src: meta, width: meta.width, height: meta.height, alt };
}

const piece = (
  slug: string,
  title: string,
  sizeValue: number,
  sizeLabel: PortfolioItem['sizeLabel'] = 'tall',
): PortfolioItem => ({
  id: slug,
  slug,
  title,
  year: 2025,
  sizeValue,
  sizeLabel,
  materials: 'Glazed ceramic',
  notes: null,
  image: img(slug, `${title}, ceramic piece by Tiernan Alexander`),
});

export const samplePortfolio: PortfolioItem[] = [
  piece('nest', 'Nesting planters', 6),
  piece('bubble', 'Bubble vase', 9),
  piece('ruffle', 'Ruffle cup', 4.5),
  piece('oxblood', 'Oxblood planter', 4),
  piece('lean', 'Leaning vessel', 6),
  piece('fold', 'Folded lip vase', 5),
  piece('carved', 'Carved dish', 7, 'across'),
];

export const sampleSettings: SiteSettings = {
  displayName: 'Tiernan Alexander',
  tagline: 'Ceramics · Classes · Philadelphia',
  intro: 'Ceramic vessels and planters, glazed in layers. Small hands-on classes in my studio most months.',
  bio: 'Tiernan Alexander is a ceramic artist. She co-wrote Tuft the World: An Illustrated Manual and teaches small hands-on classes in her studio.',
  aboutPhoto: null,
  heroItemId: 'nest',
  instagramUrl: 'https://www.instagram.com/',
  contactEmail: 'hello@example.com',
  cancellationPolicy:
    'Full refund up to 7 days before class. Inside 7 days, we can move you to another date once. Sample policy — Tiernan writes her own.',
  seoTitle: 'Tiernan Alexander — Ceramics and classes',
  seoDescription: 'Ceramic vessels and planters by Tiernan Alexander, and small hands-on clay classes in her Philadelphia studio.',
};

const cls = (
  id: string,
  workshopSlug: string,
  title: string,
  startIso: string,
  endIso: string,
  priceCents: number,
  capacity: number,
  seatsLeft: number,
  whatsIncluded: string,
  whatToBring: string,
  imageSlug: string,
): UpcomingClass => {
  const startsAt = new Date(startIso);
  return {
    sessionId: id,
    slug: `${workshopSlug}-${isoDateET(startsAt)}`,
    workshopSlug,
    title,
    description:
      'A small, hands-on class in the studio. You will learn the basics step by step and leave with work of your own. Sample description — Tiernan writes her own.',
    whatsIncluded,
    whatToBring,
    startsAt,
    endsAt: new Date(endIso),
    location: 'Studio, Philadelphia, PA',
    priceCents,
    currency: 'usd',
    capacity,
    seatsLeft,
    status: statusFor(seatsLeft, startsAt),
    image: img(imageSlug, `${title}, class at Tiernan Alexander's studio`),
    eventbriteUrl: 'https://www.eventbrite.com/',
  };
};

export const sampleClasses: UpcomingClass[] = [
  cls('sample-1', 'intro-to-clay-hand-build-a-planter', 'Intro to clay: hand-build a planter',
    '2027-01-16T15:00:00Z', '2027-01-16T21:00:00Z', 16500, 10, 3,
    'Clay, tools and firing included', 'Clothes that can get muddy. Short nails help.', 'oxblood'),
  cls('sample-2', 'glaze-day-finish-your-pieces', 'Glaze day: finish your pieces',
    '2027-01-30T18:00:00Z', '2027-01-30T22:00:00Z', 9500, 12, 8,
    'Bring your bisqueware', 'Your bisque-fired pieces from an earlier class.', 'bubble'),
  cls('sample-3', 'pinch-coil-and-slab-three-week-series', 'Pinch, coil and slab: a three-week series',
    '2027-02-13T15:00:00Z', '2027-02-13T18:00:00Z', 8500, 8, 0,
    'For returning students', 'An apron and a towel.', 'ruffle'),
];
