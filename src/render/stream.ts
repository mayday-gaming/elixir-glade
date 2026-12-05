/** The ribbon of liquid between two vials: tapered, glossy, with flowing highlights. */
import { glowSprite } from './sprites';

export interface Stream {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Visible portion along the curve, 0…1. */
  tail: number;
  head: number;
  width: number;
  color: string;
  dir: 1 | -1;
}

export function drawStream(ctx: CanvasRenderingContext2D, s: Stream, unit: number, time: number): void {
  if (s.head <= s.tail + 0.01) return;
  const cx = s.x0 + s.dir * unit * 0.38;
  const cy = s.y0 - unit * 0.02;
  const at = (t: number): [number, number] => {
    const m = 1 - t;
    return [m * m * s.x0 + 2 * m * t * cx + t * t * s.x1, m * m * s.y0 + 2 * m * t * cy + t * t * s.y1];
  };
  const N = 26;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  const centre: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = s.tail + ((s.head - s.tail) * i) / N;
    const p = at(t);
    const p1 = at(Math.min(1, t + 0.01));
    const p0 = at(Math.max(0, t - 0.01));
    let tx = p1[0] - p0[0];
    let ty = p1[1] - p0[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const w = (s.width * (1 - 0.42 * t) * (0.88 + 0.12 * Math.sin(time * 38 - t * 14))) / 2;
    left.push([p[0] - ty * w, p[1] + tx * w]);
    right.push([p[0] + ty * w, p[1] - tx * w]);
    centre.push(p);
  }

  ctx.beginPath();
  left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = right.length - 1; i >= 0; i--)
    ctx.lineTo((right[i] as [number, number])[0], (right[i] as [number, number])[1]);
  ctx.closePath();
  ctx.fillStyle = s.color;
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.beginPath();
  const off = s.dir * s.width * 0.13;
  centre.forEach(([x, y], i) => (i ? ctx.lineTo(x - off, y) : ctx.moveTo(x - off, y)));
  ctx.strokeStyle = 'rgba(255,255,255,.3)';
  ctx.lineWidth = s.width * 0.2;
  ctx.stroke();
  ctx.setLineDash([s.width * 0.45, s.width * 1.5]);
  ctx.lineDashOffset = -time * 280;
  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.lineWidth = s.width * 0.1;
  ctx.stroke();
  ctx.setLineDash([]);

  if (s.head > 0.95 && s.tail < 0.5) {
    const end = centre[centre.length - 1] as [number, number];
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ctx.drawImage(glowSprite(s.color), end[0] - unit * 0.55, end[1] - unit * 0.3, unit * 1.1, unit * 0.6);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
