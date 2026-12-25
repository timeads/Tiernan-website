/** Live seats from Maker Business Suite. The URL comes from <body data-classes-url>, set at build time. */
export const classesUrl = document.body.dataset.classesUrl ?? '';
export const live = Boolean(classesUrl);

/** Site-wide words (DATA_CONTRACT.md §4.3), set on <body> at build time. */
const words = document.body.dataset;
export const labels = {
  soldOut: words.labelSoldOut || 'Sold out',
  book: words.labelBook || 'Book a seat',
  waitlist: words.labelWaitlist || 'Join the waitlist',
};

const LOW_SEATS = 3;

export type ClassStatus = 'open' | 'low' | 'sold_out' | 'closed' | 'past';
export interface Availability {
  session_id: string;
  seats_left: number;
  capacity: number;
  status: ClassStatus;
}

interface SuiteRow {
  session_id: string;
  seats_left: number;
  capacity: number;
  starts_at: string;
  bookings_closed?: boolean | null;
}

/** Same rules as statusFor() in src/lib/format.ts. */
export function statusOf(r: SuiteRow, now = Date.now()): ClassStatus {
  if (new Date(r.starts_at).getTime() <= now) return 'past';
  if (r.bookings_closed) return 'closed';
  if (r.seats_left <= 0) return 'sold_out';
  if (r.seats_left <= LOW_SEATS) return 'low';
  return 'open';
}

let availability: Promise<Map<string, Availability>> | null = null;

/** One fetch per page load; failures leave the build-time numbers in place. */
export function getAvailability(): Promise<Map<string, Availability>> {
  if (!live) return Promise.resolve(new Map());
  availability ??= fetch(classesUrl, { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((body: { found?: boolean; classes?: SuiteRow[] } | null) => {
      const rows = body?.found && Array.isArray(body.classes) ? body.classes : [];
      return new Map(
        rows.map((r) => [
          r.session_id,
          { session_id: r.session_id, seats_left: Math.max(0, r.seats_left), capacity: r.capacity, status: statusOf(r) },
        ]),
      );
    })
    .catch(() => new Map());
  return availability;
}

export function seatsText(a: Availability): string {
  if (a.status === 'sold_out') return '';
  if (a.status === 'closed') return 'Booking closed';
  if (a.status === 'past') return 'This class has ended';
  return `${a.seats_left} of ${a.capacity} seats left`;
}
