/**
 * The full pour choreography, as a self-contained animation object:
 * lift-off on an arc → tilt until the liquid reaches the lip → pour (stream, ripples,
 * bubbles, droplets) → fly home on an arc → land with a small bounce.
 */
import type { PourResult } from '@/core/board';
import { HIDDEN_COLOR } from '@/core/palette';
import { clamp, Easing, lerp } from '@/core/math';
import type { Layer } from '@/core/types';
import { pourAngle, type VialMetrics } from './layout';
import type { ParticleSystem } from './particles';
import type { Stream } from './stream';
import type { VialView, ViewAnimation } from './vial-view';

export interface PourAnimationOptions {
  readonly source: VialView;
  readonly target: VialView;
  readonly result: PourResult;
  readonly metrics: VialMetrics;
  readonly palette: readonly string[];
  readonly viewportWidth: number;
  readonly streams: Stream[];
  readonly particles: ParticleSystem;
  /** Layers of the two vials after the pour, read when the animation settles. */
  readonly finalLayers: (index: number) => readonly Readonly<Layer>[];
  /** Called for each unit that lands, with the target's new fill level (for sound). */
  readonly onUnitPoured: (fillLevel: number) => void;
  readonly onComplete: () => void;
}

const LIFT_TIME = 0.4;
const RETURN_TIME = 0.42;
const pourTime = (amount: number) => 0.22 + 0.15 * amount;

export class PourAnimation implements ViewAnimation {
  private t = 0;
  private unitsPlayed = 0;
  private rippleTimer = 0;
  private returning = false;
  private readonly startX: number;
  private readonly startY: number;
  private readonly startFill: number;
  private readonly startAngle: number;
  private readonly sourceCount: number;
  private readonly targetCount: number;
  private readonly stream: Stream;

  constructor(private readonly o: PourAnimationOptions) {
    const { source: s, target: t, result, metrics: m } = o;
    s.dir = t.homeX > o.viewportWidth / 2 ? 1 : -1;
    this.startFill = s.fill;
    this.startAngle = pourAngle(this.startFill, m, s.body);
    this.sourceCount = s.layers.length;
    this.startX = s.x;
    this.startY = s.y + s.lift;
    s.y = this.startY;
    s.lift = 0;
    s.liftVelocity = 0;
    s.liftTarget = 0;
    s.scaleTarget = 1.05;

    this.targetCount = t.layers.length;
    for (let q = 0; q < result.amount; q++) {
      t.layers.push({ color: result.color, amount: 0, hidden: false, from: null, reveal: 1 });
    }
    this.stream = {
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 0,
      tail: 0,
      head: 0,
      width: m.width * 0.2,
      color: o.palette[result.color] ?? '#ffffff',
      dir: s.dir,
    };
    o.streams.push(this.stream);
  }

