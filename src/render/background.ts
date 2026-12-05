/**
 * Parallax glade: sky (with sun/moon, rays, stars, aurora) and three hill layers,
 * pre-rendered once per level and blitted pixel-aligned every frame (cheap on phones).
 */
import { mix, rgba } from '@/core/color';
import { createRng, type Rng } from '@/core/random';
import type { Level } from '@/core/types';
import type { Camera } from './camera';
import { glowSprite } from './sprites';
import type { Theme } from './theme';
import type { Viewport } from './viewport';

/** Extra margin drawn around the screen so layers can shift without showing edges. */
export const PARALLAX_MARGIN = 60;
const DEPTH = [0.12, 0.32, 0.58, 0.85] as const;

interface Layer {
  readonly canvas: HTMLCanvasElement;
  /** World y of the canvas' first row. */
  readonly top: number;
}

function createLayer(vp: Viewport, top = -PARALLAX_MARGIN): [Layer, CanvasRenderingContext2D] {
  const M = PARALLAX_MARGIN;
  const y0 = Math.floor(top);
  const height = vp.height + M - y0;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((vp.width + M * 2) * vp.dpr);
  canvas.height = Math.max(1, Math.round(height * vp.dpr));
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  g.scale(vp.dpr, vp.dpr);
  g.translate(M, -y0);
  return [{ canvas, top: y0 }, g];
}

export class ParallaxBackground {
  private constructor(
    private readonly sky: Layer,
    private readonly hills: readonly Layer[],
    readonly glow: string,
  ) {}

  static build(level: Level, theme: Theme, vp: Viewport): ParallaxBackground {
    const rng = createRng(level.seed ^ 0x9e3779b9);
    const sky = ParallaxBackground.paintSky(theme, vp, rng);
    const hills = [0, 1, 2].map((l) => ParallaxBackground.paintHill(l, level, theme, vp, rng));
    return new ParallaxBackground(sky, hills, theme.glow);
  }

  draw(ctx: CanvasRenderingContext2D, vp: Viewport, camera: Camera, alpha: number): void {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const blit = (layer: Layer, depth: number) =>
      ctx.drawImage(
        layer.canvas,
        Math.round((-PARALLAX_MARGIN - camera.x * depth) * vp.dpr),
        Math.round((layer.top - camera.y * depth) * vp.dpr),
      );
    blit(this.sky, DEPTH[0]);
    this.hills.forEach((layer, i) => blit(layer, DEPTH[i + 1] as number));
    ctx.restore();
  }

