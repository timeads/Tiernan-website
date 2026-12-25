/** Small helpers the section components share. */
import { livePreview } from './config';
import type { Section, Theme } from './types';

/** `on-*` drives buttons and focus rings (global.css); `theme-*` the colors of the block. */
export const themeClasses = (theme: Theme) => [theme === 'indigo' ? 'on-dark' : `on-${theme}`, `theme-${theme}`];

/** id (anchor) and, on the live preview only, data-section-id for click-to-edit (§4.5). */
export const sectionAttrs = (s: Pick<Section, 'id' | 'anchor'>) => ({
  id: s.anchor ?? undefined,
  'data-section-id': livePreview ? s.id : undefined,
});

/** "Visit the studio" → ["Visit the", "studio"]: the last word drops to the pink second line. */
export function splitLastWord(text: string): [string, string] {
  const t = text.trim();
  const i = t.lastIndexOf(' ');
  return i === -1 ? [t, ''] : [t.slice(0, i).trim(), t.slice(i + 1)];
}
