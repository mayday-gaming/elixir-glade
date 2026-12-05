/**
 * Composition root: the only place that knows every concrete class.
 * It builds the object graph and wires the layers together (dependency injection by hand).
 */
import '@fontsource/quicksand/500.css';
import '@fontsource/quicksand/600.css';
import '@fontsource/quicksand/700.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600-italic.css';
import './styles/main.css';

import { connectAudio } from './audio/audio-director';
import { AudioEngine } from './audio/audio-engine';
import { EventBus } from './game/event-bus';
import type { GameEvents } from './game/events';
import { Game } from './game/game';
import { StorageProgressRepository } from './game/progress-repository';
import { it as strings } from './i18n/it';
import { bindPointerInput } from './input/pointer-input';
import { GameLoop } from './render/game-loop';
import { Scene } from './render/scene';
import { Viewport } from './render/viewport';
import { IntroDialog, ShopDialog, WinDialog } from './ui/dialogs';
import { byId } from './ui/dom';
import { Hud } from './ui/hud';
import { PowerBar } from './ui/power-bar';
import { Toast } from './ui/toast';

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function bootstrap(): void {
  const canvas = byId<HTMLCanvasElement>('stage');
  canvas.setAttribute('aria-label', strings.aria.canvas);
  const bus = new EventBus<GameEvents>();
  const viewport = new Viewport(canvas);
  viewport.resize();

  let hud: Hud | null = null;
  let powerBar: PowerBar | null = null;
  const scene = new Scene({
    canvas,
    viewport,
    bus,
    bounds: () => ({
      top: (hud?.bottom ?? 70) + 14,
      bottom: (powerBar?.top ?? window.innerHeight - 100) - 10,
    }),
    texts: {
      praise: () => strings.praise[Math.floor(Math.random() * strings.praise.length)] as string,
      combo: (n) => strings.combo(n),
    },
    onPourTick: (fill) => audio.pour(fill),
  });

  const game = new Game({
    bus,
    repository: new StorageProgressRepository(safeLocalStorage()),
    presenter: scene,
  });
  const audio = new AudioEngine(game.soundOn);
  scene.bind(game);
  connectAudio(bus, audio);

  const toast = new Toast();
  const intro = new IntroDialog(strings, () => audio.soft());
  hud = new Hud(
    bus,
    strings,
    {
      restart: () => {
        audio.unlock();
        game.restart();
      },
      help: () => intro.open(strings.backToGame),
      toggleSound: () => {
        const on = !audio.isEnabled;
        audio.unlock();
        audio.setEnabled(on);
        game.setSoundOn(on);
        if (on) audio.soft();
        return on;
      },
    },
    game.soundOn,
  );
  powerBar = new PowerBar(game, bus, strings);
  new WinDialog(game, bus, strings);
  new ShopDialog(game, bus, strings);

  bus.on('notice', ({ message, duration }) => toast.show(message, duration));
  bus.on('level:novelty', (novelty) =>
    setTimeout(
      () =>
        novelty.kind === 'hidden'
          ? toast.show(strings.noveltyHidden, 4200)
          : toast.show(strings.noveltyTall(novelty.capacity), 3200),
      900,
    ),
  );

  bindPointerInput(canvas, game, scene, () => audio.unlock());
  document.addEventListener('click', () => audio.unlock(), { capture: true });

  game.start();
  hud.setPetals(game.economy.petals);
  powerBar.render();
  intro.open(game.savedLevel > 1 ? strings.continueAt(game.savedLevel) : strings.play);

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      viewport.resize();
      scene.resize();
    }, 120);
  });
  // Fonts change the header height: re-layout once they are ready.
  void document.fonts?.ready.then(() => scene.resize());

  if (import.meta.env.DEV) {
    // Debug handle for the browser console and end-to-end checks; stripped from production builds.
    Object.assign(window, { __elixir: { game, scene } });
  }

  new GameLoop((dt) => {
    scene.update(dt);
    scene.draw();
  }).start();
}

bootstrap();