  private static paintSky(t: Theme, vp: Viewport, r: Rng): Layer {
    const M = PARALLAX_MARGIN;
    const { width: W, height: H } = vp;
    const [layer, g] = createLayer(vp);
    const X0 = -M;
    const FW = W + M * 2;
    const FH = H + M * 2;

    const sky = g.createLinearGradient(0, -M, 0, H + M);
    sky.addColorStop(0, t.sky[2]);
    sky.addColorStop(0.56, t.sky[1]);
    sky.addColorStop(1, t.sky[0]);
    g.fillStyle = sky;
    g.fillRect(X0, -M, FW, FH);

    if (t.stars) {
      for (let i = 0, n = Math.round((190 * t.stars * W) / 500); i < n; i++) {
        g.fillStyle = `rgba(255,255,255,${(r() * 0.8 + 0.1) * t.stars})`;
        g.beginPath();
        g.arc(X0 + r() * FW, -M + r() * H * 0.66, r() * 1.2 + 0.3, 0, 7);
        g.fill();
      }
    }

    if (t.aurora) {
      g.globalCompositeOperation = 'lighter';
      for (let a = 0; a < 3; a++) {
        const y0 = H * (0.12 + a * 0.07);
        const amp = 30 + r() * 30;
        const f = 0.006 + r() * 0.006;
        const p = r() * 7;
        const col = a === 1 ? '#9d7bff' : '#5cffc4';
        const band = g.createLinearGradient(0, y0 - 60, 0, y0 + 90);
        band.addColorStop(0, rgba(col, 0));
        band.addColorStop(0.5, rgba(col, 0.24));
        band.addColorStop(1, rgba(col, 0));
        g.fillStyle = band;
        g.beginPath();
        for (let x = X0; x <= W + M; x += 10) g.lineTo(x, y0 - 40 + Math.sin(x * f + p) * amp);
        for (let x = W + M; x >= X0; x -= 10) g.lineTo(x, y0 + 70 + Math.sin(x * f + p + 0.8) * amp);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }

    // Sun or moon, with halo and soft god rays.
    const ox = W * (0.18 + r() * 0.64);
    const oy = H * (0.1 + r() * 0.08);
    const R = Math.min(W, H) * 0.06 + 14;
    const halo = g.createRadialGradient(ox, oy, R * 0.6, ox, oy, R * 6.5);
    halo.addColorStop(0, rgba(t.glow, 0.6));
    halo.addColorStop(1, rgba(t.glow, 0));
    g.fillStyle = halo;
    g.fillRect(X0, -M, FW, H * 0.8);
    const disc = g.createRadialGradient(ox - R * 0.35, oy - R * 0.35, R * 0.1, ox, oy, R);
    disc.addColorStop(0, '#ffffff');
    disc.addColorStop(1, rgba(t.glow, 0.92));
    g.fillStyle = disc;
    g.beginPath();
    g.arc(ox, oy, R, 0, 7);
    g.fill();
    if (t.moon) {
      g.fillStyle = 'rgba(120,120,170,.14)';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.arc(ox + (r() - 0.5) * R * 1.2, oy + (r() - 0.5) * R * 1.2, R * (0.1 + r() * 0.16), 0, 7);
        g.fill();
      }
    }
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 + (i - 3) * 0.25 + (r() - 0.5) * 0.1;
      const w = 0.035 + r() * 0.03;
      const L = H * 1.25;
      const al = (0.022 + r() * 0.03) * (t.stars ? 0.6 : 1);
      const ray = g.createLinearGradient(ox, oy, ox + Math.cos(a) * L, oy + Math.sin(a) * L);
      ray.addColorStop(0, rgba(t.glow, al * 1.6));
      ray.addColorStop(0.6, rgba(t.glow, al * 0.5));
      ray.addColorStop(1, rgba(t.glow, 0));
      g.fillStyle = ray;
      g.beginPath();
      g.moveTo(ox, oy);
      g.lineTo(ox + Math.cos(a - w) * L, oy + Math.sin(a - w) * L);
      g.lineTo(ox + Math.cos(a + w) * L, oy + Math.sin(a + w) * L);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    return layer;
  }

