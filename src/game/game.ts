/**
 * Game: the application service / facade the UI talks to.
 * It orchestrates the domain (Board, commands, generator, scoring, economy) and publishes events;
 * it never draws, plays sounds or touches the DOM.
 */
import { Board, type PourResult } from '@/core/board';
import { CommandHistory, PourCommand, RearrangeCommand, RestoredCommand } from '@/core/commands';
import { LevelGenerator } from '@/core/level-generator';
import { hash2 } from '@/core/random';
import { type Stars, starsFor } from '@/core/scoring';
import type { ColorId, Level, Move } from '@/core/types';
import { Economy } from './economy';
import type { EventBus } from './event-bus';
import type { GameEvents, ResetEffect } from './events';
import { DailySource, type GameMode, JourneySource, type LevelSource, localDateKey } from './level-source';
import type { BoardPresenter, Scheduler } from './ports';
import type { PowerContext } from './powers/power';
import { powerById } from './powers/powers';
import type { ProgressRepository, SaveData } from './progress-repository';
import { createGameFlow, type GamePhase } from './state-machine';
import { POWER_IDS, type PowerId } from './types';

export const GameRules = {
  historyLimit: 60,
  persistedHistory: 25,
  comboWindowMs: 7000,
  baseReward: 8,
  rewardPerExtraStar: 3,
  dailyBaseReward: 20,
  dailyRewardPerStar: 5,
  giftEveryLevels: 3,
  autoPlayPauseMs: 70,
  stuckCheckDelayMs: 400,
} as const;

/** Charms that do part of the work for the player: using one caps the level at two stars. */
export const ASSISTING_POWERS: ReadonlySet<PowerId> = new Set(['flask', 'hint', 'swirl', 'magic']);

const Messages = {
  busy: 'Un attimo, la pozione sta scorrendo…',
  wait: 'Un attimo…',
  stuck: 'Nessuna mossa possibile: prova Annulla, Ampolla o Vortice.',
  dailyName: 'Radura del giorno',
} as const;

export interface GameDependencies {
  readonly bus: EventBus<GameEvents>;
  readonly repository: ProgressRepository;
  readonly presenter: BoardPresenter;
  readonly createGenerator?: (salt: number) => LevelGenerator;
  readonly now?: () => number;
  readonly today?: () => string;
  readonly random?: () => number;
  readonly schedule?: Scheduler;
}

export interface DailyStatus {
  readonly date: string;
  readonly completed: boolean;
  readonly stars: number;
}

/** Read-only view of the game used by renderers. */
export interface GameView {
  readonly level: Level;
  readonly board: Board;
  readonly selection: number;
  readonly hint: Move | null;
  readonly phase: GamePhase;
}

export class Game implements GameView {
  private readonly bus: EventBus<GameEvents>;
  private readonly presenter: BoardPresenter;
  private readonly now: () => number;
  private readonly today: () => string;
  private readonly random: () => number;
  private readonly schedule: Scheduler;
  private readonly flow = createGameFlow();
  private readonly history = new CommandHistory(GameRules.historyLimit);
  private readonly generator: LevelGenerator;
  private readonly save: SaveData;
  readonly economy: Economy;

  private source!: LevelSource;
  private currentLevel!: Level;
  private currentBoard!: Board;
  private extraVials = 0;
  private assisted = false;
  private moves = 0;
  private selected = -1;
  private hintMove: Move | null = null;
  private autoPlaying = false;
  private completed = new Set<number>();
  private combo = 0;
  private lastCompletionAt = Number.NEGATIVE_INFINITY;
  private readonly powerContext: PowerContext;

  constructor(private readonly deps: GameDependencies) {
    this.bus = deps.bus;
    this.presenter = deps.presenter;
    this.now = deps.now ?? (() => Date.now());
    this.today = deps.today ?? (() => localDateKey());
    this.random = deps.random ?? Math.random;
    this.schedule = deps.schedule ?? ((fn, ms) => void setTimeout(fn, ms));
    this.save = deps.repository.load();
    this.economy = new Economy(this.save.petals, this.save.inventory, this.bus);
    this.generator = (deps.createGenerator ?? ((salt) => new LevelGenerator(salt)))(this.save.salt);
    this.powerContext = this.createPowerContext();
  }

  // ---------------------------------------------------------------- queries

  get level(): Level {
    return this.currentLevel;
  }
  get board(): Board {
    return this.currentBoard;
  }
  get selection(): number {
    return this.selected;
  }
  get hint(): Move | null {
    return this.hintMove;
  }
  get phase(): GamePhase {
    return this.flow.state;
  }
  get mode(): GameMode {
    return this.source.mode;
  }
  get moveCount(): number {
    return this.moves;
  }
  get canUndo(): boolean {
    return this.history.size > 0;
  }
  get extraVialCount(): number {
    return this.extraVials;
  }
  get soundOn(): boolean {
    return this.save.soundOn;
  }
  get journeyLevel(): number {
    return this.save.level;
  }

