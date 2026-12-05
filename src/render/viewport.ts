/** Canvas size in CSS pixels plus the device pixel ratio actually used for drawing. */
export class Viewport {
  width = 0;
  height = 0;
  dpr = 1;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly maxDpr = 2,
  ) {}

  resize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(this.maxDpr, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }
}
