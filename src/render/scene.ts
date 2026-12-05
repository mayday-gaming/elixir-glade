/**
 * The canvas scene. Implements the game's `BoardPresenter` port and reacts to game events
 * (Observer) to keep vial views, effects and background in sync with the domain.
 */
import type { PourResult } from '@/core/board';
import { Easing } from '@/core/math';
import { HIDDEN_COLOR } from '@/core/palette';
import type { Level, Move } from '@/core/types';
import type { EventBus } from '@/game/event-bus';
import type { GameEvents, ResetEffect } from '@/game/events';
import type { GameView } from '@/game/game';
import type { BoardPresenter } from '@/game/ports';
import { Ambient } from './ambient';
import { ParallaxBackground } from './background';
import { Camera } from './camera';
import { FloatingTexts } from './floating-text';
import { bodyHeight, computeLayout, type VialMetrics } from './layout';
import { ParticleSystem } from './particles';
import { PourAnimation } from './pour-animation';
import { glowSprite } from './sprites';
import { drawStream, type Stream } from './stream';
import { type Theme, themeFor } from './theme';
import { displayColor, type PaintContext, VialPainter } from './vial-painter';
import { VialView } from './vial-view';
import type { Viewport } from './viewport';

export interface SceneTexts {
  praise(): string;
  combo(count: number): string;
}

export interface SceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly viewport: Viewport;
  readonly bus: EventBus<GameEvents>;
  /** Free vertical band for the vials, between header and charm bar. */
  readonly bounds: () => { top: number; bottom: number };
  readonly texts: SceneTexts;
  readonly onPourTick?: (fillLevel: number) => void;
}

const EXIT_SPEED = 1.7;
const BACKGROUND_FADE_SPEED = 1.1;

export class Scene implements BoardPresenter {
  readonly camera = new Camera();
  private readonly ctx: CanvasRenderingContext2D;
  private readonly painter = new VialPainter();
  private readonly particles = new ParticleSystem();
  private readonly floating = new FloatingTexts();
  private readonly ambient = new Ambient();
  private readonly streams: Stream[] = [];
  private views: VialView[] = [];
  private metrics: VialMetrics = { width: 50, segment: 47, body: 220 };
  private game: GameView | null = null;
  private theme: Theme | null = null;
  private background: ParallaxBackground | null = null;
  private previousBackground: ParallaxBackground | null = null;
  private backgroundFade = 1;
  private exitProgress = 0;
  private exitResolve: (() => void) | null = null;
  private hint: Move | null = null;
  private celebrating = false;
  private time = 0;

  constructor(private readonly o: SceneOptions) {
    this.ctx = o.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.subscribe(o.bus);
  }

  bind(game: GameView): void {
    this.game = game;
  }

  // ------------------------------------------------------------ BoardPresenter

  animatePour(result: PourResult): Promise<void> {
    const source = this.views[result.from];
    const target = this.views[result.to];
    const game = this.game;
    if (!source || !target || !game) return Promise.resolve();
    return new Promise((resolve) => {
      source.animation = new PourAnimation({
        source,
        target,
        result,
        metrics: this.metrics,
        palette: game.level.palette,
        viewportWidth: this.o.viewport.width,
        streams: this.streams,
        particles: this.particles,
        finalLayers: (i) => game.board.layers(i),
        onUnitPoured: (fill) => this.o.onPourTick?.(fill),
        onComplete: () => {
          this.jiggleAround(target);
          resolve();
        },
      });
    });
  }

  animateExit(): Promise<void> {
    return new Promise((resolve) => {
      this.exitProgress = 0.0001;
      this.exitResolve = resolve;
    });
  }

  isBusy(index: number): boolean {
    return !!this.views[index]?.animation;
  }

  isAnimating(): boolean {
    return this.views.some((v) => v.animation);
  }

  // ------------------------------------------------------------ public API