  bestStars(levelIndex: number): number {
    return this.save.stars[String(levelIndex)] ?? 0;
  }

  dailyStatus(): DailyStatus {
    const date = this.today();
    const record = this.save.daily;
    const completed = record?.date === date;
    return { date, completed, stars: completed ? record.stars : 0 };
  }

  // ---------------------------------------------------------------- commands

  /** Resumes where the player left off: today's daily glade if it was in progress, else the journey. */
  start(): void {
    const dailyKey = this.dailySource().key;
    const resumeDaily = this.save.lastMode === 'daily' && this.save.sessions.daily?.key === dailyKey;
    this.load(resumeDaily ? this.dailySource() : this.journeySource(), true);
  }

  playJourney(): boolean {
    return this.switchTo(this.journeySource());
  }

  playDaily(): boolean {
    return this.switchTo(this.dailySource());
  }

  setSoundOn(on: boolean): void {
    this.save.soundOn = on;
    this.persist();
  }

  /** A tap on vial `index` (or −1 for empty space). Implements select → pour. */
  tapVial(index: number): void {
    if (!this.flow.is('playing') || this.autoPlaying) return;
    if (index < 0) return this.select(-1);

    const current = this.selected;
    if (current < 0) {
      if (this.isSelectable(index)) this.select(index);
      else if (!this.presenter.isBusy(index)) this.bus.emit('vial:rejected', { index });
      return;
    }
    if (current === index) return this.select(-1);

    const amount = this.presenter.isBusy(index) ? 0 : this.currentBoard.pourAmount(current, index);
    if (amount > 0) {
      this.select(-1);
      void this.pour(current, index);
      return;
    }
    const sameColor = this.currentBoard.topColor(index) === this.currentBoard.topColor(current);
    if (this.isSelectable(index) && !sameColor) {
      this.select(index);
    } else {
      this.bus.emit('vial:rejected', { index });
      this.select(-1);
    }
  }

  usePower(id: PowerId): void {
    if (!this.flow.is('playing')) return;
    const power = powerById(id);
    if (this.autoPlaying && id !== 'flask') return this.notify(Messages.wait, 1200);
    if (!power.allowedWhileBusy && this.presenter.isAnimating()) return this.notify(Messages.busy, 1400);
    if (this.economy.count(id) <= 0) {
      this.bus.emit('power:unavailable', { id });
      return;
    }
    if (power.activate(this.powerContext)) {
      this.economy.consume(id);
      if (ASSISTING_POWERS.has(id)) this.assisted = true;
      this.bus.emit('power:used', { id });
      this.persist();
    }
  }

  buyPower(id: PowerId): boolean {
    const ok = this.economy.purchase(id, powerById(id).cost);
    if (ok) {
      this.bus.emit('power:purchased', { id });
      this.persist();
    }
    return ok;
  }

  restart(): void {
    if (!this.flow.is('playing') || this.autoPlaying || this.presenter.isAnimating()) return;
    this.currentBoard = this.freshBoard(this.currentLevel);
    this.extraVials = 0;
    this.assisted = false;
    this.setMoves(0);
    this.history.clear();
    this.afterBoardReset(
      'restart',
      Array.from({ length: this.currentBoard.size }, (_, i) => i),
    );
  }

  /** After a win: the next journey level (or back to the journey after the daily glade). */
  async nextLevel(): Promise<void> {
    if (!this.flow.is('won')) return;
    this.flow.transition('leaving');
    this.bus.emit('level:exiting', {});
    await this.presenter.animateExit();
    this.load(this.journeySource(), true);
  }

  // ---------------------------------------------------------------- level lifecycle

  private journeySource(): LevelSource {
    return new JourneySource(this.generator, this.save.level);
  }

  private dailySource(): LevelSource {
    return new DailySource(this.today(), Messages.dailyName);
  }

  private switchTo(source: LevelSource): boolean {
    if (this.autoPlaying || this.presenter.isAnimating()) return false;
    if (this.source?.key === source.key && this.flow.is('playing')) return true;
    this.persist();
    if (this.flow.is('won')) this.flow.transition('leaving');
    this.load(source, true);
    return true;
  }

  private freshBoard(level: Level): Board {
    return new Board(level.vials, level.capacity, level.capacities);
  }

