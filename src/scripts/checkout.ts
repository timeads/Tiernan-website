/**
 * Class page: live seats, and the booking and waitlist forms. Both forms post
 * straight to Maker Business Suite (they work without JS); this only checks
 * the fields, shows "Opening checkout…" and reads the suite's answer from the URL.
 */
import { getAvailability, getJoinsList, labels, live, seatsText, type Availability } from './api';

/** lib/config.ts MAX_SEATS_PER_BOOKING: the suite refuses more than 10 seats a booking. */
const MAX = 10;

const ERRORS: Record<string, string> = {
  details: 'Check your name and email, then try again.',
  full: 'Not enough seats left for that. Choose fewer seats, or join the waitlist.',
  taken: 'Not enough seats left for that. Choose fewer seats, or join the waitlist.',
  gone: 'That date isn’t open for booking any more.',
  closed: 'Online booking for this class has closed. Get in touch and we’ll see what we can do.',
  payments_off: 'Online booking isn’t open right now. Please email to book a seat.',
  failed: 'Something went wrong opening checkout. Please try again.',
};
const NOTICES: Record<string, string> = {
  cancelled: 'Checkout cancelled. You haven’t been charged.',
  waitlisted: 'You’re on the waitlist. We’ll email you if a seat opens up.',
};

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export function initCheckout() {
  const card = document.querySelector<HTMLElement>('[data-book-card]');
  if (!card) return;
  const bookForm = card.querySelector<HTMLFormElement>('form[data-book-form]')!;
  const waitForm = card.querySelector<HTMLFormElement>('form[data-waitlist-form]')!;
  const select = bookForm.querySelector<HTMLSelectElement>('select[name="seats"]');
  const priceEl = card.querySelector<HTMLElement>('[data-price]')!;
  const seatsEl = card.querySelector<HTMLElement>('[data-seats]')!;
  const msg = card.querySelector<HTMLElement>('[data-msg]')!;
  const sessionId = card.dataset.sessionId!;
  const priceText = card.dataset.priceText ?? '';
  let latest: Availability | null = null;

  const say = (text: string, tone: 'error' | 'ok' | '' = '') => {
    msg.textContent = text;
    msg.dataset.tone = tone;
  };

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
    latest = a;
    card.dataset.status = a.status;
    priceEl.textContent = a.status === 'sold_out' ? labels.soldOut : priceText;
    seatsEl.textContent = seatsText(a);
    seatsEl.classList.toggle('low', a.status === 'low');
    const bookable = a.status === 'open' || a.status === 'low';
    bookForm.hidden = !bookable;
    waitForm.hidden = a.status !== 'sold_out';
    if (bookable) setSeatOptions(a.seats_left);
  };

  // The suite sends people back here with ?error= or ?notice= (see docs/DATA_CONTRACT.md).
  const params = new URLSearchParams(location.search);
  const error = params.get('error');
  const notice = params.get('notice');
  if (error) say(ERRORS[error] ?? ERRORS.failed!, 'error');
  else if (notice && NOTICES[notice]) say(NOTICES[notice]!, 'ok');

  // The list notice follows the suite's setting now, not only at build time.
  const joinsNote = document.querySelector<HTMLElement>('[data-joins-list]');
  if (joinsNote) getJoinsList().then((on) => { if (on !== null) joinsNote.hidden = !on; });

  getAvailability().then((m) => {
    const a = m.get(sessionId);
    if (!a) return;
    apply(a);
    if ((error === 'full' || error === 'taken') && a.status !== 'sold_out') {
      say(`Only ${a.seats_left} ${a.seats_left === 1 ? 'seat' : 'seats'} left. Choose fewer seats.`, 'error');
    }
  });

  const guard = (form: HTMLFormElement, busyText: string) => {
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const label = button.textContent ?? '';
    // With JS we show our own messages; without it the browser's required/email checks apply.
    form.noValidate = true;
    const reset = () => {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.textContent = label;
    };
    // Back from Stripe with the browser's back button restores the page from bfcache.
    window.addEventListener('pageshow', (e) => e.persisted && reset());

    form.addEventListener('submit', (e) => {
      const name = form.querySelector<HTMLInputElement>('input[name="name"]')!;
      const email = form.querySelector<HTMLInputElement>('input[name="email"]')!;
      for (const el of [name, email]) el.removeAttribute('aria-invalid');
      if (!live) {
        e.preventDefault();
        say('Booking isn’t connected on this preview yet.', 'error');
        return;
      }
      if (!name.value.trim()) {
        e.preventDefault();
        name.setAttribute('aria-invalid', 'true');
        name.focus();
        say('Enter your name.', 'error');
        return;
      }
      if (!isEmail(email.value.trim())) {
        e.preventDefault();
        email.setAttribute('aria-invalid', 'true');
        email.focus();
        say('Enter a valid email address.', 'error');
        return;
      }
      if (form === bookForm && latest && select && Number(select.value) > latest.seats_left) {
        e.preventDefault();
        setSeatOptions(latest.seats_left);
        say(`Only ${latest.seats_left} ${latest.seats_left === 1 ? 'seat' : 'seats'} left. Choose fewer seats.`, 'error');
        return;
      }
      if (button.disabled) {
        e.preventDefault();
        return;
      }
      say('');
      // Let the browser post the form; disable on the next tick so the submit still goes through.
      setTimeout(() => {
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        button.textContent = busyText;
      });
    });
  };

  guard(bookForm, 'Opening checkout…');
  guard(waitForm, 'Adding you…');
}
