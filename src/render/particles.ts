/** Object-light particle system for sparkles, petals and liquid droplets. */
import { clamp } from '@/core/math';
import { glowSprite } from './sprites';

type Kind = 'spark' | 'petal' | 'drop';

interface Particle {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  rotation: number;
  spin: number;
  phase: number;
}

export interface SparkOptions {
  /** Extra upward velocity. */
  readonly lift?: number;
  readonly gravity?: number;
  readonly size?: number;
}

const MAX_PARTICLES = 900;

export class ParticleSystem {
  private readonly particles: Particle[] = [];

  get count(): number {
    return this.particles.length;
  }

  spark(x: number, y: number, color: string, count: number, speed: number, opts: SparkOptions = {}): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.8);
      this.add({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - (opts.lift ?? 0),
        gravity: opts.gravity ?? 60,
        maxLife: 0.6 + Math.random() * 0.7,
        size: opts.size ?? 2 + Math.random() * 3,
        color,
      });
    }
  }

  /** Celebration shower falling from the top of the screen. */
  petalShower(count: number, colors: readonly string[], width: number, height: number): void {
    for (let i = 0; i < count; i++) {
      this.add({
        kind: 'petal',
        x: Math.random() * width,
        y: -20 - Math.random() * height * 0.5,
        vx: (Math.random() - 0.5) * 30,
        vy: 40 + Math.random() * 60,
        gravity: 0,
        maxLife: 4 + Math.random() * 2,
        size: 5 + Math.random() * 5,
        color: colors[i % colors.length] as string,
        spin: (Math.random() - 0.5) * 4,
      });
    }
  }

  /** A single slow petal drifting through the scene. */
  driftingPetal(width: number): void {
    this.add({
      kind: 'petal',
      x: Math.random() * width,
      y: -10,
      vx: (Math.random() - 0.5) * 14,
      vy: 18 + Math.random() * 16,
      gravity: 0,
      maxLife: 14,
      size: 3 + Math.random() * 3,
      color: Math.random() < 0.5 ? '#ffd6ea' : '#ffffff',
      spin: (Math.random() - 0.5) * 2,
    });
  }

  droplet(x: number, y: number, color: string, spread: number): void {
    this.add({
      kind: 'drop',
      x: x + (Math.random() - 0.5) * spread,
      y,
      vx: (Math.random() - 0.5) * 50,
      vy: -30 - Math.random() * 60,
      gravity: 420,
      maxLife: 0.35,
      size: 1.5 + Math.random() * 1.8,
      color,
    });
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i] as Particle;
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.kind === 'petal') {
        p.phase += dt * 2;
        p.x += (p.vx + Math.sin(p.phase) * 30) * dt;
        p.rotation += p.spin * dt;
      } else {
        p.x += p.vx * dt;
        p.vx *= Math.exp(-dt * 1.5);
      }
      p.y += p.vy * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const k = 1 - p.life / p.maxLife;
      if (p.kind === 'petal') {
        ctx.globalAlpha = Math.min(1, k * 2) * 0.9;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(1, 0.55 + 0.45 * Math.sin(p.phase * 1.7));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, 7);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'drop') {
        ctx.globalAlpha = k;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, 7);
        ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k;
        const s = p.size * 4;
        ctx.drawImage(glowSprite(p.color), p.x - s, p.y - s, s * 2, s * 2);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.35 * k + 0.3, 0, 7);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.globalAlpha = 1;
  }

  private add(p: Omit<Particle, 'life' | 'rotation' | 'spin' | 'phase'> & Partial<Particle>): void {
    if (this.particles.length >= MAX_PARTICLES) return;
    this.particles.push({
      life: 0,
      rotation: Math.random() * 7,
      spin: 0,
      phase: Math.random() * 7,
      ...p,
      maxLife: clamp(p.maxLife, 0.05, 30),
    });
  }
}