  update(dt: number): boolean {
    const { source: s, target: t, result, metrics: m } = this.o;
    const k = result.amount;
    const P = pourTime(k);
    this.t += dt;
    const lipX = t.homeX - s.dir * m.width * 0.16 - (s.dir * m.width) / 2;
    const lipY = t.homeY - m.width * 1.25;

    if (this.t < LIFT_TIME) {
      const u = this.t / LIFT_TIME;
      const e = Easing.inOutCubic(u);
      s.x = lerp(this.startX, lipX, e);
      s.y = lerp(this.startY, lipY, e) - Math.sin(Math.PI * e) * m.width * 0.8;
      s.angle = this.startAngle * Easing.inOutCubic(clamp((u - 0.22) / 0.78, 0, 1));
    } else if (this.t < LIFT_TIME + P) {
      const poured = k * Easing.inOutSine((this.t - LIFT_TIME) / P);
      s.x = lipX;
      s.y = lipY;
      for (let q = 0; q < k; q++) {
        const from = s.layers[this.sourceCount - 1 - q];
        if (from) from.amount = 1 - clamp(poured - q, 0, 1);
        const to = t.layers[this.targetCount + q];
        if (to) to.amount = clamp(poured - q, 0, 1);
      }
      s.angle = pourAngle(this.startFill - poured, m, s.body);
      this.stream.head = clamp((this.t - LIFT_TIME) / 0.08, 0, 1);
      this.stream.tail = 0;
      t.wave = Math.max(t.wave, 0.5);
      this.rippleTimer -= dt;
      if (this.rippleTimer <= 0 && this.stream.head > 0.9) {
        this.rippleTimer = 0.13;
        t.ripples.push({ t: 0 });
      }
      if (Math.floor(poured + 0.15) > this.unitsPlayed && this.unitsPlayed < k) {
        this.unitsPlayed++;
        this.o.onUnitPoured(this.targetCount + this.unitsPlayed);
      }
      if (Math.random() < 0.55)
        this.o.particles.droplet(this.stream.x1, this.stream.y1, this.stream.color, m.width * 0.3);
      if (Math.random() < 0.2) t.addBubble(m);
    } else if (this.t < LIFT_TIME + P + RETURN_TIME) {
      if (!this.returning) this.beginReturn();
      const e = Easing.inOutCubic((this.t - LIFT_TIME - P) / RETURN_TIME);
      const endAngle = pourAngle(this.startFill - k, m, s.body);
      s.x = lerp(lipX, s.homeX, e);
      s.y = lerp(lipY, s.homeY, e) - Math.sin(Math.PI * e) * m.width * 0.55;
      s.angle = endAngle * (1 - Easing.inOutCubic(clamp(e / 0.8, 0, 1)));
      this.stream.tail = clamp((this.t - LIFT_TIME - P) / 0.15, 0, 1);
    } else {
      this.finish();
      return true;
    }

    if (this.t >= LIFT_TIME) {
      this.stream.x0 = s.x + s.dir * (m.width / 2) * s.scale - s.dir * (m.width / 2) * (1 - s.scale);
      this.stream.y0 = s.y - (s.scale - 1) * s.body * 0.5;
      this.stream.x1 = t.homeX + s.dir * m.width * 0.04;
      this.stream.y1 = t.y + t.lift + t.body - t.fill * m.segment;
    }
    return false;
  }

  complete(): void {
    this.o.onComplete();
  }

  private beginReturn(): void {
    const { source: s, target: t, result, palette, particles } = this.o;
    this.returning = true;
    s.scaleTarget = 1;
    s.layers.length = Math.max(0, this.sourceCount - result.amount);
    for (let q = 0; q < result.amount; q++) {
      const layer = t.layers[this.targetCount + q];
      if (layer) layer.amount = 1;
    }
    if (result.revealedBelow) {
      const uncovered = s.layers[s.layers.length - 1];
      if (uncovered) {
        uncovered.hidden = false;
        uncovered.from = HIDDEN_COLOR;
        uncovered.reveal = 0;
        particles.spark(s.x, s.y + s.body * 0.4, palette[uncovered.color] ?? '#fff', 12, 80);
      }
    }
    s.wave = 0.8;
  }

  private finish(): void {
    const { source: s, target: t, result, streams } = this.o;
    s.x = s.homeX;
    s.y = s.homeY;
    s.angle = 0;
    s.liftVelocity = this.o.metrics.width * 2.6;
    s.wave = Math.max(s.wave, 0.6);
    const index = streams.indexOf(this.stream);
    if (index >= 0) streams.splice(index, 1);
    // Re-sync with the model, keeping any reveal cross-fade still in progress.
    const previous = s.layers;
    s.setLayers(this.o.finalLayers(result.from));
    s.layers.forEach((l, q) => {
      const old = previous[q];
      if (old) {
        l.from = old.from;
        l.reveal = old.reveal;
      }
    });
    t.setLayers(this.o.finalLayers(result.to));
  }
}
