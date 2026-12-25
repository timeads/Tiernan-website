/**
 * Live preview only (DATA_CONTRACT.md §4.5): talks to the suite's editor around the frame.
 *  - `site-preview:reload` → reload in place, keeping the scroll position.
 *  - a click in a section → `site-preview:select` { section, page } to the editor.
 *  - `site-preview:show` { section } → scroll to that section.
 * Only the origins in FRAME_ANCESTORS (on <body data-preview-origins>) are listened to or
 * posted to; `'self'` means this page's own origin.
 */
const SCROLL_KEY = 'site-preview:scroll';

export function initLivePreview() {
  const body = document.body;
  const origins = (body.dataset.previewOrigins ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((o) => (o === "'self'" ? location.origin : o));
  const page = body.dataset.pageSlug ?? '';

  // Back where we were before the last reload.
  try {
    const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? 'null') as { path: string; y: number } | null;
    sessionStorage.removeItem(SCROLL_KEY);
    if (saved && saved.path === location.pathname + location.search) {
      window.scrollTo({ top: saved.y, behavior: 'instant' });
    }
  } catch {
    // Storage blocked in this frame: reload at the top.
  }

  const sectionById = (id: string) => document.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(id)}"]`);

  window.addEventListener('message', (event: MessageEvent) => {
    if (!origins.includes(event.origin)) return;
    const data = event.data as { type?: unknown; section?: unknown } | null;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'site-preview:reload') {
      try {
        sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ path: location.pathname + location.search, y: window.scrollY }));
      } catch {
        // ignore
      }
      location.reload();
    } else if (data.type === 'site-preview:show' && typeof data.section === 'string') {
      const el = sectionById(data.section);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.remove('preview-flash');
      void el.offsetWidth;
      el.classList.add('preview-flash');
    }
  });

  if (window.parent === window) return;
  document.addEventListener('click', (event) => {
    const el = (event.target as Element | null)?.closest<HTMLElement>('[data-section-id]');
    if (!el) return;
    const message = { type: 'site-preview:select', section: el.dataset.sectionId, page };
    // postMessage drops the message unless the parent is at that origin.
    for (const origin of origins) window.parent.postMessage(message, origin);
  });
}
