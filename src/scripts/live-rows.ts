/** Home page: refresh seats on each class row from public-availability. */
import { getAvailability, seatsText, type Availability } from './api';

const NOTIFY_HREF = '/#news'; // Phase 6 swaps this for the waitlist.

function setButton(btn: HTMLAnchorElement, text: string, href: string, ghost: boolean, context: string) {
  btn.href = href;
  btn.classList.toggle('ghost', ghost);
  btn.textContent = text;
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = `: ${context}`;
  btn.append(sr);
}

function apply(row: HTMLElement, a: Availability) {
  const price = row.querySelector<HTMLElement>('[data-price]');
  const seats = row.querySelector<HTMLElement>('[data-seats]');
  const btn = row.querySelector<HTMLAnchorElement>('[data-book]');
  const { priceText = '', href = '#', context = '' } = row.dataset;
  row.dataset.status = a.status;
  if (price) price.textContent = a.status === 'sold_out' ? 'Sold out' : priceText;
  if (seats) {
    seats.textContent = seatsText(a);
    seats.classList.toggle('low', a.status === 'low');
  }
  if (!btn) return;
  if (a.status === 'sold_out') setButton(btn, 'Get notified', NOTIFY_HREF, true, context);
  else if (a.status === 'closed' || a.status === 'past') setButton(btn, 'Details', href, true, context);
  else setButton(btn, 'Book a seat', href, false, context);
}

export async function initLiveRows() {
  const rows = document.querySelectorAll<HTMLElement>('.class[data-session-id]');
  if (!rows.length) return;
  const map = await getAvailability();
  rows.forEach((row) => {
    const a = map.get(row.dataset.sessionId!);
    if (a) apply(row, a);
  });
}
