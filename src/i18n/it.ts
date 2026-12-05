/** Italian UI copy. Every user-facing string lives here. */
import type { PowerId } from '@/game/types';

const dayFormat = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long' });

/** `2026-12-05` → `5 dicembre`. */
function formatDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return dayFormat.format(new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1));
}

export const it = {
  title: 'Elixir Glade',
  intro:
    'Versa le pozioni finché ogni ampolla custodisce un solo colore. Nessun tempo, nessuna fretta: solo un sentiero infinito di radure, ognuna diversa. Se resti entro le mosse indicate in alto conquisti tre stelle.',
  play: 'Gioca',
  continueAt: (level: number) => `Continua · Livello ${level}`,
  backToGame: 'Torna al gioco',
  levelLabel: (level: number) => `Livello ${level}`,
  winTitle: 'Armonia ritrovata',
  next: 'Prossima radura',
  backToJourney: 'Torna al sentiero',
  gift: (name: string) => `Un dono della radura: <b>+1 ${name}</b>`,
  moves: (moves: number, par: number) => `${moves}/${par}`,
  movesLabel: (moves: number, par: number) => `${moves} mosse su ${par} per tre stelle`,
  winMoves: (moves: number, par: number) =>
    moves <= par
      ? `${moves} mosse: hai eguagliato l’obiettivo di ${par}`
      : `${moves} mosse · obiettivo ${par}`,
  winAssisted: 'Con un aiuto magico si ottengono al massimo due stelle.',
  starsLabel: (n: number) => `${n} stelle su 3`,
  bestStars: (n: number) => `Record: ${'★'.repeat(n)}${'☆'.repeat(3 - n)}`,
  dailyLabel: (date: string) => formatDay(date),
  dailyPlay: 'Radura del giorno',
  dailyContinue: 'Continua la radura del giorno',
  dailyNote: 'Lo stesso puzzle per tutti, nuovo ogni giorno. La prima vittoria regala petali extra.',
  dailyDone: (stars: number) =>
    `Radura di oggi completata con ${stars} ${stars === 1 ? 'stella' : 'stelle'}. Puoi rigiocarla per migliorare.`,
  dailyComeBack: 'Torna domani per una nuova radura.',
  shopBuy: (cost: number) => `Evoca per ${cost} petali`,
  shopLater: 'Non ora',
  shopBalance: (petals: number) => `Hai ${petals} petali.`,
  shopShort: (petals: number) => `Hai ${petals} petali: completa altre radure per raccoglierne.`,
  noveltyHidden: 'Novità: alcuni strati sono avvolti nel mistero. Si svelano quando restano in cima.',
  noveltyTall: (capacity: number) => `Novità: ampolle più alte, a ${capacity} strati.`,
  noveltySmall: 'Novità: ampolle piccole. Contengono meno strati: usale come appoggio.',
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
