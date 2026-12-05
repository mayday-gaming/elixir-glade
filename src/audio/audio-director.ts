/** Observer that turns game events into sounds and haptics, keeping both out of the game logic. */
import type { EventBus } from '@/game/event-bus';
import type { GameEvents } from '@/game/events';
import type { PowerId } from '@/game/types';
import type { AudioEngine } from './audio-engine';

const vibrate = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
};

export function connectAudio(bus: EventBus<GameEvents>, audio: AudioEngine): void {
  const powerSounds: Record<PowerId, () => void> = {
    undo: () => audio.rewind(),
    flask: () => audio.sparkle(),
    hint: () => audio.soft(),
    moon: () => audio.magic(),
    swirl: () => audio.magic(),
    magic: () => audio.magic(),
  };

  bus.on('selection:changed', ({ index }) => {
    if (index >= 0) {
      audio.select();
      vibrate(6);
    }
  });
  bus.on('vial:rejected', () => {
    audio.reject();
    vibrate(12);
  });
  bus.on('vial:completed', ({ combo }) => {
    audio.complete(combo);
    vibrate(18);
  });
  bus.on('board:reset', ({ effect }) => {
    if (effect === 'restart') audio.rewind();
  });
  bus.on('level:won', () => setTimeout(() => audio.win(), 300));
  bus.on('power:used', ({ id }) => powerSounds[id]());
  bus.on('power:purchased', () => audio.soft());
}
