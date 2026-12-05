# Elixir Glade

A zen, fairy-tale potion sorting puzzle. Pour the elixirs until every vial holds a single
colour — no timers, no rush, just an endless path of glades, each one different.

**Play:** https://mayday-gaming.github.io/elixir-glade/

## Features

- Infinite procedurally generated levels, each one proven solvable by a built-in solver
- Difficulty grows with more colours (3 → 14), taller vials (4 → 6 layers), hidden layers and
  smaller spare vials that force you to plan ahead
- Optional three-star goals: finish within the move target shown in the header
- **Daily glade**: the same puzzle for every player, new each day, harder through the week
- Six charms: Undo, Extra vial, Firefly hint, Moon reveal, Vortex shuffle, Fairy spell
- 3D glass vials, sloshing liquids, parallax scenery, combos and procedural pentatonic sound
- Works offline (fonts are bundled) and saves progress locally

## Getting started

Requires Node.js 20+ (see `.nvmrc`).

```bash
npm install
npm run dev        # local dev server with hot reload
npm run build      # type-check and build to dist/
npm run preview    # serve the production build
```

| Script              | What it does                                      |
| ------------------- | ------------------------------------------------- |
| `npm test`          | Unit tests (Vitest)                               |
| `npm run lint`      | ESLint, including the architecture boundary rules |
| `npm run typecheck` | TypeScript in strict mode                         |
| `npm run format`    | Prettier                                          |
| `npm run check`     | Everything CI runs                                |

## Project structure

```
src/
  core/     pure domain: board rules, commands, solver, level generator
  game/     application layer: Game facade, events, powers, economy, saves
  render/   canvas scene, vial painter, animations, parallax background
  audio/    procedural Web Audio sound design
  ui/       HUD, charm bar, dialogs
  input/    pointer input
  i18n/     user-facing copy (Italian)
  main.ts   composition root
tests/      unit tests
```

The architecture, the dependency rules and the design patterns used (Facade, Command +
Memento, Strategy, Observer, State machine, Repository, Factory, Ports & Adapters, Flyweight)
are described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Deployment

Every push to `main` runs CI and deploys `dist/` to GitHub Pages through
`.github/workflows/deploy.yml`. One-time setup: **Settings → Pages → Source: GitHub Actions**.

## Contributing

Commits follow [Conventional Commits](https://www.conventionalcommits.org/). Run `npm run check`
before opening a pull request.
