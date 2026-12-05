import { byId } from './dom';

export class Toast {
  private readonly el = byId('toast');
  private timer = 0;

  show(message: string, durationMs = 2400): void {
    this.el.textContent = message;
    this.el.classList.add('on');
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.el.classList.remove('on'), durationMs);
  }
}
