/** A slow drifting camera that offsets the parallax layers; it never moves the vials. */
import { clamp, Easing } from '@/core/math';

export class Camera {
  x = 0;
  y = 0;
  private pointerX = 0;
  private pointerY = 0;
  private kick = 0;

  /** Normalised pointer position, −1…1 on each axis. */
  aim(nx: number, ny: number): void {
    this.pointerX = nx;
    this.pointerY = ny;
  }

  /** A short shake, e.g. when a vial is completed. */
  bump(amount: number): void {
    this.kick = Math.min(10, this.kick + amount);
  }

  nudge(dy: number): void {
    this.y += dy;
  }

  update(dt: number, time: number, exitProgress: number): void {
    this.kick *= Math.exp(-dt * 5);
    this.pointerX *= Math.exp(-dt * 0.25);
    this.pointerY *= Math.exp(-dt * 0.25);
    const targetX = Math.sin(time * 0.13) * 12 + this.pointerX * 22;
    const targetY = Math.cos(time * 0.1) * 7 + this.pointerY * 12 - Easing.inOutCubic(exitProgress) * 30;
    const k = 1 - Math.exp(-dt * 1.6);
    this.x = clamp(this.x + (targetX - this.x) * k, -55, 55);
    this.y = clamp(this.y + (targetY - this.y) * k + Math.sin(time * 47) * this.kick * 0.35, -62, 62);
  }
}
