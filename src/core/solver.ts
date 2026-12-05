/**
 * Depth-first solver with move ordering and transposition pruning.
 *
 * It answers two questions: "is this deal solvable?" (used by the level generator)
 * and "what is a good next move?" (used by the hint and auto-play powers).
 * Hidden layers are irrelevant here: the solver always sees the true colours.
 * Vials may have different capacities; a colour is sorted once all its
 * `unitsPerColor` layers share one vial.
 */
import type { ColorStack, Move } from './types';

export interface SolveResult {
  readonly solved: boolean;
  readonly path: readonly Move[];
  /** Number of states expanded; useful as a cost / difficulty indicator. */
  readonly nodes: number;
}

interface Candidate {
  readonly from: number;
  readonly to: number;
  readonly amount: number;
  readonly score: number;
}

export function isUniform(stack: readonly number[]): boolean {
  for (let k = 1; k < stack.length; k++) if (stack[k] !== stack[0]) return false;
  return true;
}

export function topRun(stack: readonly number[]): number {
  const top = stack[stack.length - 1];
  let run = 1;
  for (let k = stack.length - 2; k >= 0 && stack[k] === top; k--) run++;
  return run;
}

/** Every vial is empty or holds all `unitsPerColor` layers of a single colour. */
export function isSortedState(stacks: readonly (readonly number[])[], unitsPerColor: number): boolean {
  return stacks.every((s) => s.length === 0 || (s.length === unitsPerColor && isUniform(s)));
}

export function countCompleted(stacks: readonly (readonly number[])[], unitsPerColor: number): number {
  return stacks.filter((s) => s.length === unitsPerColor && isUniform(s)).length;
}

const uniformCapacities = (count: number, capacity: number): number[] => Array<number>(count).fill(capacity);

/**
 * Legal moves, best first. Moves into several empty vials of the same size are
 * symmetric, so only the first such vial is tried.
 */
function candidateMoves(
  stacks: readonly ColorStack[],
  unitsPerColor: number,
  capacities: readonly number[],
): Candidate[] {
  const moves: Candidate[] = [];
  const firstEmptyBySize = new Map<number, number>();
  stacks.forEach((s, i) => {
    const cap = capacities[i] as number;
    if (!s.length && !firstEmptyBySize.has(cap)) firstEmptyBySize.set(cap, i);
  });

  stacks.forEach((src, from) => {
    if (!src.length) return;
    const srcUniform = isUniform(src);
    if (srcUniform && src.length === unitsPerColor) return;
    const color = src[src.length - 1];
    const run = topRun(src);
    stacks.forEach((dst, to) => {
      if (to === from) return;
      const free = (capacities[to] as number) - dst.length;
      if (!dst.length) {
        if (firstEmptyBySize.get(capacities[to] as number) !== to) return;
        // Moving a uniform vial into an empty one of the same size never helps.
        if (srcUniform && capacities[to] === capacities[from]) return;
        const amount = Math.min(run, free);
        moves.push({ from, to, amount, score: amount < run ? -1 : 0 });
        return;
      }
      if (dst[dst.length - 1] !== color || free <= 0) return;
      const amount = Math.min(run, free);
      let score = amount < run ? -2 : 3;
      if (isUniform(dst)) score += 2;
      if (amount === src.length) score += 1;
      moves.push({ from, to, amount, score });
    });
  });
  return moves.sort((a, b) => b.score - a.score);
}

/** Order-independent key: boards differing only by the order of equal-sized vials are the same state. */
const stateKey = (stacks: readonly ColorStack[], capacities: readonly number[]): string =>
  stacks
    .map((s, i) => `${capacities[i]}:${s.join(',')}`)
    .sort()
    .join('|');

/**
 * @param unitsPerColor layers of each colour (also the standard vial capacity)
 * @param capacities per-vial capacity; defaults to `unitsPerColor` for every vial
 */
export function solve(
  start: readonly (readonly number[])[],
  unitsPerColor: number,
  nodeLimit = 50_000,
  capacities: readonly number[] = uniformCapacities(start.length, unitsPerColor),
): SolveResult {
  const stacks: ColorStack[] = start.map((s) => s.slice());
  const seen = new Set<string>();
  const path: Move[] = [];
  let nodes = 0;
  let aborted = false;

  const transfer = (from: number, to: number, amount: number) => {
    const src = stacks[from] as ColorStack;
    const dst = stacks[to] as ColorStack;
    for (let q = 0; q < amount; q++) dst.push(src.pop() as number);
  };

  const dfs = (): boolean => {
    if (isSortedState(stacks, unitsPerColor)) return true;
    if (++nodes > nodeLimit) {
      aborted = true;
      return false;
    }
    const key = stateKey(stacks, capacities);
    if (seen.has(key)) return false;
    seen.add(key);
    for (const { from, to, amount } of candidateMoves(stacks, unitsPerColor, capacities)) {
      transfer(from, to, amount);
      path.push({ from, to });
      if (dfs()) return true;
      path.pop();
      transfer(to, from, amount);
      if (aborted) return false;
    }
    return false;
  };

  const solved = dfs();
  return { solved, path: solved ? path : [], nodes };
}

/**
 * Applies `path` to `start` and returns the shortest prefix that completes one more vial.
 * Used by the "fairy spell" power to finish exactly one vial for the player.
 */
export function prefixUntilNextCompletion(
  start: readonly (readonly number[])[],
  unitsPerColor: number,
  path: readonly Move[],
  capacities: readonly number[] = uniformCapacities(start.length, unitsPerColor),
): Move[] {
  const stacks: ColorStack[] = start.map((s) => s.slice());
  const initial = countCompleted(stacks, unitsPerColor);
  const prefix: Move[] = [];
  for (const move of path) {
    const src = stacks[move.from] as ColorStack;
    const dst = stacks[move.to] as ColorStack;
    const color = src[src.length - 1];
    const cap = capacities[move.to] as number;
    while (src.length && src[src.length - 1] === color && dst.length < cap) dst.push(src.pop() as number);
    prefix.push(move);
    if (countCompleted(stacks, unitsPerColor) > initial) break;
  }
  return prefix;
}