  private load(source: LevelSource, resume: boolean): void {
    const level = source.create();
    const session = this.save.sessions[source.mode];
    const capacities = [...level.capacities, ...Array<number>(session?.extraVials ?? 0).fill(level.capacity)];
    const canResume =
      resume &&
      session?.key === source.key &&
      session.vials.length === capacities.length &&
      session.vials.flat().length === level.colorCount * level.capacity;

    this.source = source;
    this.currentLevel = level;
    this.currentBoard = canResume
      ? new Board(session.vials, level.capacity, capacities)
      : this.freshBoard(level);
    this.history.clear();
    if (canResume)
      session.history.forEach((s) => this.history.push(new RestoredCommand(this.currentBoard, s)));
    this.extraVials = canResume ? session.extraVials : 0;
    this.assisted = canResume ? session.assisted : false;
    this.moves = canResume ? session.moves : 0;
    this.selected = -1;
    this.hintMove = null;
    this.autoPlaying = false;
    this.completed = new Set(this.currentBoard.completedIndices());
    this.combo = 0;
    this.save.lastMode = source.mode;
    if (!this.flow.is('playing')) this.flow.transition('playing');

    this.bus.emit('level:loaded', { level, board: this.currentBoard, mode: source.mode, resumed: canResume });
    this.bus.emit('moves:changed', { moves: this.moves, par: level.par });
    this.announceNovelties(level);
    this.persist();
  }

  private announceNovelties(level: Level): void {
    if (level.hiddenRatio > 0 && this.markSeen('hidden')) {
      this.bus.emit('level:novelty', { kind: 'hidden' });
    } else if (level.capacities.some((c) => c < level.capacity) && this.markSeen('small-vials')) {
      this.bus.emit('level:novelty', { kind: 'small' });
    } else if (level.capacity >= 5 && this.markSeen(`tall-${level.capacity}`)) {
      this.bus.emit('level:novelty', { kind: 'tall', capacity: level.capacity });
    }
  }

  private markSeen(key: string): boolean {
    if (this.save.seen.includes(key)) return false;
    this.save.seen.push(key);
    return true;
  }

  // ---------------------------------------------------------------- play

  private isSelectable(index: number): boolean {
    return (
      !this.presenter.isBusy(index) &&
      this.currentBoard.layers(index).length > 0 &&
      !this.currentBoard.isComplete(index)
    );
  }

  private select(index: number): void {
    if (index === this.selected) return;
    const previous = this.selected;
    this.selected = index;
    this.bus.emit('selection:changed', { index, previous });
  }

  private setHint(move: Move | null): void {
    this.hintMove = move;
    this.bus.emit('hint:changed', { move });
  }

  private setMoves(moves: number): void {
    this.moves = Math.max(0, moves);
    this.bus.emit('moves:changed', { moves: this.moves, par: this.currentLevel.par });
  }

  private async pour(from: number, to: number): Promise<void> {
    const command = new PourCommand(this.currentBoard, from, to);
    command.execute();
    this.history.push(command);
    this.setMoves(this.moves + 1);
    if (this.hintMove) this.setHint(null);
    this.bus.emit('pour:started', command.result);
    await this.presenter.animatePour(command.result);
    this.onPourSettled(command.result);
  }

  private onPourSettled(result: PourResult): void {
    if (
      this.flow.is('playing') &&
      this.currentBoard.isComplete(result.to) &&
      !this.completed.has(result.to)
    ) {
      this.completed.add(result.to);
      const t = this.now();
      this.combo = t - this.lastCompletionAt < GameRules.comboWindowMs ? this.combo + 1 : 1;
      this.lastCompletionAt = t;
      const bonus = this.combo - 1;
      if (bonus > 0) this.economy.addPetals(bonus);
      this.bus.emit('vial:completed', {
        index: result.to,
        color: this.currentBoard.topColor(result.to) as ColorId,
        combo: this.combo,
        bonus,
      });
    }
    this.persist();
    if (!this.flow.is('playing')) return;
    if (!this.presenter.isAnimating() && this.currentBoard.isSolved()) return this.win();
    if (!this.autoPlaying) this.checkStuck();
  }

  private checkStuck(): void {
    if (this.currentBoard.hasAnyMove()) return;
    this.schedule(() => {
      if (this.flow.is('playing') && !this.currentBoard.hasAnyMove()) {
        this.bus.emit('stuck', {});
        this.notify(Messages.stuck, 3200);
      }
    }, GameRules.stuckCheckDelayMs);
  }

