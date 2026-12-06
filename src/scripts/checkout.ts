/** Class page: live seats, seat picker and Book a seat → Stripe Checkout. */
import { getAvailability, live, postJson, seatsText, tenant, type Availability } from './api';

const MAX = 4;

interface CheckoutResponse {
  url?: string;
  error?: 'sold_out' | 'not_enough_seats' | string;
  seats_left?: number;
}

export function initCheckout() {
  const card = document.querySelector<HTMLElement>('[data-book-card]');
  if (!card) return;
  const form = card.querySelector<HTMLFormElement>('form')!;
  const select = card.querySelector<HTMLSelectElement>('select[name="seats"]');
  const button = card.querySelector<HTMLButtonElement>('button[type="submit"]');
  const priceEl = card.querySelector<HTMLElement>('[data-price]')!;
  const seatsEl = card.querySelector<HTMLElement>('[data-seats]')!;
  const msg = card.querySelector<HTMLElement>('[data-msg]')!;
  const soldOutBlock = card.querySelector<HTMLElement>('[data-sold-out]')!;
  const sessionId = card.dataset.sessionId!;
  const priceText = card.dataset.priceText ?? '';
  const label = button?.textContent ?? 'Book a seat';

  const setSeatOptions = (left: number) => {
    if (!select) return;
    const max = Math.max(1, Math.min(MAX, left));
    const current = Math.min(Number(select.value) || 1, max);
    select.replaceChildren(
      ...Array.from({ length: max }, (_, i) => {
        const o = new Option(`${i + 1} ${i === 0 ? 'seat' : 'seats'}`, String(i + 1));
        o.selected = i + 1 === current;
        return o;
      }),
    );
  };

  const apply = (a: Availability) => {
    card.dataset.status = a.status;
    priceEl.textContent = a.status === 'sold_out' ? 'Sold out' : priceText;
    seatsEl.textContent = seatsText(a);
    seatsEl.classList.toggle('low', a.status === 'low');
    const bookable = a.status === 'open' || a.status === 'low';
    form.hidden = !bookable;
    soldOutBlock.hidden = a.status !== 'sold_out';
    if (bookable) setSeatOptions(a.seats_left);
  };

  const reset = () => {
    if (!button) return;
    button.disabled = false;
    button.removeAttribute('aria-busy');
    button.textContent = label;
  };

  const say = (html: string) => {
    msg.innerHTML = html;
  };

  getAvailability().then((m) => {
    const a = m.get(sessionId);
    if (a) apply(a);
  });

  // Coming back from Stripe with the back button restores the page from bfcache.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) reset();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!button || button.disabled) return;
    say('');
    if (!live) {
      say('Booking isn’t connected on this preview yet.');
      return;
    }
    const seats = Number(select?.value ?? 1);
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'Opening checkout…';
    try {
      const { ok, data } = await postJson<CheckoutResponse>('create-checkout', { tenant, session_id: sessionId, seats });
      if (ok && data.url) {
        window.location.assign(data.url);
        return;
      }
      reset();
      if (data.error === 'sold_out') {
        apply({ session_id: sessionId, seats_left: 0, capacity: 0, status: 'sold_out' });
        say('That class just sold out. <a href="/#news">Get notified</a> when the next one opens.');
      } else if (data.error === 'not_enough_seats' && typeof data.seats_left === 'number') {
        setSeatOptions(data.seats_left);
        const n = data.seats_left;
        say(`Only ${n} ${n === 1 ? 'seat' : 'seats'} left. Choose fewer seats.`);
      } else {
        say('Something went wrong opening checkout. Please try again.');
      }
    } catch {
      reset();
      say('Couldn’t reach checkout. Check your connection and try again.');
    }
  });
}
