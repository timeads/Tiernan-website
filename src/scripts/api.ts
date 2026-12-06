/** Edge function access. URL and tenant come from <body data-*>, set at build time. */
export const functionsUrl = document.body.dataset.functionsUrl ?? '';
export const tenant = document.body.dataset.tenant ?? 'tiernan';
export const live = Boolean(functionsUrl);

export type ClassStatus = 'open' | 'low' | 'sold_out' | 'closed' | 'past';
export interface Availability {
  session_id: string;
  seats_left: number;
  capacity: number;
  status: ClassStatus;
}

export async function postJson<T>(fn: string, body: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(`${functionsUrl}/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data: T;
  try {
    data = (await res.json()) as T;
  } catch {
    data = {} as T;
  }
  return { ok: res.ok, status: res.status, data };
}

let availability: Promise<Map<string, Availability>> | null = null;

/** One fetch per page load; failures leave the build-time numbers in place. */
export function getAvailability(): Promise<Map<string, Availability>> {
  if (!live) return Promise.resolve(new Map());
  availability ??= fetch(`${functionsUrl}/public-availability?tenant=${encodeURIComponent(tenant)}`)
    .then((r) => (r.ok ? (r.json() as Promise<Availability[]>) : []))
    .then((rows) => new Map(rows.map((r) => [r.session_id, r])))
    .catch(() => new Map());
  return availability;
}

export function seatsText(a: Availability): string {
  if (a.status === 'sold_out') return '';
  if (a.status === 'closed') return 'Booking closed';
  if (a.status === 'past') return 'This class has ended';
  return `${a.seats_left} of ${a.capacity} seats left`;
}
