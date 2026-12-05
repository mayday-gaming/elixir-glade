/**
 * Draws a vial in 3D: cached glass sprites (back + front), cylindrical liquid
 * with elliptical surfaces, merged same-colour layers, cork, aura and ground shadow.
 */
import { mix } from '@/core/color';
import { clamp, Easing } from '@/core/math';
import { HIDDEN_COLOR } from '@/core/palette';
import type { VialMetrics } from './layout';
import { glowSprite } from './sprites';
import type { DisplayLayer, VialView } from './vial-view';

export interface PaintContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly dpr: number;
  readonly time: number;
  readonly metrics: VialMetrics;
  readonly palette: readonly string[];
  /** 0…1 while the level fades out. */
  readonly exitProgress: number;
}

export interface VialState {
  readonly selected: boolean;
  readonly hinted: boolean;
  /** Colour of the top layer (aura, cork ribbon). */
  readonly topColor: string;
}

interface GlassSprites {
  readonly key: string;
  readonly back: HTMLCanvasElement;
  readonly front: HTMLCanvasElement;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Merged run of same-colour layers, drawn as one continuous body of liquid. */
interface LiquidBand {
  color: number;
  amount: number;
  fill: string;
  hidden: boolean;
  mystery: number;
}

type Ctx2D = CanvasRenderingContext2D;

function vialPath(g: Ctx2D, r: number, body: number, inset = 0): void {
  const q = r - inset;
  g.beginPath();
  g.moveTo(-q, inset ? inset * 1.5 : 0);
  g.lineTo(-q, body - r);
  g.arc(0, body - r, q, Math.PI, 0, true);
  g.lineTo(q, inset ? inset * 1.5 : 0);
  if (!inset) g.closePath();
}

function roundRect(g: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function displayColor(layer: DisplayLayer, palette: readonly string[]): string {
  const base = palette[layer.color] ?? '#ffffff';
  if (layer.hidden) return HIDDEN_COLOR;
  if (layer.reveal < 1 && layer.from)
    return mix(layer.from, base, Easing.outCubic(clamp(layer.reveal, 0, 1)));
  return base;
}

export class VialPainter {
  /** One glass sprite pair per vial size (standard and small spares). */
  private readonly sprites = new Map<string, GlassSprites>();

  drawGround(p: PaintContext, v: VialView, color: string): void {
    const { ctx, metrics: m } = p;
    const ap = Easing.outCubic(clamp(v.appear, 0, 1)) * (1 - Easing.inOutCubic(p.exitProgress));
    if (ap < 0.01) return;
    const gy = v.homeY + v.body + m.width * 0.14;
    const height = clamp((v.homeY - (v.y + v.lift)) / (m.width * 3), 0, 1);
    const w = m.width * (0.78 - height * 0.3);
    ctx.globalAlpha = ap * (0.36 - height * 0.22);
    ctx.fillStyle = '#0a0420';
    ctx.beginPath();
    ctx.ellipse(v.x, gy, w, m.width * 0.17 * (1 - height * 0.3), 0, 0, 7);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ap * (0.26 - height * 0.14);
    ctx.drawImage(
      glowSprite(color),
      v.x - m.width * 1.35,
      gy - m.width * 0.42,
      m.width * 2.7,
      m.width * 0.84,
    );
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  drawVial(p: PaintContext, v: VialView, state: VialState): void {
    const { ctx, dpr, time, metrics: m } = p;
    const W = m.width;
    const body = v.body;
    const r = W / 2;
    const appear = clamp(v.appear, 0, 1);
    const alpha = Easing.outCubic(appear) * (1 - Easing.inOutCubic(p.exitProgress));
    if (alpha <= 0.01) return;

    const bob = state.selected ? Math.sin(time * 3.2) * 1.8 : 0;
    const shake = v.shake > 0 ? Math.sin(time * 55) * v.shake * 5 : 0;
    const s = v.scale;
    const pivot = v.dir * r;
    const angle = v.angle * v.dir + v.tilt;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const ox = v.x + shake - pivot * (1 - s);
    const oy =
      v.y +
      v.lift +
      bob +
      (1 - Easing.outBack(appear)) * 80 +
      Easing.inOutCubic(p.exitProgress) * 70 -
      (s - 1) * body * 0.5;
    const toWorld = (lx: number, ly: number) => {
      const dx = (lx - pivot) * s;
      const dy = ly * s;
      return { x: ox + pivot + dx * cos - dy * sin, y: oy + dx * sin + dy * cos };
    };
    const local = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.translate(ox + pivot, oy);
      ctx.rotate(angle);
      ctx.scale(s, s);
      ctx.translate(-pivot, 0);
    };

    ctx.save();
    ctx.globalAlpha = alpha;

    if (v.glow > 0.02) {
      const c = toWorld(0, body * 0.55);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * v.glow * (0.34 + 0.14 * Math.sin(time * 1.5 + v.index));
      ctx.drawImage(glowSprite(state.topColor), c.x - W * 1.8, c.y - body * 0.85, W * 3.6, body * 1.7);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = alpha;
    }

    const glass = this.glassSprites(m.width, body, dpr);
    // Fast path: upright, unscaled vials are blitted pixel-aligned (no resampling).
    const aligned = Math.abs(angle) < 0.002 && Math.abs(s - 1) < 0.002;
    const blit = (sprite: HTMLCanvasElement) => {
      if (aligned) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(sprite, Math.round((ox + glass.x) * dpr), Math.round((oy + glass.y) * dpr));
        ctx.restore();
      } else {
        ctx.drawImage(sprite, glass.x, glass.y, glass.w, glass.h);
      }
    };

    local();
    blit(glass.back);
    ctx.save();
    vialPath(ctx, r, body);
    ctx.clip();
    this.drawLiquid(p, v, toWorld, s, angle);
    local();
    if (v.bubbles.length) {
      ctx.strokeStyle = 'rgba(255,255,255,.65)';
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.lineWidth = 1;
      for (const b of v.bubbles) {
        ctx.beginPath();
        ctx.arc(b.x + Math.sin(time * 6 + b.r * 3) * 1.5, b.y, b.r, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
    blit(glass.front);

    if (state.selected || state.hinted) {
      vialPath(ctx, r, body);
      ctx.lineWidth = 1.6;
      ctx.shadowColor = state.selected ? state.topColor : '#fff3b0';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = state.selected
        ? 'rgba(255,255,255,.95)'
        : `rgba(255,243,176,${0.6 + 0.4 * Math.sin(time * 5)})`;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    if (v.cork > 0) this.drawCork(ctx, v, W, alpha, state.topColor, time);
    ctx.restore();
  }

  private drawLiquid(
    p: PaintContext,
    v: VialView,
    toWorld: (lx: number, ly: number) => { x: number; y: number },
    s: number,
    angle: number,
  ): void {
    const { ctx, dpr, time, metrics: m, palette } = p;
    const total = v.fill;
    if (total < 0.002) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const at = (h: number) => toWorld(0, v.body - h * m.segment);
    const scaledW = m.width * s;
    const cosA = Math.max(0.3, Math.abs(Math.cos(angle)));
    const rx = scaledW / 2 / cosA + 1;
    const ry = scaledW * 0.15;
    const ext = (v.body + m.width * 2) * s;
    const bottom = at(0).y + ext * 2;

    const bands: LiquidBand[] = [];
    for (const layer of v.layers) {
      if (layer.amount < 0.002) continue;
      const mystery = layer.hidden ? 1 : layer.from === HIDDEN_COLOR ? 1 - clamp(layer.reveal, 0, 1) : 0;
      const prev = bands[bands.length - 1];
      if (
        prev &&
        !layer.hidden &&
        !prev.hidden &&
        prev.color === layer.color &&
        mystery < 0.02 &&
        prev.mystery < 0.02
      ) {
        prev.amount += layer.amount;
        prev.fill = displayColor(layer, palette);
      } else {
        bands.push({
          color: layer.color,
          amount: layer.amount,
          fill: displayColor(layer, palette),
          hidden: layer.hidden,
          mystery,
        });
      }
    }
    if (!bands.length) return;

    const topIndex = bands.length - 1;
    const slosh = clamp(
      v.slosh +
        (v.wave + 0.1) * 0.07 * Math.sin(v.phase * 1.3) +
        Math.sin(time * 0.9 + v.index * 1.7) * 0.018,
      -0.42,
      0.42,
    );
    const tan = Math.tan(slosh);
    const baseAlpha = ctx.globalAlpha;
    let level = total;

    for (let k = topIndex; k >= 0; k--) {
      const band = bands[k] as LiquidBand;
      const c = at(level);
      ctx.beginPath();
      if (k === topIndex) {
        ctx.moveTo(c.x - ext, bottom);
        ctx.lineTo(c.x - ext, c.y - ext * tan);
        ctx.lineTo(c.x - rx * Math.cos(slosh), c.y - rx * Math.sin(slosh));
        ctx.ellipse(c.x, c.y, rx, ry, slosh, Math.PI, Math.PI * 2, false);
        ctx.lineTo(c.x + ext, c.y + ext * tan);
        ctx.lineTo(c.x + ext, bottom);
      } else {
        ctx.moveTo(c.x - ext, bottom);
        ctx.lineTo(c.x - ext, c.y);
        ctx.lineTo(c.x - rx, c.y);
        ctx.ellipse(c.x, c.y, rx, ry, 0, Math.PI, 0, true);
        ctx.lineTo(c.x + ext, c.y);
        ctx.lineTo(c.x + ext, bottom);
      }
      ctx.closePath();
      ctx.fillStyle = band.fill;
      ctx.fill();

      if (k !== topIndex) {
        ctx.strokeStyle = 'rgba(255,255,255,.24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 0.5, rx, ry, 0, Math.PI, 0, true);
        ctx.stroke();
      }

      if (band.mystery > 0.02) {
        const seg = m.segment * s;
        ctx.globalAlpha = baseAlpha * band.mystery;
        for (let n = 0; n < Math.round(band.amount); n++) {
          const mid = at(level - n - 0.5);
          ctx.fillStyle = 'rgba(255,240,255,.8)';
          for (let q = 0; q < 3; q++) {
            const twinkle = 0.5 + 0.5 * Math.sin(time * 2.5 + q * 2 + k + n);
            ctx.beginPath();
            ctx.arc(
              mid.x + (q - 1) * scaledW * 0.26,
              mid.y + ((q % 2) - 0.5) * seg * 0.3,
              0.8 + twinkle * 1.3,
              0,
              7,
            );
            ctx.fill();
          }
          ctx.font = `600 ${Math.round(seg * 0.42)}px Quicksand, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(255,230,255,.55)';
          ctx.fillText('?', mid.x, mid.y + seg * 0.06);
        }
        ctx.globalAlpha = baseAlpha;
      }
      level -= band.amount;
    }

    // Surface: a glossy ellipse, tilted by the slosh, with ripples while pouring.
    const top = bands[topIndex] as LiquidBand;
    const c = at(total);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rx, ry, slosh, 0, Math.PI * 2);
    const sheen = ctx.createRadialGradient(c.x - rx * 0.35, c.y - ry * 0.5, 1, c.x, c.y, rx * 1.05);
    sheen.addColorStop(0, mix(top.fill, '#ffffff', 0.6));
    sheen.addColorStop(0.55, mix(top.fill, '#ffffff', 0.25));
    sheen.addColorStop(1, mix(top.fill, '#000000', 0.08));
    ctx.fillStyle = sheen;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rx, ry, slosh, 0, Math.PI);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (const ripple of v.ripples) {
      ctx.globalAlpha = baseAlpha * (1 - ripple.t) * 0.7;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, rx * ripple.t * 0.95, ry * ripple.t * 0.95, slosh, 0, 7);
      ctx.stroke();
    }
    ctx.globalAlpha = baseAlpha;
  }

  private drawCork(ctx: Ctx2D, v: VialView, W: number, alpha: number, ribbon: string, time: number): void {
    const e = Easing.outBack(v.cork);
    const cy = -W * 0.42 - (1 - e) * W * 1.8;
    const cw = W * 0.62;
    const ch = W * 0.58;
    const cr = W * 0.11;
    ctx.globalAlpha = alpha * Math.min(1, v.cork * 3);

    const wood = ctx.createLinearGradient(-cw / 2, 0, cw / 2, 0);
    wood.addColorStop(0, '#8a5a3a');
    wood.addColorStop(0.25, '#e0b086');
    wood.addColorStop(0.6, '#b47b52');
    wood.addColorStop(1, '#6b4129');
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.moveTo(-cw / 2, cy);
    ctx.lineTo((-cw / 2) * 0.9, cy + ch);
    ctx.ellipse(0, cy + ch, (cw / 2) * 0.9, cr * 0.8, 0, Math.PI, 0, true);
    ctx.lineTo(cw / 2, cy);
    ctx.closePath();
    ctx.fill();

    const band = ctx.createLinearGradient(-cw / 2, 0, cw / 2, 0);
    band.addColorStop(0, mix(ribbon, '#000000', 0.35));
    band.addColorStop(0.3, mix(ribbon, '#ffffff', 0.3));
    band.addColorStop(1, mix(ribbon, '#000000', 0.4));
    ctx.fillStyle = band;
    ctx.fillRect((-cw / 2) * 0.96, cy + ch * 0.5, cw * 0.96, W * 0.1);

    ctx.fillStyle = '#ecc8a2';
    ctx.beginPath();
    ctx.ellipse(0, cy, cw / 2, cr, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,95,60,.45)';
    for (let q = 0; q < 5; q++) {
      ctx.beginPath();
      ctx.arc(Math.cos(q * 2.4) * cw * 0.28, cy + Math.sin(q * 2.4) * cr * 0.5, W * 0.022, 0, 7);
      ctx.fill();
    }

    const twinkle = 0.6 + 0.4 * Math.sin(time * 2 + v.index);
    const sx = W * 0.34;
    const sy = cy - W * 0.18;
    const ss = W * 0.1;
    ctx.fillStyle = `rgba(255,250,220,${twinkle})`;
    ctx.beginPath();
    ctx.moveTo(sx, sy - ss);
    ctx.lineTo(sx + ss * 0.28, sy - ss * 0.28);
    ctx.lineTo(sx + ss, sy);
    ctx.lineTo(sx + ss * 0.28, sy + ss * 0.28);
    ctx.lineTo(sx, sy + ss);
    ctx.lineTo(sx - ss * 0.28, sy + ss * 0.28);
    ctx.lineTo(sx - ss, sy);
    ctx.lineTo(sx - ss * 0.28, sy - ss * 0.28);
    ctx.fill();
  }

  /** Glass is identical for every vial of the same size: render it once, reuse it everywhere. */
  private glassSprites(W: number, body: number, dpr: number): GlassSprites {
    const r = W / 2;
    const key = `${W}|${body}|${dpr}`;
    const cached = this.sprites.get(key);
    if (cached) return cached;
    if (this.sprites.size > 8) this.sprites.clear();

    const padX = W * 0.25;
    const padTop = W * 0.3;
    const w = W + padX * 2;
    const h = body + padTop + W * 0.2;
    const ry = W * 0.15;
    const rimR = r + W * 0.07;
    const make = (paint: (g: Ctx2D) => void) => {
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * dpr);
      c.height = Math.ceil(h * dpr);
      const g = c.getContext('2d') as Ctx2D;
      g.scale(dpr, dpr);
      g.translate(padX + r, padTop);
      paint(g);
      return c;
    };

    const back = make((g) => {
      g.beginPath();
      g.ellipse(0, 0, rimR, ry, 0, Math.PI, Math.PI * 2);
      g.strokeStyle = 'rgba(255,255,255,.38)';
      g.lineWidth = 1.3;
      g.stroke();
      vialPath(g, r, body);
      const tint = g.createLinearGradient(-r, 0, r, 0);
      tint.addColorStop(0, 'rgba(255,255,255,.12)');
      tint.addColorStop(0.5, 'rgba(255,255,255,.03)');
      tint.addColorStop(1, 'rgba(255,255,255,.09)');
      g.fillStyle = tint;
      g.fill();
    });

    const front = make((g) => {
      // Cylindrical shading, clipped to the glass.
      g.save();
      vialPath(g, r, body);
      g.clip();
      const shade = g.createLinearGradient(-r, 0, r, 0);
      shade.addColorStop(0, 'rgba(12,0,34,.42)');
      shade.addColorStop(0.12, 'rgba(255,255,255,.08)');
      shade.addColorStop(0.3, 'rgba(255,255,255,0)');
      shade.addColorStop(0.64, 'rgba(0,0,0,0)');
      shade.addColorStop(0.88, 'rgba(12,0,34,.2)');
      shade.addColorStop(1, 'rgba(12,0,34,.5)');
      g.fillStyle = shade;
      g.fillRect(-r, -W, W, body + W * 2);
      const base = g.createRadialGradient(-r * 0.2, body - r * 0.55, 1, 0, body - r * 0.5, r * 1.2);
      base.addColorStop(0, 'rgba(255,255,255,.22)');
      base.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = base;
      g.fillRect(-r, body - W * 1.3, W, W * 1.3);
      g.restore();

      vialPath(g, r, body);
      g.lineWidth = 1.5;
      g.strokeStyle = 'rgba(255,255,255,.62)';
      g.stroke();
      vialPath(g, r, body, W * 0.07);
      g.strokeStyle = 'rgba(255,255,255,.16)';
      g.lineWidth = 1;
      g.stroke();

      const stripe = (x: number, sw: number, y: number, len: number, a: number) => {
        const grad = g.createLinearGradient(x, 0, x + sw, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.47, `rgba(255,255,255,${a})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        roundRect(g, x, y, sw, Math.max(4, len), sw / 2);
        g.fill();
      };
      stripe(-r + W * 0.13, W * 0.18, W * 0.32, body - W * 1.1, 0.62);
      stripe(r - W * 0.22, W * 0.08, W * 0.55, body - W * 1.5, 0.3);

      g.strokeStyle = 'rgba(255,255,255,.55)';
      g.lineWidth = Math.max(1.2, W * 0.04);
      g.lineCap = 'round';
      g.beginPath();
      g.arc(0, body - r, r * 0.76, Math.PI * 0.6, Math.PI * 0.86);
      g.stroke();

      g.beginPath();
      g.ellipse(0, 0, rimR, ry, 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,.06)';
      g.fill();
      g.beginPath();
      g.ellipse(0, 0, rimR, ry, 0, 0, Math.PI);
      g.strokeStyle = 'rgba(255,255,255,.9)';
      g.lineWidth = Math.max(1.6, W * 0.055);
      g.stroke();
      g.beginPath();
      g.ellipse(0, W * 0.05, rimR * 0.96, ry, 0, 0.18 * Math.PI, 0.82 * Math.PI);
      g.strokeStyle = 'rgba(255,255,255,.28)';
      g.lineWidth = 1;
      g.stroke();
    });

    const sprites = { key, back, front, x: -(padX + r), y: -padTop, w, h };
    this.sprites.set(key, sprites);
    return sprites;
  }
}
