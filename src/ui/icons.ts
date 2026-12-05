/** Inline SVG icons (stroke-based, inherit `currentColor`). */
import type { PowerId } from '@/game/types';

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const PowerIcons: Record<PowerId, string> = {
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  flask: svg(
    '<path d="M9 3h6M10 3v6.5L5.6 17a2.5 2.5 0 0 0 2.2 3.8h8.4a2.5 2.5 0 0 0 2.2-3.8L14 9.5V3"/><path d="M7.5 15h9"/><path d="M19.5 3v3M18 4.5h3"/>',
  ),
  hint: svg(
    '<path d="M12 21a4 4 0 0 0 4-4c0-2.5-4-6-4-6s-4 3.5-4 6a4 4 0 0 0 4 4z"/><path d="M8.5 9C6 8.5 4 6.5 4.5 4c2.5 0 4.5 2 5 4.5M15.5 9c2.5-.5 4.5-2.5 4-5-2.5 0-4.5 2-5 4.5"/><circle cx="12" cy="17" r="1.2" fill="currentColor"/>',
  ),
  moon: svg(
    '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M17 3.5v2.5M15.75 4.75h2.5"/>',
  ),
  swirl: svg(
    '<path d="M12 12.5a1.5 1.5 0 1 1 1.5-1.5 3.5 3.5 0 1 1-3.5-3.5 5.5 5.5 0 1 1-5.5 5.5A7.5 7.5 0 0 1 12 5.5"/>',
  ),
  magic: svg(
    '<path d="m4 20 10-10"/><path d="M17 3l.9 2.1L20 6l-2.1.9L17 9l-.9-2.1L14 6l2.1-.9z"/><path d="M20 12v2M19 13h2M10 3v2M9 4h2"/>',
  ),
};

export const UiIcons = {
  soundOn: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
  soundOff: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
  petal: '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#petal"/></svg>',
  calendar: svg(
    '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/><path d="m12 12.6.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" fill="currentColor" stroke="none"/>',
  ),
} as const;