  /** Index of the vial under a screen point, or −1. */
  hitTest(x: number, y: number): number {
    const m = this.metrics;
    let best = -1;
    let bestDistance = Infinity;
    this.views.forEach((v, i) => {
      const dx = Math.abs(x - v.homeX);
      const top = v.homeY - m.width * 0.9 + v.lift;
      const bottom = v.homeY + v.body + m.width * 0.25;
      if (dx < Math.max(m.width * 0.85, m.width / 2 + 12) && y > top && y < bottom && dx < bestDistance) {
        bestDistance = dx;
        best = i;
      }
    });
    return best;
  }

  resize(): void {
    if (!this.game || !this.theme) return;
    this.relayout();
    this.previousBackground = null;
    this.background = ParallaxBackground.build(this.game.level, this.theme, this.o.viewport);
    this.ambient.seed(this.o.viewport.width, this.o.viewport.height);
  }

  update(dt: number): void {
    this.time += dt;
    const vp = this.o.viewport;
    if (this.backgroundFade < 1)
      this.backgroundFade = Math.min(1, this.backgroundFade + dt * BACKGROUND_FADE_SPEED);
    if (this.exitProgress > 0 && this.exitProgress < 1) {
      this.exitProgress = Math.min(1, this.exitProgress + dt * EXIT_SPEED);
      if (this.exitProgress >= 1) {
        const resolve = this.exitResolve;
        this.exitResolve = null;
        resolve?.();
      }
    }
    this.camera.update(dt, this.time, this.exitProgress > 0 ? this.exitProgress : 0);
    const selected = this.game?.selection ?? -1;
    for (const v of this.views) v.update(dt, this.time, v.index === selected, this.metrics);
    this.ambient.update(dt, this.time, vp.width, vp.height);
    this.particles.update(dt);
    this.floating.update(dt);
    const calm = !this.celebrating && this.exitProgress === 0 && this.theme && !this.theme.stars;
    if (calm && Math.random() < dt * 0.5 && this.particles.count < 120)
      this.particles.driftingPetal(vp.width);
  }

  draw(): void {
    const { ctx } = this;
    const vp = this.o.viewport;
    ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
    ctx.globalAlpha = 1;
    if (this.previousBackground && this.backgroundFade < 1) {
      this.previousBackground.draw(ctx, vp, this.camera, 1);
      this.background?.draw(ctx, vp, this.camera, this.backgroundFade);
    } else {
      this.background?.draw(ctx, vp, this.camera, 1);
    }
    const game = this.game;
    if (!game || !this.background) return;
    const glow = this.background.glow;
    this.ambient.drawFireflies(ctx, this.time, this.camera, glow);

    const paint: PaintContext = {
      ctx,
      dpr: vp.dpr,
      time: this.time,
      metrics: this.metrics,
      palette: game.level.palette,
      exitProgress: this.exitProgress,
    };
    const topColor = (i: number) => {
      const top = game.board.topColor(i);
      return top === undefined ? null : (game.level.palette[top] ?? null);
    };
    this.views.forEach((v) => this.painter.drawGround(paint, v, topColor(v.index) ?? glow));

    const moving: VialView[] = [];
    const drawVial = (v: VialView) =>
      this.painter.drawVial(paint, v, {
        selected: v.index === game.selection,
        hinted: !!this.hint && (this.hint.from === v.index || this.hint.to === v.index),
        topColor: topColor(v.index) ?? '#ffffff',
      });
    for (const v of this.views) {
      if (v.animation) moving.push(v);
      else drawVial(v);
    }
    ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
    for (const s of this.streams) drawStream(ctx, s, this.metrics.width, this.time);
    moving.forEach(drawVial);

    ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
    this.drawHint();
    this.particles.draw(ctx);
    this.floating.draw(ctx, this.metrics.width);
    this.ambient.drawBokeh(ctx, this.time, this.camera, glow);
  }

  // ------------------------------------------------------------ event handlers

