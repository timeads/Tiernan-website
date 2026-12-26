/**
 * The header menu she arranges herself (DATA_CONTRACT.md §4.6), MenuBar.astro.
 *  - Desktop submenus: open on mouse hover, on keyboard focus and on a click/tap of the toggle
 *    (aria-expanded). Escape closes and puts focus back on the toggle; a click outside closes.
 *    Without this script CSS opens them on :hover / :focus-within instead.
 *  - Phones: a link in the "Menu" disclosure closes it.
 *  - Home: the item for the section in view turns pink, and so does its parent.
 */
type State = 'closed' | 'hover' | 'open';

export function initMenu() {
  const nav = document.querySelector<HTMLElement>('[data-menu]');
  if (!nav) return;
  nav.dataset.js = '';

  const groups = [...nav.querySelectorAll<HTMLElement>('[data-sub]')];
  const state = new Map<HTMLElement, State>();
  const toggleOf = (g: HTMLElement) => g.querySelector<HTMLButtonElement>(':scope > [data-sub-toggle]')!;
  const set = (g: HTMLElement, s: State) => {
    const opening = s !== 'closed' && state.get(g) === 'closed';
    state.set(g, s);
    g.classList.toggle('is-open', s !== 'closed');
    toggleOf(g).setAttribute('aria-expanded', String(s !== 'closed'));
    if (opening) keepOnScreen(g);
  };
  // The panel hangs from its item's left edge (the last two from the right edge); when the
  // row wraps on a narrow window, flip it if it would run off the screen.
  const keepOnScreen = (g: HTMLElement) => {
    const sub = g.querySelector<HTMLElement>(':scope > .sub');
    if (!sub) return;
    sub.classList.remove('to-left', 'to-right');
    const r = sub.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    if (r.right > width) sub.classList.add('to-left');
    else if (r.left < 0) sub.classList.add('to-right');
  };
  const closeAll = (keep?: HTMLElement) => {
    for (const g of groups) if (g !== keep && state.get(g) !== 'closed') set(g, 'closed');
  };
  // Focus moved back to a toggle by Escape must not open its submenu again.
  let refocusing = false;

  for (const g of groups) {
    state.set(g, 'closed');
    toggleOf(g).setAttribute('aria-expanded', 'false');
    g.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || state.get(g) !== 'closed') return;
      closeAll(g);
      set(g, 'hover');
    });
    g.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse' || state.get(g) !== 'hover') return;
      // Keyboard focus inside keeps it open (its links would vanish under the focus).
      set(g, g.querySelector(':focus-visible') ? 'open' : 'closed');
    });
    g.addEventListener('focusin', (e) => {
      if (refocusing || state.get(g) !== 'closed') return;
      if (!(e.target as HTMLElement).matches(':focus-visible')) return;
      closeAll(g);
      set(g, 'open');
    });
    g.addEventListener('focusout', (e) => {
      if (state.get(g) === 'open' && !g.contains(e.relatedTarget as Node | null)) set(g, 'closed');
    });
    toggleOf(g).addEventListener('click', () => {
      const s = state.get(g);
      if (s === 'open') return set(g, 'closed');
      closeAll(g);
      set(g, 'open'); // from closed, or keeps a hover-opened one open after the mouse leaves
    });
    g.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || state.get(g) === 'closed') return;
      e.preventDefault();
      set(g, 'closed');
      refocusing = true;
      toggleOf(g).focus();
      refocusing = false;
    });
    // A link to a section on this page scrolls without leaving it: close behind it.
    for (const a of g.querySelectorAll('.sub a')) a.addEventListener('click', () => set(g, 'closed'));
  }
  document.addEventListener('click', (e) => {
    if (!nav.contains(e.target as Node)) closeAll();
  });

  const fold = nav.querySelector<HTMLDetailsElement>('[data-fold]');
  if (fold) for (const a of fold.querySelectorAll('a')) a.addEventListener('click', () => (fold.open = false));

  if (nav.dataset.spy === undefined) return;
  // Scroll-spy (home): as Header.astro's, for menu items and their parents.
  const links = [...nav.querySelectorAll<HTMLElement>('[data-nav]')];
  const parents = [...nav.querySelectorAll<HTMLElement>('[data-group]')];
  const setActive = (id: string) => {
    for (const a of links) a.classList.toggle('is-active', a.dataset.nav === id);
    for (const p of parents) {
      const ctl = p.querySelector<HTMLElement>(':scope > [data-parent-ctl]');
      const child = p.querySelector(':scope > ul [data-nav].is-active');
      ctl?.classList.toggle('is-active', Boolean(child) || ctl.dataset.nav === id);
    }
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  const ids = new Set(links.map((a) => a.dataset.nav!).filter((k) => !k.startsWith('page:')));
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  }
}
