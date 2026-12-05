/** Translates pointer events into game intents and camera aim. */
import type { Game } from '@/game/game';
import type { Scene } from '@/render/scene';

export function bindPointerInput(
  canvas: HTMLCanvasElement,
  game: Game,
  scene: Scene,
  onFirstGesture: () => void,
): void {
  canvas.addEventListener('pointerdown', (e) => {
    onFirstGesture();
    // Touches nudge the camera gently towards where the finger landed.
    scene.camera.aim(
      (e.clientX / window.innerWidth - 0.5) * 0.8,
      (e.clientY / window.innerHeight - 0.5) * 0.8,
    );
    game.tapVial(scene.hitTest(e.clientX, e.clientY));
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      scene.camera.aim((e.clientX / window.innerWidth - 0.5) * 2, (e.clientY / window.innerHeight - 0.5) * 2);
    }
  });
}
