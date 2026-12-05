# Architecture

Elixir Glade is a small game, but it is built like a product: a pure, tested domain at the
centre, and replaceable adapters (canvas, audio, DOM, storage) around it.

## Layers

```mermaid
flowchart TB
  subgraph Presentation
    UI["ui/ — HUD, charm bar, dialogs, toast"]
    Render["render/ — Scene, VialPainter, PourAnimation, ParallaxBackground"]
    Audio["audio/ — AudioEngine, audio director"]
    Input["input/ — pointer input"]
  end
  subgraph Application
    Game["game/Game — facade, state machine, powers, economy"]
    Bus(("EventBus"))
    Repo["ProgressRepository"]
  end
  subgraph Domain
    Core["core/ — Board, commands, solver, level generator, difficulty"]
  end
  Main["main.ts — composition root"] --> UI & Render & Audio & Input & Game
  Input -->|intents| Game
  UI -->|intents| Game
  Game --> Core
  Game -->|publishes| Bus
  Bus -->|notifies| UI & Render & Audio
  Game -->|BoardPresenter port| Render
  Game --> Repo
```

Dependency rule: arrows only point inwards. `core/` and `game/` never import from
`render/`, `ui/`, `audio/` or `input/`, and never touch `window`/`document`/`localStorage`.
ESLint enforces this (`no-restricted-imports`, `no-restricted-globals`).

## Folder structure

```
src/
  core/          Pure domain: no DOM, no timers, fully unit-tested
    board.ts             Board aggregate — the only place pouring rules live
    commands.ts          Undoable commands + history (Command + Memento)
    solver.ts            DFS solver used for generation, hints and the fairy spell
    level-generator.ts   Deterministic level factory, proven solvable
    difficulty.ts        Difficulty curve (Strategy)
    random.ts, color.ts, math.ts, palette.ts, level-names.ts, types.ts
  game/          Application layer: orchestration, rules of play, persistence
    game.ts              Game facade (what the UI talks to)
    events.ts            Typed catalogue of every game event
    event-bus.ts         Typed Observer
    state-machine.ts     Game flow: playing → won → leaving → playing
    economy.ts           Petals and charm inventory
    progress-repository.ts  Save/load + legacy migration (Repository)
    ports.ts             Interfaces the game needs from the outside (Ports & Adapters)
    powers/              One class per charm (Strategy) + registry
  render/        Canvas presentation
    scene.ts             Implements BoardPresenter; reacts to events
    vial-view.ts         Per-vial presentation state (springs, slosh, cork…)
    vial-painter.ts      3D glass and liquid drawing, cached glass sprites
    pour-animation.ts    The pour choreography as one animation object
    background.ts        Pre-rendered parallax layers
    layout.ts            Pure layout maths (unit-tested)
    camera.ts, particles.ts, ambient.ts, floating-text.ts, stream.ts, sprites.ts, …
  audio/         Procedural Web Audio sound + the event → sound mapping
  ui/            DOM widgets
  input/         Pointer → game intents
  i18n/          All user-facing copy
  styles/        Global CSS
  main.ts        Composition root (manual dependency injection)
tests/           Vitest unit tests for core, game and layout
```

## Design patterns

| Pattern               | Where                                                   | Why                                                                                                                               |
| --------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Facade**            | `game/game.ts`                                          | One small API (`tapVial`, `usePower`, `restart`, `nextLevel`) hides board, history, economy, flow and persistence.                |
| **Command + Memento** | `core/commands.ts`                                      | Every board change is a command that snapshots the board first, so undo is exact — hidden layers included — and can be persisted. |
| **Strategy**          | `game/powers/*`, `core/difficulty.ts`                   | Each charm is an interchangeable `Power`; the difficulty curve is swappable (e.g. for a future challenge mode).                   |
| **Observer**          | `game/event-bus.ts`                                     | The game publishes typed events; scene, UI and audio subscribe. The domain never knows who is listening.                          |
| **State machine**     | `game/state-machine.ts`                                 | Guards the level flow; impossible transitions throw instead of corrupting state.                                                  |
| **Repository**        | `game/progress-repository.ts`                           | The game asks for "the save", not for `localStorage`; storage errors never break play; old saves are migrated.                    |
| **Factory**           | `core/level-generator.ts`                               | Builds a complete, solvable `Level` from `(index, salt)`.                                                                         |
| **Ports & Adapters**  | `game/ports.ts`                                         | `BoardPresenter` lets the game await animations without depending on the canvas; tests use an instant fake.                       |
| **Flyweight**         | `render/sprites.ts`, glass sprites in `vial-painter.ts` | Glow and glass are rendered once and reused by every particle and vial.                                                           |
| **Composition root**  | `main.ts`                                               | The only module that knows concrete classes; everything else receives its dependencies.                                           |

## Key flows

**A pour.** `PointerInput` → `Game.tapVial` → `PourCommand.execute()` (board mutates, history
records a memento) → `BoardPresenter.animatePour()` (the `Scene` runs a `PourAnimation`) →
when it settles, `Game` checks completion (combo, petals) and victory, persists, and emits
events that drive sound, cork, sparkles and the HUD.

**A level.** `LevelGenerator.generate(index)` asks the `DifficultyCurve` for a profile, deals
shuffled layers, rejects dull deals, and keeps only boards the solver can finish — picking the
easiest early on and the hardest later. The same `(index, salt)` always yields the same level.

## Testing

`npm test` runs Vitest on the domain (board rules, commands, solver, generator determinism and
solvability over 40 levels), the game facade (full level played through, undo, shop, save
resume) and the layout maths.
