/** Classes sections: refresh seats on each class row, and each date on a class card (§4.7), from the suite. */
import { getAvailability, labels, seatsText, type Availability } from './api';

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
  if (price) price.textContent = a.status === 'sold_out' ? labels.soldOut : priceText;
  if (seats) {
    seats.textContent = seatsText(a);
    seats.classList.toggle('low', a.status === 'low');
  }
  if (!btn) return;
  if (a.status === 'sold_out') setButton(btn, labels.waitlist, `${href}#waitlist`, true, context);
  else if (a.status === 'closed' || a.status === 'past') setButton(btn, 'Details', href, true, context);
  else setButton(btn, labels.book, href, false, context);
}

/** A class in the month calendar (components/ClassCalendar.astro): its status word and link. */
function applyCalendar(link: HTMLAnchorElement, a: Availability) {
  const { href = '#' } = link.dataset;
  link.dataset.status = a.status;
  link.href = a.status === 'sold_out' ? `${href}#waitlist` : href;
  const word = a.status === 'sold_out' ? 'sold out' : a.status === 'closed' || a.status === 'past' ? 'booking closed' : '';
  const status = link.querySelector<HTMLElement>('[data-cal-status]');
  if (status) status.textContent = word ? ` · ${word}` : '';
}

export async function initLiveRows() {
  const rows = document.querySelectorAll<HTMLElement>('.class[data-session-id], .cdate[data-session-id]');
  const events = document.querySelectorAll<HTMLAnchorElement>('.cal-ev[data-session-id]');
  if (!rows.length && !events.length) return;
  const map = await getAvailability();
  rows.forEach((row) => {
    const a = map.get(row.dataset.sessionId!);
    if (a) apply(row, a);
  });
  events.forEach((link) => {
    const a = map.get(link.dataset.sessionId!);
    if (a) applyCalendar(link, a);
  });
}