  private win(): void {
    this.flow.transition('won');
    this.select(-1);
    this.hintMove = null;
    const level = this.currentLevel;
    const stars = starsFor(this.moves, level.par, this.assisted);
    let reward = 0;
    let gift: PowerId | null = null;
    let best: Stars;

    if (this.source.mode === 'daily') {
      const date = this.today();
      const previous = this.save.daily?.date === date ? this.save.daily.stars : 0;
      if (!previous) reward = GameRules.dailyBaseReward + stars * GameRules.dailyRewardPerStar;
      best = Math.max(previous, stars) as Stars;
      this.save.daily = { date, stars: best };
    } else {
      const key = String(level.index);
      best = Math.max(this.save.stars[key] ?? 0, stars) as Stars;
      this.save.stars[key] = best;
      reward =
        GameRules.baseReward + Math.floor(level.index / 3) + (stars - 1) * GameRules.rewardPerExtraStar;
      if (level.index % GameRules.giftEveryLevels === 0) {
        gift = POWER_IDS[(hash2(level.index, this.save.salt) >>> 3) % POWER_IDS.length] as PowerId;
        this.economy.grant(gift);
      }
      this.save.level = level.index + 1;
    }

    if (reward) this.economy.addPetals(reward);
    delete this.save.sessions[this.source.mode];
    this.writeSave();
    this.bus.emit('level:won', {
      level,
      mode: this.source.mode,
      reward,
      gift,
      stars,
      best,
      moves: this.moves,
      par: level.par,
      assisted: this.assisted,
    });
  }

  private afterBoardReset(effect: ResetEffect, changed: number[]): void {
    this.select(-1);
    if (this.hintMove) this.setHint(null);
    this.completed = new Set(this.currentBoard.completedIndices());
    this.bus.emit('board:reset', { effect, changed });
    this.persist();
  }

  private notify(message: string, duration?: number): void {
    this.bus.emit('notice', { message, duration });
  }

  private persist(): void {
    if (this.flow.is('playing') && this.source) {
      this.save.sessions[this.source.mode] = {
        key: this.source.key,
        vials: this.currentBoard.snapshot().map((v) => v.map((l) => ({ ...l }))),
        extraVials: this.extraVials,
        assisted: this.assisted,
        moves: this.moves,
        history: this.history
          .mementos(GameRules.persistedHistory)
          .map((s) => s.map((v) => v.map((l) => ({ ...l })))),
      };
    }
    this.writeSave();
  }

  private writeSave(): void {
    this.save.petals = this.economy.petals;
    this.save.inventory = this.economy.snapshot();
    this.deps.repository.save(this.save);
  }

  private async runAutoPlay(moves: readonly Move[]): Promise<void> {
    this.autoPlaying = true;
    try {
      for (const move of moves) {
        if (!this.flow.is('playing') || !this.currentBoard.canPour(move.from, move.to)) break;
        await this.pour(move.from, move.to);
        await new Promise<void>((resolve) => this.schedule(resolve, GameRules.autoPlayPauseMs));
      }
    } finally {
      this.autoPlaying = false;
    }
    if (this.flow.is('playing')) {
      if (!this.presenter.isAnimating() && this.currentBoard.isSolved()) this.win();
      else this.checkStuck();
    }
  }

  private createPowerContext(): PowerContext {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const game = this;
    return {
      get board() {
        return game.currentBoard;
      },
      get extraVials() {
        return game.extraVials;
      },
      get undoAvailable() {
        return game.history.size > 0;
      },
      isBusy: () => game.autoPlaying || game.presenter.isAnimating(),
      undo: () => {
        const before = game.currentBoard.snapshot();
        game.history.undo();
        game.setMoves(game.moves - 1);
        const changed = before
          .map((vial, i) => (JSON.stringify(vial) !== JSON.stringify(game.currentBoard.layers(i)) ? i : -1))
          .filter((i) => i >= 0);
        game.afterBoardReset('undo', changed);
      },
      addExtraVial: () => {
        const index = game.currentBoard.addEmptyVial();
        game.extraVials++;
        game.bus.emit('vial:added', { index });
      },
      showHint: (move) => {
        game.select(-1);
        game.setHint(move);
      },
      revealHidden: () => {
        const positions = game.currentBoard.revealAll();
        // Once known, a colour stays known even after undo.
        game.history.rewriteAll((s) => s.map((v) => v.map((l) => ({ color: l.color, hidden: false }))));
        game.bus.emit('board:revealed', { positions });
      },
      rearrange: (contents: ReadonlyMap<number, readonly ColorId[]>) => {
        const command = new RearrangeCommand(game.currentBoard, contents);
        command.execute();
        game.history.push(command);
        game.afterBoardReset('swirl', [...contents.keys()]);
      },
      autoPlay: (moves) => {
        game.select(-1);
        void game.runAutoPlay(moves);
      },
      notify: (message) => game.notify(message),
      random: () => game.random(),
    };
  }
}
