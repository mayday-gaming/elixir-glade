/** Fireflies behind the vials and soft out-of-focus bokeh in front of them. */
import { clamp } from '@/core/math';
import type { Camera } from './camera';
import { glowSprite } from './sprites';

interface Mote {
  x: number;
  y: number;
  phase: number;
  size: number;
  speed: number;
}

interface Bokeh {
  x: number;
  y: number;
  radius: number;
  phase: number;
  speed: number;
}

export class Ambient {
  private motes: Mote[] = [];
  private bokeh: Bokeh[] = [];

  seed(width: number, height: number): void {
    const n = Math.round(clamp((width * height) / 16000, 14, 40));
    this.motes = Array.from({ length: n }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      phase: Math.random() * 7,
      size: 1.5 + Math.random() * 2.5,
      speed: 0.3 + Math.random() * 0.7,
    }));
    this.bokeh = Array.from({ length: 5 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 22 + Math.random() * 40,
      phase: Math.random() * 7,
      speed: 0.1 + Math.random() * 0.2,
    }));
  }

  update(dt: number, time: number, width: number, height: number): void {
    for (const m of this.motes) {
      m.x += Math.sin(time * m.speed + m.phase) * 12 * dt;
      m.y += Math.cos(time * m.speed * 0.8 + m.phase) * 9 * dt - 3 * dt;
      if (m.y < -10) {
        m.y = height + 10;
        m.x = Math.random() * width;
      }
    }
  }

  drawFireflies(ctx: CanvasRenderingContext2D, time: number, camera: Camera, glow: string): void {
    ctx.globalCompositeOperation = 'lighter';
    const sprite = glowSprite(glow);
    for (const m of this.motes) {
      ctx.globalAlpha = (0.25 + 0.75 * Math.pow(Math.sin(time * m.speed * 2 + m.phase), 2)) * 0.75;
      const s = m.size * 6;
      ctx.drawImage(sprite, m.x - s - camera.x * 0.7, m.y - s - camera.y * 0.7, s * 2, s * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  drawBokeh(ctx: CanvasRenderingContext2D, time: number, camera: Camera, glow: string): void {
    ctx.globalCompositeOperation = 'lighter';
    const sprite = glowSprite(glow);
    for (const b of this.bokeh) {
      ctx.globalAlpha = 0.05 + 0.05 * Math.sin(time * b.speed * 3 + b.phase);
      const x = b.x + Math.sin(time * b.speed + b.phase) * 30 + camera.x * 1.4;
      const y = b.y + Math.cos(time * b.speed * 0.7 + b.phase) * 20 + camera.y * 1.4;
      ctx.drawImage(sprite, x - b.radius, y - b.radius, b.radius * 2, b.radius * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
}