  private subscribe(bus: EventBus<GameEvents>): void {
    bus.on('level:loaded', ({ level }) => this.onLevelLoaded(level));
    bus.on('selection:changed', ({ index, previous }) => {
      const prev = this.views[previous];
      if (prev && !prev.animation) {
        prev.liftTarget = 0;
        prev.scaleTarget = 1;
      }
      const next = this.views[index];
      if (next) {
        next.liftTarget = -this.metrics.width * 0.55;
        next.scaleTarget = 1.07;
      }
    });
    bus.on('vial:rejected', ({ index }) => {
      const v = this.views[index];
      if (!v) return;
      v.shake = 1;
      if (v.corked) v.wave = 0.6;
    });
    bus.on('vial:completed', ({ index, color, combo }) => this.onVialCompleted(index, color, combo));
    bus.on('board:reset', ({ effect, changed }) => this.onBoardReset(effect, changed));
    bus.on('board:revealed', ({ positions }) => this.onRevealed(positions));
    bus.on('vial:added', () => this.onVialAdded());
    bus.on('hint:changed', ({ move }) => (this.hint = move));
    bus.on('level:won', () => this.onWon());
  }

  private onLevelLoaded(level: Level): void {
    const game = this.game;
    if (!game) return;
    this.theme = themeFor(level);
    this.views = Array.from({ length: game.board.size }, (_, i) => new VialView(i));
    this.relayout();
    this.views.forEach((v, i) => {
      v.placeAtHome();
      v.setLayers(game.board.layers(i));
      v.corked = game.board.isComplete(i);
      v.cork = v.glow = v.corked ? 1 : 0;
      v.appearDelay = 0.2 + i * 0.055;
    });
    this.previousBackground = this.background;
    this.backgroundFade = this.previousBackground ? 0 : 1;
    this.background = ParallaxBackground.build(level, this.theme, this.o.viewport);
    this.camera.nudge(-38);
    this.ambient.seed(this.o.viewport.width, this.o.viewport.height);
    this.streams.length = 0;
    this.hint = null;
    this.celebrating = false;
    this.exitProgress = 0;
  }

  private onVialCompleted(index: number, color: number, combo: number): void {
    const v = this.views[index];
    const game = this.game;
    if (!v || !game) return;
    const m = this.metrics;
    const hex = game.level.palette[color] ?? '#ffffff';
    v.corked = true;
    v.cork = 0;
    v.scale = 1.12;
    v.wave = 1.2;
    this.camera.bump(5);
    this.particles.spark(v.homeX, v.homeY - m.width * 0.3, hex, 28 + combo * 10, 170 + combo * 30, {
      lift: 60,
    });
    this.particles.spark(v.homeX, v.homeY + v.body * 0.5, '#ffffff', 12, 90);
    const vw = this.o.viewport.width;
    if (combo >= 2) {
      this.floating.add(v.homeX, v.homeY - m.width * 0.9, this.o.texts.combo(combo), hex, 1.25, vw);
      setTimeout(
        () => this.floating.add(v.homeX, v.homeY - m.width * 0.2, `+${combo - 1}`, '#ffb3d9', 0.85, vw),
        220,
      );
    } else {
      this.floating.add(v.homeX, v.homeY - m.width * 0.9, this.o.texts.praise(), hex, 1, vw);
    }
  }

  private onBoardReset(effect: ResetEffect, changed: number[]): void {
    const game = this.game;
    if (!game) return;
    if (effect === 'restart') {
      this.views.length = game.board.size;
      this.relayout();
      this.views.forEach((v, i) => {
        v.setLayers(game.board.layers(i), '#ffffff', -i * 0.04);
        v.wave = 1;
      });
    } else if (effect === 'undo') {
      for (const i of changed) {
        const v = this.views[i];
        if (!v) continue;
        v.setLayers(game.board.layers(i), '#ffffff', 0.25);
        v.wave = 1;
        this.particles.spark(v.homeX, v.homeY + v.body * 0.5, '#ffffff', 8, 60);
      }
    } else {
      for (const i of changed) {
        const v = this.views[i];
        if (!v) continue;
        const previousColors = v.layers.map((l) => displayColor(l, game.level.palette));
        v.setLayers(game.board.layers(i));
        v.layers.forEach((l, q) => {
          l.from = previousColors[q] ?? '#ffffff';
          l.reveal = -q * 0.08;
        });
        v.wave = 1.3;
        this.particles.spark(v.homeX, v.homeY + v.body * 0.5, '#ffffff', 8, 90);
      }
    }
    this.syncCorks();
  }

