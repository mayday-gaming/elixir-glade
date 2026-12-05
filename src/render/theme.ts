/** Six moods for the glade; each level shifts their hue so no two glades look alike. */
import { hueShift } from '@/core/color';
import type { Level } from '@/core/types';

export interface Theme {
  /** Horizon → zenith. */
  readonly sky: readonly [string, string, string];
  /** Far → near hills. */
  readonly hills: readonly [string, string, string];
  readonly glow: string;
  readonly stars: number;
  readonly moon: boolean;
  readonly aurora: boolean;
}

const BASE_THEMES: readonly Theme[] = [
  {
    sky: ['#ffe3ec', '#cdb8ff', '#6f5cc9'],
    hills: ['#7363c2', '#4d3f96', '#2f2668'],
    glow: '#fff3d1',
    stars: 0,
    moon: false,
    aurora: false,
  },
  {
    sky: ['#ffc49b', '#e39bc4', '#57479a'],
    hills: ['#7a4f9a', '#55347a', '#331f52'],
    glow: '#ffe0b0',
    stars: 0.3,
    moon: false,
    aurora: false,
  },
  {
    sky: ['#33449a', '#151d55', '#070a24'],
    hills: ['#222b6a', '#151b49', '#0b0f2e'],
    glow: '#eef0ff',
    stars: 1,
    moon: true,
    aurora: false,
  },
  {
    sky: ['#dcf2d6', '#86c2ad', '#2c5f63'],
    hills: ['#3f7a62', '#2c5c4c', '#1a3d35'],
    glow: '#f4ffd8',
    stars: 0,
    moon: false,
    aurora: false,
  },
  {
    sky: ['#cfeeff', '#7fb4e8', '#3a5fa6'],
    hills: ['#3d6aa0', '#2b4f80', '#1a345c'],
    glow: '#ffffff',
    stars: 0.15,
    moon: true,
    aurora: false,
  },
  {
    sky: ['#13546a', '#0a2840', '#040d1f'],
    hills: ['#0f3346', '#0a2333', '#051421'],
    glow: '#c8fff0',
    stars: 1,
    moon: true,
    aurora: true,
  },
];

export function themeFor(level: Level): Theme {
  const base = BASE_THEMES[level.themeIndex % BASE_THEMES.length] as Theme;
  const shift = (hex: string) => hueShift(hex, level.hueShift);
  const triple = (t: readonly [string, string, string]) => [shift(t[0]), shift(t[1]), shift(t[2])] as const;
  return { ...base, sky: triple(base.sky), hills: triple(base.hills), glow: shift(base.glow) };
}
