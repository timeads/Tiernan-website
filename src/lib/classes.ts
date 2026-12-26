/**
 * Upcoming classes from Maker Business Suite (GET /api/book/classes), merged
 * with the optional per-class photo and details from the CMS.
 * Contract: docs/DATA_CONTRACT.md. Any error fails the build; an empty list is fine.
 */
import { z } from 'astro/zod';
import { endpoints, bookingWorkspace, livePreview, useSampleClasses } from './config';
import { getContent, type ClassExtras } from './content';
import { isoDateET, statusFor } from './format';
import type { UpcomingClass } from './types';

export const suiteClassSchema = z.object({
  session_id: z.string().min(1),
  service_slug: z.string().min(1),
  service_name: z.string().min(1),
  description: z.string().nullish(),
  location: z.string().nullish(),
  starts_at: z.string(),
  ends_at: z.string().nullish(),
  price_cents: z.number().int().nonnegative(),
  currency: z.string().nullish(),
  capacity: z.number().int().nonnegative(),
  seats_left: z.number().int(),
  bookings_closed: z.boolean().nullish(),
  eventbrite_url: z.url().nullish(),
});
export type SuiteClass = z.infer<typeof suiteClassSchema>;

const answerSchema = z.union([
  // joins_list: bookings made here join her email list (suite's "Add people who book"); DATA_CONTRACT.md "Newsletter".
  z.object({ found: z.literal(true), classes: z.array(suiteClassSchema), joins_list: z.boolean().optional() }),
  z.object({ found: z.literal(false) }),
]);

async function fetchSuiteClasses(): Promise<{ rows: SuiteClass[]; joinsList: boolean }> {
  let res: Response;
  try {
    res = await fetch(endpoints.classes, { headers: { Accept: 'application/json' } });
  } catch (err) {
    throw new Error(`[classes] Could not reach the booking app at ${endpoints.classes}: ${(err as Error).message}`);
  }
  if (!res.ok) throw new Error(`[classes] ${endpoints.classes} answered ${res.status}.`);
  const parsed = answerSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) {
    throw new Error(`[classes] Unexpected answer from ${endpoints.classes}: ${parsed.error.issues[0]?.message}`);
  }
  if (!parsed.data.found) {
    throw new Error(`[classes] The booking app has no open workspace "${bookingWorkspace}" (or bookings are switched off).`);
  }
  return { rows: parsed.data.classes, joinsList: parsed.data.joins_list === true };
}

type ExtrasLookup = (serviceSlug: string, title: string) => ClassExtras | null;

export function toUpcoming(rows: SuiteClass[], extrasFor: ExtrasLookup, now = Date.now()): UpcomingClass[] {
  const used = new Set<string>();
  return rows
    .map((r) => ({ r, startsAt: new Date(r.starts_at) }))
    .filter(({ startsAt }) => startsAt.getTime() > now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map(({ r, startsAt }) => {
      let slug = `${r.service_slug}-${isoDateET(startsAt)}`;
      if (used.has(slug)) slug = `${slug}-${r.session_id.slice(0, 6)}`;
      used.add(slug);
      const seatsLeft = Math.max(0, r.seats_left);
      const extra = extrasFor(r.service_slug, r.service_name);
      return {
        sessionId: r.session_id,
        slug,
        serviceSlug: r.service_slug,
        title: r.service_name,
        description: r.description?.trim() || null,
        summary: extra?.summary ?? null,
        whatsIncluded: extra?.whatsIncluded ?? null,
        whatToBring: extra?.whatToBring ?? null,
        startsAt,
        endsAt: r.ends_at ? new Date(r.ends_at) : null,
        location: r.location?.trim() || null,
        priceCents: r.price_cents,
        currency: (r.currency || 'usd').toLowerCase(),
        capacity: r.capacity,
        seatsLeft,
        status: statusFor(seatsLeft, startsAt, Boolean(r.bookings_closed)),
        image: extra?.image ?? null,
        photos: extra?.photos ?? [],
        eventbriteUrl: r.eventbrite_url ?? null,
      };
    });
}

export interface ClassFeed {
  classes: UpcomingClass[];
  /** Bookings made on the site join her email list: the booking form says so. */
  joinsList: boolean;
}

async function loadFeed(locals: App.Locals): Promise<ClassFeed> {
  if (useSampleClasses) {
    const sample = await import('./sample-classes');
    return { classes: toUpcoming(sample.sampleClasses, sample.sampleExtras), joinsList: false };
  }
  const [{ rows, joinsList }, content] = await Promise.all([fetchSuiteClasses(), getContent(locals)]);
  return { classes: toUpcoming(rows, (slug, title) => content.classExtras(slug, title)), joinsList };
}

let memo: Promise<ClassFeed> | undefined;

/** The class feed: once per static build, or once per request on the live preview server. */
function getFeed(locals: App.Locals): Promise<ClassFeed> {
  if (livePreview) return (locals.classes ??= loadFeed(locals));
  return (memo ??= loadFeed(locals));
}

/** Coming classes. */
export function getUpcomingClasses(locals: App.Locals): Promise<UpcomingClass[]> {
  return getFeed(locals).then((f) => f.classes);
}

/** Whether bookings made here join her email list (the suite's "Add people who book to my list"). */
export function bookersJoinList(locals: App.Locals): Promise<boolean> {
  return getFeed(locals).then((f) => f.joinsList);
}
