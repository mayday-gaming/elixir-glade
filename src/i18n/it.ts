/** Italian UI copy. Every user-facing string lives here. */
import type { PowerId } from '@/game/types';

export const it = {
  title: 'Elixir Glade',
  intro:
    'Versa le pozioni finché ogni ampolla custodisce un solo colore. Nessun tempo, nessuna fretta: solo un sentiero infinito di radure, ognuna diversa.',
  play: 'Gioca',
  continueAt: (level: number) => `Continua · Livello ${level}`,
  backToGame: 'Torna al gioco',
  levelLabel: (level: number) => `Livello ${level}`,
  winTitle: 'Armonia ritrovata',
  winPure: ' · armonia pura',
  next: 'Prossima radura',
  gift: (name: string) => `Un dono della radura: <b>+1 ${name}</b>`,
  pureBonus: 'Nessun incantesimo usato: +5 petali di bonus',
  shopBuy: (cost: number) => `Evoca per ${cost} petali`,
  shopLater: 'Non ora',
  shopBalance: (petals: number) => `Hai ${petals} petali.`,
  shopShort: (petals: number) => `Hai ${petals} petali: completa altre radure per raccoglierne.`,
  noveltyHidden: 'Novità: alcuni strati sono avvolti nel mistero. Si svelano quando restano in cima.',
  noveltyTall: (capacity: number) => `Novità: ampolle più alte, a ${capacity} strati.`,
  combo: (n: number) => `Armonia ×${n}`,
  praise: [
    'Splendido',
    'Che magia',
    'Incantevole',
    'Armonia',
    'Meraviglia',
    'Perfetto',
    'Delizioso',
    'Luminoso',
    'Sublime',
    'Fatato',
  ],
  aria: {
    restart: 'Ricomincia il livello',
    help: 'Guida',
    sound: 'Suono',
    petals: 'Petali',
    canvas: 'Scaffale di ampolle magiche',
  },
  powers: {
    undo: { name: 'Annulla', description: 'Riavvolge il tempo di una mossa.' },
    flask: { name: 'Ampolla', description: "Aggiunge un'ampolla vuota (fino a due per radura)." },
    hint: { name: 'Lucciola', description: 'Una lucciola vola dalla mossa giusta.' },
    moon: { name: 'Luna', description: 'La luce lunare svela i colori nascosti.' },
    swirl: { name: 'Vortice', description: 'Rimescola i colori non ancora ordinati.' },
    magic: { name: 'Incanto', description: "Una fata completa un'ampolla per te." },
  } satisfies Record<PowerId, { name: string; description: string }>,
} as const;

export type Strings = typeof it;
