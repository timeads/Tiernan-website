/**
 * Classes sections with every date: the List / Calendar switch and the calendar's months
 * (components/ClassCalendar.astro). Without JS the switch and calendar stay hidden and the
 * list is the view. The choice is remembered for the visit in sessionStorage.
 */
const KEY = 'classes-view';

function remember(view: string) {
  try {
    sessionStorage.setItem(KEY, view);
  } catch {
    /* private mode: just don't remember */
  }
}
function remembered(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function setupMonths(cal: HTMLElement) {
  const months = [...cal.querySelectorAll<HTMLElement>('.cal-month')];
  const show = (i: number, focus: 'prev' | 'next' | null) => {
    months.forEach((m, j) => (m.hidden = j !== i));
    if (!focus) return;
    // Keep focus on the same arrow, or the other one at either end.
    const month = months[i];
    const same = month.querySelector<HTMLButtonElement>(focus === 'prev' ? '[data-cal-prev]' : '[data-cal-next]');
    const other = month.querySelector<HTMLButtonElement>(focus === 'prev' ? '[data-cal-next]' : '[data-cal-prev]');
    (same && !same.disabled ? same : other)?.focus();
  };
  months.forEach((m, i) => {
    m.querySelector('[data-cal-prev]')?.addEventListener('click', () => i > 0 && show(i - 1, 'prev'));
    m.querySelector('[data-cal-next]')?.addEventListener('click', () => i < months.length - 1 && show(i + 1, 'next'));
  });
  show(0, null);
}

export function initClassCalendars() {
  document.querySelectorAll<HTMLElement>('[data-view-switch]').forEach((sw) => {
    const section = sw.closest('section');
    const list = section?.querySelector<HTMLElement>('[data-class-view-list]');
    const cal = section?.querySelector<HTMLElement>('[data-class-calendar]');
    if (!list || !cal) return;
    setupMonths(cal);
    const buttons = [...sw.querySelectorAll<HTMLButtonElement>('[data-view]')];
    const set = (view: string) => {
      const calendar = view === 'calendar';
      list.hidden = calendar;
      cal.hidden = !calendar;
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    };
    buttons.forEach((b) =>
      b.addEventListener('click', () => {
        set(b.dataset.view!);
        remember(b.dataset.view!);
      }),
    );
    sw.hidden = false;
    set(remembered() === 'calendar' ? 'calendar' : 'list');
  });
}
