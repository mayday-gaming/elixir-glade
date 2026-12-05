/**
 * Presentation state of one vial: position, springs, tilt, slosh, cork…
 * The Board says *what* is in a vial; the VialView says *how it looks right now*.
 */
import type { ColorId, Layer } from '@/core/types';
import type { VialMetrics } from './layout';

/** A layer as displayed: `amount` animates while pouring, `reveal` cross-fades from `from`. */
export interface DisplayLayer {
  color: ColorId;
  amount: number;
  hidden: boolean;
  from: string | null;
  reveal: number;
}

export interface ViewAnimation {
  /** Advances the animation; returns true when finished. */
  update(dt: number): boolean;
  complete(): void;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  v: number;
}

export class VialView {
  x = 0;
  y = 0;
  homeX = 0;
  homeY = 0;
  /** Body height: smaller spare vials are shorter. */
  body = 200;
  /** Layers this vial can hold. */
  capacity = 4;
  lift = 0;
  liftVelocity = 0;
  liftTarget = 0;
  angle = 0;
  /** Pouring side: +1 pours to the right. */
  dir: 1 | -1 = 1;
  scale = 1;
  scaleTarget = 1;
  tilt = 0;
  layers: DisplayLayer[] = [];
  wave = 0;
  phase = Math.random() * 6;
  slosh = 0;
  private sloshVelocity = 0;
  private prevX = 0;
  private prevVelocityX = 0;
  cork = 0;
  corked = false;
  glow = 0;
  shake = 0;
  appear = 0;
  appearDelay = 0;
  bubbles: Bubble[] = [];
  ripples: { t: number }[] = [];
  animation: ViewAnimation | null = null;

  constructor(readonly index: number) {}

  get fill(): number {
    return this.layers.reduce((sum, l) => sum + l.amount, 0);
  }

  placeAtHome(): void {
    this.x = this.prevX = this.homeX;
    this.y = this.homeY;
  }

  setLayers(source: readonly Readonly<Layer>[], from: string | null = null, reveal = 1): void {
    this.layers = source.map((l) => ({ color: l.color, amount: 1, hidden: l.hidden, from, reveal }));
  }

  addBubble(m: VialMetrics, speed = 1): void {
    this.bubbles.push({
      x: (Math.random() - 0.5) * m.width * 0.55,
      y: this.body - m.width * 0.3,
      r: (1 + Math.random() * 2.2) * (speed < 1 ? 0.7 : 1),
      v: m.width * (speed < 1 ? 0.35 + Math.random() * 0.4 : 0.9 + Math.random()),
    });
  }

  update(dt: number, time: number, selected: boolean, m: VialMetrics): void {
    if (this.appear < 1) {
      if (this.appearDelay > 0) this.appearDelay -= dt;
      else this.appear = Math.min(1, this.appear + dt * 1.6);
    }

    if (this.animation) {
      if (this.animation.update(dt)) {
        const finished = this.animation;
        this.animation = null;
        finished.complete();
      }
    } else {
      const k = 1 - Math.exp(-dt * 11);
      this.x += (this.homeX - this.x) * k;
      this.y += (this.homeY - this.y) * k;
      this.angle += (0 - this.angle) * k;
      // Critically-damped-ish spring for the selection lift and landing bounce.
      const force = (this.liftTarget - this.lift) * 300 - this.liftVelocity * 17;
      this.liftVelocity += force * dt;
      this.lift += this.liftVelocity * dt;
      if (Math.abs(this.liftVelocity) > m.width * 4) {
        this.wave = Math.max(this.wave, Math.min(0.45, Math.abs(this.liftVelocity) / (m.width * 22)));
      }
    }

    // Slosh: the liquid surface reacts to horizontal acceleration like a damped spring.
    if (dt > 0) {
      const vx = (this.x - this.prevX) / dt;
      const ax = (vx - this.prevVelocityX) / dt;
      this.prevX = this.x;
      this.prevVelocityX = vx;
      const push = Math.max(-2.2, Math.min(2.2, ax / 1600));
      this.sloshVelocity += (-this.slosh * 120 - this.sloshVelocity * 6.5 + push * 17) * dt;
      this.slosh = Math.max(-0.45, Math.min(0.45, this.slosh + this.sloshVelocity * dt));
    }

    this.scale += (this.scaleTarget - this.scale) * (1 - Math.exp(-dt * 9));
    this.tilt += ((selected ? Math.sin(time * 2.1) * 0.035 : 0) - this.tilt) * (1 - Math.exp(-dt * 6));
    this.wave *= Math.exp(-dt * 2);
    this.phase += dt * (5 + this.wave * 5);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.6);
    if (this.corked && this.cork < 1) this.cork = Math.min(1, this.cork + dt * 2);
    else if (!this.corked && this.cork > 0) this.cork = Math.max(0, this.cork - dt * 4);
    this.glow += ((this.corked ? 1 : 0) - this.glow) * (1 - Math.exp(-dt * 2.5));
    for (const l of this.layers) if (l.reveal < 1) l.reveal = Math.min(1, l.reveal + dt * 1.8);
    if (this.ripples.length) {
      for (const r of this.ripples) r.t += dt * 1.5;
      this.ripples = this.ripples.filter((r) => r.t < 1);
    }
    if (!this.animation && this.layers.length && Math.random() < dt * 0.35 && this.bubbles.length < 4) {
      this.addBubble(m, 0.5);
    }
    if (this.bubbles.length) {
      const surface = this.body - this.fill * m.segment;
      for (const b of this.bubbles) b.y -= b.v * dt;
      this.bubbles = this.bubbles.filter((b) => b.y > surface + 2);
    }
  }
}