  private static paintHill(l: number, level: Level, t: Theme, vp: Viewport, r: Rng): Layer {
    const M = PARALLAX_MARGIN;
    const { width: W, height: H } = vp;
    const X0 = -M;
    const X1 = W + M;
    const Y1 = H + M;
    const FW = W + M * 2;
    const FH = H + M * 2;
    const base = H * (0.43 + l * 0.15);
    const amp = H * (0.055 - l * 0.01);
    const [layer, g] = createLayer(vp, base - amp * 1.1 - (l < 2 ? 70 : 20));
    if (l === 0 && 'filter' in g) g.filter = 'blur(1.4px)';

    const f1 = 0.003 + r() * 0.004;
    const f2 = 0.01 + r() * 0.01;
    const p1 = r() * 7;
    const p2 = r() * 7;
    const yAt = (x: number) => base - amp * (Math.sin(x * f1 + p1) * 0.7 + Math.sin(x * f2 + p2) * 0.3);
    const hill = t.hills[l] as string;

    g.beginPath();
    g.moveTo(X0, Y1);
    for (let x = X0; x <= X1 + 8; x += 8) g.lineTo(x, yAt(x));
    g.lineTo(X1 + 8, Y1);
    g.closePath();
    const body = g.createLinearGradient(0, base - amp, 0, Y1);
    body.addColorStop(0, hill);
    body.addColorStop(1, mix(hill, '#000000', 0.4));
    g.fillStyle = body;
    g.fill();

    // Rim light along the ridge.
    const rim = g.createLinearGradient(0, base - amp * 1.2, 0, base + amp);
    rim.addColorStop(0, rgba(t.glow, 0));
    rim.addColorStop(0.5, rgba(t.glow, 0.12));
    rim.addColorStop(1, rgba(t.glow, 0));
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = rim;
    g.fillRect(X0, base - amp * 1.2, FW, amp * 2.2);
    g.globalCompositeOperation = 'source-over';

    if (l < 2) {
      const pine = mix(hill, '#000000', 0.16);
      const scale = l === 0 ? 0.55 : 1;
      for (let i = 0, n = Math.round(FW / (l === 0 ? 28 : 34)); i < n; i++) {
        const x = X0 + r() * FW;
        const y = yAt(x) + 4;
        const h = (18 + r() * 34) * scale;
        g.fillStyle = pine;
        for (let s = 0; s < 3; s++) {
          const w = h * (0.42 - s * 0.09);
          const yy = y - s * h * 0.28;
          g.beginPath();
          g.moveTo(x - w, yy);
          g.lineTo(x, yy - h * 0.55);
          g.lineTo(x + w, yy);
          g.fill();
        }
      }
    } else {
      ParallaxBackground.paintMushrooms(g, level, t, r, X0, FW, H, yAt);
    }

    if (l < 2) {
      // Atmospheric perspective: distant layers fade towards the horizon colour.
      g.filter = 'none';
      g.globalCompositeOperation = 'source-atop';
      const haze = g.createLinearGradient(0, base - amp, 0, Y1);
      haze.addColorStop(0, rgba(t.sky[0], l === 0 ? 0.38 : 0.2));
      haze.addColorStop(1, rgba(t.sky[0], l === 0 ? 0.12 : 0.04));
      g.fillStyle = haze;
      g.fillRect(X0, base - amp * 2, FW, FH);
      g.globalCompositeOperation = 'source-over';
    }
    return layer;
  }

  private static paintMushrooms(
    g: CanvasRenderingContext2D,
    level: Level,
    t: Theme,
    r: Rng,
    X0: number,
    FW: number,
    H: number,
    yAt: (x: number) => number,
  ): void {
    for (let i = 0, n = 5 + Math.round(r() * 5); i < n; i++) {
      const x = X0 + r() * FW;
      const y = yAt(x) + 8 + r() * H * 0.25;
      const s = 5 + r() * 7;
      const col = level.palette[Math.floor(r() * level.palette.length)] as string;
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.6;
      g.drawImage(glowSprite(col), x - s * 4, y - s * 4, s * 8, s * 8);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.fillRect(x - s * 0.18, y - s * 0.2, s * 0.36, s * 0.9);
      const cap = g.createLinearGradient(x - s * 0.75, 0, x + s * 0.75, 0);
      cap.addColorStop(0, mix(col, '#ffffff', 0.35));
      cap.addColorStop(1, mix(col, '#000000', 0.25));
      g.fillStyle = cap;
      g.beginPath();
      g.ellipse(x, y - s * 0.2, s * 0.75, s * 0.45, 0, Math.PI, 0);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.beginPath();
      g.arc(x - s * 0.3, y - s * 0.42, s * 0.1, 0, 7);
      g.arc(x + s * 0.25, y - s * 0.35, s * 0.08, 0, 7);
      g.fill();
    }
    for (let i = 0, n = Math.round(FW / 14); i < n; i++) {
      const x = X0 + r() * FW;
      const y = yAt(x) + 6 + r() * H * 0.3;
      g.fillStyle = rgba(t.glow, 0.25 + r() * 0.4);
      g.beginPath();
      g.arc(x, y, 0.8 + r() * 1.4, 0, 7);
      g.fill();
    }
  }
}
