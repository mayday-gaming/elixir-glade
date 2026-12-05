/** Flyweight: one cached radial-glow sprite per colour, reused by thousands of draws. */
import { rgba } from '@/core/color';

const cache = new Map<string, HTMLCanvasElement>();
const SIZE = 64;

export function glowSprite(color: string): HTMLCanvasElement {
  const cached = cache.get(color);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const half = SIZE / 2;
  const gradient = g.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, rgba(color, 1));
  gradient.addColorStop(0.25, rgba(color, 0.55));
  gradient.addColorStop(1, rgba(color, 0));
  g.fillStyle = gradient;
  g.fillRect(0, 0, SIZE, SIZE);
  cache.set(color, canvas);
  return canvas;
}
