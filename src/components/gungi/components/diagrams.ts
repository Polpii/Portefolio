/** positions for the diagrams; every mark comes from the rules engine */
import { FORT, Game, INF, JUMPS, RAYS, type ModeName, type Move } from "../engine/game";
import type { Mark } from "./Board";

export const sq = (x: number, y: number) => y * 9 + x;
const empty = () => Array.from({ length: 81 }, () => [] as number[]);
const noHand = () => [new Array(15).fill(0), new Array(15).fill(0)];

export function position(towers: Record<number, number[]>, opts: { mode?: ModeName; turn?: number; hand?: number[][] } = {}) {
  const b = empty();
  for (const [k, t] of Object.entries(towers)) b[+k] = t.slice();
  return Game.fromState({ mode: opts.mode ?? "advanced", board: b, hand: opts.hand ?? noHand(), turn: opts.turn ?? 0 });
}

export function marksOf(list: [number, Mark][]) {
  const m = new Map<number, Mark[]>();
  for (const [s, k] of list) m.set(s, [...(m.get(s) ?? []), k]);
  return m;
}

/** where piece type p of `side` can go from the middle of an empty board, standing on a tower of height t */
export function explorer(p: number, t: number, side = 0) {
  const s = side === 0 ? 1 : -1, f = side === 0 ? 1 : -1;
  const g = position({ [sq(4, 4)]: [...new Array(t - 1).fill(s * FORT), s * p] }, { turn: side });
  const jumpSq = new Set((JUMPS[p] ?? []).filter(([, , lo]) => t >= lo).map(([dx, dy]) => sq(4 + dx, 4 + dy * f)));
  const marks: [number, Mark][] = [[sq(4, 4), "from"]];
  let reach = 0;
  for (const m of g.pseudo(side)) if (m.k === "m" && m.from === sq(4, 4)) {
    marks.push([m.to, jumpSq.has(m.to) ? "jump" : "move"]);
    reach = Math.max(reach, Math.abs((m.to % 9) - 4), Math.abs(((m.to / 9) | 0) - 4));
  }
  // zoom on the squares the piece can reach; pieces that slide any distance are drawn on 7x7 (the text says "any distance")
  const slides = RAYS[p].some(([, b]) => b === INF);
  const r = Math.min(slides ? 3 : 4, Math.max(2, reach));
  return { board: g.board, marks: marksOf(marks), crop: { x0: 4 - r, x1: 4 + r, y0: 4 - r, y1: 4 + r } };
}

/** the position after a move that must be legal (a wrong diagram fails loudly) */
export function after(g: Game, m: Move) {
  const h = g.copy();
  if (!h.treeMoves().some((x) => JSON.stringify(x) === JSON.stringify(m))) throw new Error("diagram move is not legal: " + JSON.stringify(m));
  h.push(m);
  return h;
}

/** marks of the moves of the piece on `from` (engine moves of its owner) */
export function movesFrom(g: Game, from: number): [number, Mark][] {
  const out: [number, Mark][] = [[from, "from"]];
  const t = g.board[from];
  for (const m of g.pseudo(t[t.length - 1] > 0 ? 0 : 1)) if (m.k === "m" && m.from === from) out.push([m.to, m.mode === 1 ? "capture" : g.board[m.to].length ? "stack" : "move"]);
  return out;
}
