/**
 * Sample classes for working without the booking app (USE_SAMPLE_CLASSES=true),
 * shaped exactly like GET /api/book/classes rows. Taken from the mockup.
 * Never used on production builds (see config.ts).
 */
import type { SuiteClass } from './classes';
import { image, type ClassExtras } from './content';

const desc =
  'A small, hands-on class in the studio. You will learn the basics step by step and leave with work of your own. (Sample description.)';

export const sampleClasses: SuiteClass[] = [
  {
    session_id: '00000000-0000-4000-8000-000000000001',
    service_slug: 'intro-to-clay-hand-build-a-planter',
    service_name: 'Intro to clay: hand-build a planter',
    description: desc,
    location: 'Studio, Philadelphia, PA',
    starts_at: '2027-01-16T15:00:00Z',
    ends_at: '2027-01-16T21:00:00Z',
    price_cents: 16500,
    currency: 'usd',
    capacity: 10,
    seats_left: 3,
    eventbrite_url: 'https://www.eventbrite.com/',
  },
  {
    session_id: '00000000-0000-4000-8000-000000000002',
    service_slug: 'glaze-day-finish-your-pieces',
    service_name: 'Glaze day: finish your pieces',
    description: desc,
    location: 'Studio, Philadelphia, PA',
    starts_at: '2027-01-30T18:00:00Z',
    ends_at: '2027-01-30T22:00:00Z',
    price_cents: 9500,
    currency: 'usd',
    capacity: 12,
    seats_left: 8,
  },
  {
    session_id: '00000000-0000-4000-8000-000000000003',
    service_slug: 'pinch-coil-and-slab-three-week-series',
    service_name: 'Pinch, coil and slab: a three-week series',
    description: desc,
    location: 'Studio, Philadelphia, PA',
    starts_at: '2027-02-13T15:00:00Z',
    ends_at: '2027-02-13T18:00:00Z',
    price_cents: 8500,
    currency: 'usd',
    capacity: 8,
    seats_left: 0,
  },
];

const extras: Record<string, { photo: string; summary: string; included: string; bring: string }> = {
  'intro-to-clay-hand-build-a-planter': {
    photo: 'oxblood.jpg',
    summary: 'Clay, tools and firing included',
    included: 'Clay, tools and firing.',
    bring: 'Clothes that can get muddy. Short nails help.',
  },
  'glaze-day-finish-your-pieces': {
    photo: 'bubble.jpg',
    summary: 'Bring your bisqueware',
    included: 'Glazes and a final firing.',
    bring: 'Your bisque-fired pieces from an earlier class.',
  },
  'pinch-coil-and-slab-three-week-series': {
    photo: 'ruffle.jpg',
    summary: 'For returning students',
    included: 'Clay, tools and firing for all three weeks.',
    bring: 'An apron and a towel.',
  },
};

/** Stand-in for the CMS class extras, so sample classes look like the mockup. */
export function sampleExtras(serviceSlug: string, title: string): ClassExtras | null {
  const e = extras[serviceSlug];
  if (!e) return null;
  return {
    image: image(`/src/assets/uploads/${e.photo}`, `${title}, class at the studio`, 'sample classes'),
    photos: [],
    summary: e.summary,
    whatsIncluded: e.included,
    whatToBring: e.bring,
  };
}
