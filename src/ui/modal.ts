/** A modal sheet: toggles visibility and moves focus for keyboard and screen-reader users. */
export class Modal {
  private lastFocus: Element | null = null;

  constructor(private readonly root: HTMLElement) {
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && root.dataset.dismissible === 'true') this.close();
    });
  }

  get isOpen(): boolean {
    return this.root.classList.contains('on');
  }

  open(focus?: HTMLElement): void {
    this.lastFocus = document.activeElement;
    this.root.classList.add('on');
    this.root.removeAttribute('aria-hidden');
    focus?.focus({ preventScroll: true });
  }

  close(): void {
    this.root.classList.remove('on');
    this.root.setAttribute('aria-hidden', 'true');
    if (this.lastFocus instanceof HTMLElement) this.lastFocus.focus({ preventScroll: true });
  }
}
