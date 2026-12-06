import { TIMEZONE, LOW_SEATS } from './config';
import type { ClassStatus } from './types';

function parts(d: Date, opts: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, ...opts }).formatToParts(d)) {
    out[p.type] = p.value;
  }
  return out;
}

/** "17" */
export const dayNumber = (d: Date) => parts(d, { day: 'numeric' }).day;
/** "Jan 2027" */
export const monthYear = (d: Date) => {
  const p = parts(d, { month: 'short', year: 'numeric' });
  return `${p.month} ${p.year}`;
};
/** "Sat" */
export const weekdayShort = (d: Date) => parts(d, { weekday: 'short' }).weekday;
/** "2027-01-17" in ET, for slugs. */
export const isoDateET = (d: Date) => {
  const p = parts(d, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${p.year}-${p.month}-${p.day}`;
};

/** "10am", "1:30pm" */
export function clock(d: Date): string {
  const p = parts(d, { hour: 'numeric', minute: '2-digit', hour12: true });
  const mins = p.minute === '00' ? '' : `:${p.minute}`;
  return `${p.hour}${mins}${(p.dayPeriod ?? '').toLowerCase()}`;
}

/** "10am–4pm" (or "10am" with no end). */
export const timeRange = (start: Date, end: Date | null) => (end ? `${clock(start)}–${clock(end)}` : clock(start));

/** "Saturday, January 17, 2027" */
export const longDate = (d: Date) =>
  new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(d);

/** "Sat Jan 17, 10am ET" — matches the Stripe line item wording. */
export const shortDateTime = (d: Date) => {
  const p = parts(d, { weekday: 'short', month: 'short', day: 'numeric' });
  return `${p.weekday} ${p.month} ${p.day}, ${clock(d)} ET`;
};

export function price(cents: number, currency = 'usd'): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

export function seatsLabel(status: ClassStatus, seatsLeft: number, capacity: number): string {
  switch (status) {
    case 'sold_out':
      return '';
    case 'closed':
      return 'Booking closed';
    case 'past':
      return 'This class has ended';
    default:
      return `${seatsLeft} of ${capacity} seats left`;
  }
}

export function statusFor(seatsLeft: number, startsAt: Date, closed = false): ClassStatus {
  if (startsAt.getTime() <= Date.now()) return 'past';
  if (closed) return 'closed';
  if (seatsLeft <= 0) return 'sold_out';
  if (seatsLeft <= LOW_SEATS) return 'low';
  return 'open';
}

/** Split text into paragraphs on blank lines. CMS text is plain text, never HTML. */
export const paragraphs = (text: string | null | undefined) =>
  (text ?? '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);

/** "Tiernan Alexander" → ["Tiernan", "Alexander"]; the hero sets them on two lines. */
export function splitName(name: string): [string, string] {
  const i = name.trim().indexOf(' ');
  return i === -1 ? [name.trim(), ''] : [name.slice(0, i).trim(), name.slice(i + 1).trim()];
}

export function sizeText(value: number | null, label: string): string {
  if (value == null) return '';
  return `${Number.isInteger(value) ? value : value.toString()} in ${label}`;
}
