/** Words of praise that pop, float up and fade ("Splendido", "Armonia ×3"). */
import { clamp, Easing } from '@/core/math';

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  age: number;
}

const LIFETIME = 1.6;

export class FloatingTexts {
  private readonly items: FloatingText[] = [];

  add(x: number, y: number, text: string, color: string, scale = 1, viewportWidth = Infinity): void {
    this.items.push({ x: clamp(x, 80, viewportWidth - 80), y, text, color, scale, age: 0 });
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i] as FloatingText;
      item.age += dt;
      if (item.age > LIFETIME) this.items.splice(i, 1);
    }
  }

  draw(ctx: CanvasRenderingContext2D, unit: number): void {
    for (const f of this.items) {
      const p = f.age / LIFETIME;
      const pop = Easing.outBack(Math.min(1, f.age / 0.35));
      ctx.globalAlpha = Math.max(0, p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3);
      ctx.font = `italic 600 ${Math.round(unit * 0.62 * f.scale * pop + 2)}px 'Cormorant Garamond', Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#fff';
      ctx.fillText(f.text, f.x, f.y - Easing.outCubic(p) * unit * 1.1);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }
}