  private onRevealed(positions: Array<[number, number]>): void {
    positions.forEach(([vial, layer], q) => {
      const l = this.views[vial]?.layers[layer];
      if (!l) return;
      l.hidden = false;
      l.from = HIDDEN_COLOR;
      l.reveal = -q * 0.12;
    });
    const glow = this.background?.glow ?? '#ffffff';
    for (const v of this.views) this.particles.spark(v.homeX, v.homeY + v.body * 0.5, glow, 6, 80);
  }

  private onVialAdded(): void {
    const v = new VialView(this.views.length);
    this.views.push(v);
    this.relayout();
    v.placeAtHome();
    setTimeout(
      () => this.particles.spark(v.homeX, v.homeY + v.body * 0.5, '#fff6c8', 24, 140, { lift: 40 }),
      120,
    );
  }

  private onWon(): void {
    const game = this.game;
    if (!game) return;
    this.celebrating = true;
    setTimeout(() => {
      const vp = this.o.viewport;
      this.particles.petalShower(70, [...game.level.palette, '#ffd6ea', '#ffffff'], vp.width, vp.height);
      this.views.forEach((v, i) =>
        setTimeout(() => {
          v.wave = 1.1;
          const top = game.board.topColor(i);
          const color = top === undefined ? '#ffffff' : (game.level.palette[top] ?? '#ffffff');
          this.particles.spark(v.homeX, v.homeY + v.body * 0.4, color, 8, 90);
        }, i * 70),
      );
    }, 300);
  }

  // ------------------------------------------------------------ helpers

  private relayout(): void {
    const game = this.game;
    if (!game) return;
    const { top, bottom } = this.o.bounds();
    const layout = computeLayout(this.views.length, game.level.capacity, {
      viewportWidth: this.o.viewport.width,
      top,
      bottom,
    });
    Object.assign(this.metrics, layout.metrics);
    layout.positions.forEach((p, i) => {
      const v = this.views[i];
      if (!v) return;
      // Smaller vials stand on the same shelf: their mouth sits lower.
      v.capacity = game.board.vialCapacity(i);
      v.body = bodyHeight(v.capacity, layout.metrics.width);
      v.homeX = p.x;
      v.homeY = p.y + (layout.metrics.body - v.body);
    });
  }

  private syncCorks(): void {
    const game = this.game;
    if (!game) return;
    this.views.forEach((v, i) => {
      const complete = game.board.isComplete(i);
      if (complete && !v.corked) {
        v.corked = true;
        v.cork = 0;
      } else if (!complete && v.corked) {
        v.corked = false;
      }
    });
  }

  /** Neighbouring vials tremble a little when liquid lands next to them. */
  private jiggleAround(target: VialView): void {
    target.wave = Math.max(target.wave, 0.9);
    for (const v of this.views) {
      if (v === target || v.animation) continue;
      const d = Math.hypot(v.homeX - target.homeX, v.homeY - target.homeY) / this.metrics.width;
      if (d < 3.2) v.wave = Math.max(v.wave, 0.35 * (1 - d / 3.2));
    }
  }

  private drawHint(): void {
    const hint = this.hint;
    if (!hint) return;
    const a = this.views[hint.from];
    const b = this.views[hint.to];
    if (!a || !b) return;
    const { ctx } = this;
    const m = this.metrics;
    const p = (this.time * 0.7) % 1;
    const e = Easing.inOutCubic(p);
    const x = a.homeX + (b.homeX - a.homeX) * e;
    const y =
      a.homeY +
      (b.homeY - a.homeY) * e -
      Math.sin(e * Math.PI) * m.width * 1.4 -
      m.width * 0.3 +
      Math.sin(this.time * 9) * 3;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.9;
    ctx.drawImage(glowSprite('#fff3a0'), x - 22, y - 22, 44, 44);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fffbe0';
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, 7);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
}
