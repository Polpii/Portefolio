/**
 * Gungi rules engine: a line-by-line TypeScript port of our Python engine (gungigame.py).
 * The port is checked against the Python engine by verify/ (random games + special positions,
 * same legal moves, same results, same network encoding at every position).
 *
 * Board 9x9, square = y * 9 + x. White's home rows are y = 0..2 and White moves "forward" = +y;
 * Black's home rows are y = 6..8. A square holds a tower (array, bottom first, at most 3 pieces).
 * Pieces: +type for White, -type for Black.
 */

export const MARSHAL = 1, GENERAL = 2, LIEUT = 3, MAJOR = 4, SAMURAI = 5, LANCER = 6, RIDER = 7,
  NINJA = 8, FORT = 9, SOLDIER = 10, CANNON = 11, ARCHER = 12, MUSKET = 13, TACT = 14;

export const KANJI: Record<number, string> = {
  1: "帥", 2: "大", 3: "中", 4: "小", 5: "侍", 6: "槍", 7: "馬", 8: "忍", 9: "砦", 10: "兵", 11: "砲", 12: "弓", 13: "筒", 14: "謀",
};
export const COUNT: Record<number, number> = { 1: 1, 2: 1, 3: 1, 4: 2, 5: 2, 6: 3, 7: 2, 8: 2, 9: 2, 10: 4, 11: 1, 12: 2, 13: 1, 14: 1 };

type Dir = [number, number];
const N: Dir = [0, 1], S: Dir = [0, -1], E: Dir = [1, 0], W: Dir = [-1, 0];
const NE: Dir = [1, 1], NW: Dir = [-1, 1], SE: Dir = [1, -1], SW: Dir = [-1, -1];
export const INF = 99;

/** (direction, base range) for the normal moves; forward = N for White */
export const RAYS: Record<number, [Dir, number][]> = {
  [MARSHAL]: [N, NE, E, SE, S, SW, W, NW].map((d) => [d, 1] as [Dir, number]),
  [GENERAL]: [...[N, E, S, W].map((d) => [d, INF] as [Dir, number]), ...[NE, NW, SE, SW].map((d) => [d, 1] as [Dir, number])],
  [LIEUT]: [...[NE, NW, SE, SW].map((d) => [d, INF] as [Dir, number]), ...[N, E, S, W].map((d) => [d, 1] as [Dir, number])],
  [MAJOR]: [N, NE, NW, E, W, S].map((d) => [d, 1] as [Dir, number]),
  [SAMURAI]: [N, NE, NW, S].map((d) => [d, 1] as [Dir, number]),
  [LANCER]: [[N, 2], [NE, 1], [NW, 1], [S, 1]],
  [RIDER]: [[N, 2], [S, 2], [E, 1], [W, 1]],
  [NINJA]: [NE, NW, SE, SW].map((d) => [d, 2] as [Dir, number]),
  [FORT]: [N, E, W, SE, SW].map((d) => [d, 1] as [Dir, number]),
  [SOLDIER]: [[N, 1], [S, 1]],
  [TACT]: [[NE, 1], [NW, 1], [S, 1]],
  [CANNON]: [[E, 1], [W, 1], [S, 1]],
  [MUSKET]: [[SE, 1], [SW, 1]],
  [ARCHER]: [[S, 1]],
};

/** jumps: (dx, dy, lowest tier, squares crossed) */
export type Jump = [number, number, number, [number, number][]];
const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
export const JUMPS: Record<number, Jump[]> = {
  [CANNON]: [3, 4, 5].map((d) => [0, d, d - 2, range(1, d).map((k) => [0, k] as [number, number])] as Jump),
  [MUSKET]: [2, 3, 4].map((d) => [0, d, d - 1, range(1, d).map((k) => [0, k] as [number, number])] as Jump),
  [ARCHER]: [
    [0, 2, 1, [[0, 1]]], [-1, 2, 1, [[0, 1], [-1, 1]]], [1, 2, 1, [[0, 1], [1, 1]]],
    [0, 3, 2, [[0, 1], [0, 2]]], [-2, 3, 2, [[0, 1], [-1, 1], [-1, 2], [-2, 2]]], [2, 3, 2, [[0, 1], [1, 1], [1, 2], [2, 2]]],
    [0, 4, 3, [[0, 1], [0, 2], [0, 3]]], [-3, 4, 3, [[0, 1], [-1, 1], [-1, 2], [-2, 2], [-2, 3], [-3, 3]]],
    [3, 4, 3, [[0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3]]],
  ],
};

export type ModeName = "intro" | "beginner" | "intermediate" | "advanced";
export interface ModeSpec { max: number; mstack: boolean; draft: boolean; setup?: number }
export const MODES: Record<ModeName, ModeSpec> = {
  intro: { max: 2, mstack: false, draft: false, setup: 1 },
  beginner: { max: 2, mstack: false, draft: false, setup: 2 },
  intermediate: { max: 2, mstack: true, draft: true },
  advanced: { max: 3, mstack: true, draft: true },
};
const MODE_LIST: ModeName[] = ["intro", "beginner", "intermediate", "advanced"];

/** fixed setups, rulebook coordinates "column:piece" by row 1..9 (row 1 = Black's back row, column 9 = White's left) */
const SETUPS: Record<number, Record<number, string>> = {
  1: { 1: "6:中 5:帥 4:大", 2: "8:忍 5:槍 2:忍", 3: "9:兵 7:砦 6:侍 5:兵 4:侍 3:砦 1:兵",
    7: "9:兵 7:砦 6:侍 5:兵 4:侍 3:砦 1:兵", 8: "8:忍 5:槍 2:忍", 9: "6:大 5:帥 4:中" },
  2: { 1: "6:中 5:帥 4:大", 2: "8:馬 7:弓 5:槍 3:弓 2:忍", 3: "9:兵 7:砦 6:侍 5:兵 4:侍 3:砦 1:兵",
    7: "9:兵 7:砦 6:侍 5:兵 4:侍 3:砦 1:兵", 8: "8:忍 7:弓 5:槍 3:弓 2:馬", 9: "6:大 5:帥 4:中" },
};
const HANDS: Record<number, Record<number, number>> = {
  1: { [MAJOR]: 2, [LANCER]: 2, [RIDER]: 2, [SOLDIER]: 1 },
  2: { [MAJOR]: 2, [LANCER]: 2, [NINJA]: 1, [RIDER]: 1, [SOLDIER]: 1 },
};
const FROM_KANJI: Record<string, number> = Object.fromEntries(Object.entries(KANJI).map(([k, v]) => [v, Number(k)]));
export const MAXPLY = 400; // play moves (the draft not counted); longer games are draws

/** rulebook column 9..1 (left to right as seen by White) and row 1..9 (top = Black's side) -> our square */
export function rb(col: number, row: number) {
  return (9 - row) * 9 + (9 - col);
}

/**
 * Moves. mode 0 = to an empty square or onto an own top, 1 = capture, 2 = stack on an enemy top, 3 = stack with the Tactician's betrayal.
 * A drop ("d") is a play from the hand, or a placement during the draft. "done" = the draft declaration.
 */
export type Move =
  | { k: "m"; from: number; to: number; mode: 0 | 1 | 2 | 3 }
  | { k: "d"; type: number; to: number; betray: 0 | 1 }
  | { k: "done" };

export function moveStr(m: Move): string {
  if (m.k === "m") return `m,${m.from},${m.to},${m.mode}`;
  if (m.k === "d") return `d,${m.type},${m.to},${m.betray}`;
  return "done";
}
export function parseMove(s: string): Move {
  const p = s.split(",");
  if (p[0] === "m") return { k: "m", from: +p[1], to: +p[2], mode: +p[3] as 0 | 1 | 2 | 3 };
  if (p[0] === "d") return { k: "d", type: +p[1], to: +p[2], betray: +p[3] as 0 | 1 };
  return { k: "done" };
}

export interface Undo {
  m: Move;
  squares: [number, number[]][]; // towers changed by the move, as they were before
  hand: [number[], number[]];
  turn: number; ply: number; draft: boolean; done: [boolean, boolean]; placed: [number, number]; winner: number | null;
  recorded: boolean;
}

const owner = (p: number) => (p > 0 ? 0 : 1);
const fwd = (side: number) => (side === 0 ? 1 : -1);
const sumHand = (h: number[]) => { let s = 0; for (let k = 1; k < 15; k++) s += h[k]; return s; };

export class Game {
  mode: ModeName;
  M: ModeSpec;
  board: number[][];
  hand: [number[], number[]];
  turn = 0; // 0 white, 1 black
  ply = 0;
  draft: boolean;
  done: [boolean, boolean] = [false, false];
  placed: [number, number] = [0, 0];
  winner: number | null = null; // 0, 1, or -1 for a draw
  hist: Map<string, number> = new Map();
  stack: Undo[] = [];
  /** win-in-one shortcut used inside the search tree (gungi3/gungi4 were trained with it on) */
  win1 = true;

  constructor(mode: ModeName = "advanced", init = true) {
    this.mode = mode; this.M = MODES[mode];
    this.board = Array.from({ length: 81 }, () => []);
    this.hand = [new Array(15).fill(0), new Array(15).fill(0)];
    this.draft = this.M.draft;
    if (!init) return;
    if (this.draft) {
      for (const [t, c] of Object.entries(COUNT)) { this.hand[0][+t] = c; this.hand[1][+t] = c; }
    } else {
      const s = this.M.setup!;
      for (const [row, txt] of Object.entries(SETUPS[s])) {
        for (const item of txt.split(" ")) {
          const [col, k] = item.split(":");
          this.board[rb(+col, +row)].push(FROM_KANJI[k] * (+row >= 7 ? 1 : -1));
        }
      }
      for (const [t, c] of Object.entries(HANDS[s])) { this.hand[0][+t] = c; this.hand[1][+t] = c; }
    }
    this.record();
  }

  // ---------- helpers
  owner(p: number) { return owner(p); }

  key(): string {
    let s = "";
    for (const t of this.board) s += t.join(",") + "/";
    return s + "|" + this.hand[0].join(",") + "|" + this.hand[1].join(",") + "|" + this.turn + (this.draft ? "D" : "P") + (this.done[0] ? 1 : 0) + (this.done[1] ? 1 : 0);
  }

  record() {
    const k = this.key(); this.hist.set(k, (this.hist.get(k) ?? 0) + 1);
  }

  copy(): Game {
    const g = new Game(this.mode, false);
    g.board = this.board.map((t) => t.slice());
    g.hand = [this.hand[0].slice(), this.hand[1].slice()];
    g.turn = this.turn; g.ply = this.ply; g.draft = this.draft;
    g.done = [this.done[0], this.done[1]]; g.placed = [this.placed[0], this.placed[1]]; g.winner = this.winner;
    g.hist = new Map(this.hist); g.stack = []; g.win1 = this.win1;
    return g;
  }

  // ---------- move generation
  /** moves of the top pieces of `side` (board moves only) */
  pseudo(side: number): Move[] {
    const out: Move[] = [], B = this.board, f = fwd(side), mx = this.M.max;
    for (let sq = 0; sq < 81; sq++) {
      const tw = B[sq];
      if (!tw.length || owner(tw[tw.length - 1]) !== side) continue;
      const p = Math.abs(tw[tw.length - 1]), t = tw.length, x = sq % 9, y = (sq / 9) | 0;
      const dests: number[] = [];
      for (const [[dx, dy], b] of RAYS[p]) {
        const rng = b === INF ? INF : b + t - 1;
        let k = 1;
        while (k <= rng) {
          const nx = x + dx * k, ny = y + dy * f * k;
          if (!(nx >= 0 && nx < 9 && ny >= 0 && ny < 9)) break;
          dests.push(ny * 9 + nx);
          if (B[ny * 9 + nx].length) break;
          k++;
        }
      }
      const jumps = JUMPS[p];
      if (jumps) {
        for (const [dx, dy, lo, cross] of jumps) {
          if (t < lo) continue;
          const nx = x + dx, ny = y + dy * f;
          if (!(nx >= 0 && nx < 9 && ny >= 0 && ny < 9)) continue;
          if (cross.every(([cx, cy]) => B[(y + cy * f) * 9 + x + cx].length <= t)) dests.push(ny * 9 + nx);
        }
      }
      for (const to of dests) {
        const dt = B[to], h = dt.length;
        if (!h) { out.push({ k: "m", from: sq, to, mode: 0 }); continue; }
        const top = dt[h - 1];
        const canStack = h <= t && h + 1 <= mx && Math.abs(top) !== MARSHAL && (p !== MARSHAL || this.M.mstack);
        if (owner(top) === side) {
          if (canStack) {
            out.push({ k: "m", from: sq, to, mode: 0 });
            if (p === TACT && this.canBetray(side, dt)) out.push({ k: "m", from: sq, to, mode: 3 });
          }
        } else {
          if (h > t) continue;
          out.push({ k: "m", from: sq, to, mode: 1 });
          if (canStack) {
            out.push({ k: "m", from: sq, to, mode: 2 });
            if (p === TACT && this.canBetray(side, dt)) out.push({ k: "m", from: sq, to, mode: 3 });
          }
        }
      }
    }
    return out;
  }

  /** all enemy pieces of the tower can be swapped from the hand; a dropped Tactician has left the hand already */
  canBetray(side: number, tower: number[], dropping = false): boolean {
    const need = new Array(15).fill(0);
    if (dropping) need[TACT] = 1;
    let anyEnemy = false;
    for (const q of tower) if (owner(q) !== side) { need[Math.abs(q)]++; anyEnemy = true; }
    if (!anyEnemy) return false;
    for (let k = 1; k < 15; k++) if (need[k] && this.hand[side][k] < need[k]) return false;
    return true;
  }

  drops(side: number): Move[] {
    const out: Move[] = [], B = this.board, mx = this.M.max;
    let types: number[] = [];
    for (let k = 1; k < 15; k++) if (this.hand[side][k] > 0) types.push(k);
    if (!types.length) return out;
    let y0: number, y1: number; // rows y0..y1 inclusive
    if (this.draft) {
      [y0, y1] = side === 0 ? [0, 2] : [6, 8];
      if (this.placed[side] === 0) {
        if (this.hand[side][MARSHAL]) types = [MARSHAL];
      } else if (types.includes(MARSHAL)) {
        types = types.filter((k) => k !== MARSHAL);
      }
    } else {
      let far = -1;
      for (let sq = 0; sq < 81; sq++) {
        const tw = B[sq];
        if (tw.length && owner(tw[tw.length - 1]) === side) {
          const r = (sq / 9) | 0;
          if (far < 0) far = r;
          else far = side === 0 ? Math.max(far, r) : Math.min(far, r);
        }
      }
      if (far < 0) return out;
      [y0, y1] = side === 0 ? [0, far] : [far, 8];
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = 0; x < 9; x++) {
        const sq = y * 9 + x, tw = B[sq];
        if (tw.length) {
          const top = tw[tw.length - 1];
          if (owner(top) !== side || Math.abs(top) === MARSHAL || tw.length + 1 > mx) continue;
        }
        for (const k of types) {
          if (k === MARSHAL && tw.length && !this.M.mstack) continue;
          out.push({ k: "d", type: k, to: sq, betray: 0 });
          if (k === TACT && tw.length && !this.draft && this.canBetray(side, tw, true)) out.push({ k: "d", type: k, to: sq, betray: 1 });
        }
      }
    }
    return out;
  }

  marshalSq(side: number): number | null {
    const m = side === 0 ? MARSHAL : -MARSHAL;
    for (let sq = 0; sq < 81; sq++) {
      const t = this.board[sq];
      if (t.length && t[t.length - 1] === m) return sq;
    }
    return null;
  }

  /** can the top piece on square a (owned by side) capture the top of square target? */
  hits(a: number, target: number, side: number): boolean {
    const B = this.board, f = fwd(side);
    const tw = B[a], p = Math.abs(tw[tw.length - 1]), t = tw.length;
    if (B[target].length > t) return false;
    const x = a % 9, y = (a / 9) | 0, tx = target % 9, ty = (target / 9) | 0;
    const dx = tx - x, dy = (ty - y) * f;
    for (const [[ux, uy], b] of RAYS[p]) {
      const k = ux ? dx * ux : dy * uy;
      if (k <= 0 || ux * k !== dx || uy * k !== dy) continue;
      if (b !== INF && k > b + t - 1) continue;
      let clear = true;
      for (let j = 1; j < k; j++) if (B[(y + uy * f * j) * 9 + x + ux * j].length) { clear = false; break; }
      if (clear) return true;
    }
    const jumps = JUMPS[p];
    if (jumps) {
      for (const [jx, jy, lo, cross] of jumps) {
        if (t >= lo && jx === dx && jy === dy && cross.every(([cx, cy]) => B[(y + cy * f) * 9 + x + cx].length <= t)) return true;
      }
    }
    return false;
  }

  /** can the opponent of `side` capture side's Marshal now? */
  attacked(side: number): boolean {
    const ms = this.marshalSq(side);
    if (ms === null) return true;
    const o = 1 - side, B = this.board;
    for (let sq = 0; sq < 81; sq++) {
      const t = B[sq];
      if (t.length && owner(t[t.length - 1]) === o && this.hits(sq, ms, o)) return true;
    }
    return false;
  }

  /** legal moves for the side to move */
  moves(): Move[] {
    const side = this.turn;
    if (this.winner !== null) return [];
    if (this.draft) {
      if (this.done[side]) return [];
      const out = this.drops(side);
      if (this.placed[side] > 0) out.push({ k: "done" });
      return out;
    }
    const out: Move[] = [];
    const oppM = this.marshalSq(1 - side);
    for (const m of [...this.pseudo(side), ...this.drops(side)]) {
      if (m.k === "m" && m.mode === 1 && m.to === oppM) { out.push(m); continue; } // taking the Marshal ends the game
      this.push(m, false);
      const safe = !this.attacked(side);
      this.pop();
      if (safe) out.push(m);
    }
    return out;
  }

  // ---------- making moves
  push(m: Move, check = true): this {
    const B = this.board, side = this.turn;
    const squares: [number, number[]][] = m.k === "m" ? [[m.from, B[m.from].slice()], [m.to, B[m.to].slice()]] : m.k === "d" ? [[m.to, B[m.to].slice()]] : [];
    const undo: Undo = {
      m, squares, hand: [this.hand[0].slice(), this.hand[1].slice()], turn: this.turn, ply: this.ply, draft: this.draft,
      done: [this.done[0], this.done[1]], placed: [this.placed[0], this.placed[1]], winner: this.winner, recorded: check,
    };
    this.stack.push(undo);
    if (m.k === "done") {
      this.done[side] = true;
    } else if (m.k === "d") {
      this.hand[side][m.type] -= 1;
      if (m.betray) this.betray(side, B[m.to]);
      B[m.to].push(side === 0 ? m.type : -m.type);
      if (this.draft) this.placed[side] += 1;
    } else {
      const p = B[m.from].pop()!;
      if (m.mode === 1) {
        if (B[m.to].some((q) => Math.abs(q) === MARSHAL && owner(q) !== side)) this.winner = side;
        B[m.to] = B[m.to].filter((q) => owner(q) === side);
      } else if (m.mode === 3) {
        this.betray(side, B[m.to]);
      }
      B[m.to].push(p);
    }
    if (this.draft) this.draftTurn(side);
    else { this.turn = 1 - side; this.ply += 1; }
    if (check) this.record();
    return this;
  }

  private betray(side: number, tower: number[]) {
    for (let i = 0; i < tower.length; i++) {
      const q = tower[i];
      if (owner(q) !== side) {
        this.hand[side][Math.abs(q)] -= 1;
        tower[i] = side === 0 ? Math.abs(q) : -Math.abs(q);
      }
    }
  }

  private draftTurn(side: number) {
    const first = 0; // White places first
    const second = 1 - first;
    if (this.done[second] || (side === second && sumHand(this.hand[second]) === 0)) { this.endDraft(); return; }
    if (this.done[first] && this.done[second]) { this.endDraft(); return; }
    let nxt = 1 - side;
    if (this.done[nxt] || sumHand(this.hand[nxt]) === 0) {
      nxt = side;
      if (this.done[side] || sumHand(this.hand[side]) === 0) { this.endDraft(); return; }
    }
    this.turn = nxt;
  }

  private endDraft() {
    this.draft = false; this.turn = 0; this.ply = 0;
  }

  pop(): Move {
    const rec = this.stack.pop()!;
    if (rec.recorded) {
      const k = this.key(), c = (this.hist.get(k) ?? 0) - 1;
      if (c <= 0) this.hist.delete(k); else this.hist.set(k, c);
    }
    for (const [sq, t] of rec.squares) this.board[sq] = t;
    this.hand = rec.hand; this.turn = rec.turn; this.ply = rec.ply; this.draft = rec.draft;
    this.done = rec.done; this.placed = rec.placed; this.winner = rec.winner;
    return rec.m;
  }

  // ---------- results
  /** null while the game goes on; else the value for the side to move (+1 win, 0 draw, -1 loss) */
  result(): number | null {
    if (this.winner !== null) return this.winner === -1 ? 0 : this.winner === this.turn ? 1 : -1;
    if (this.draft) return null;
    if ((this.hist.get(this.key()) ?? 0) >= 4 || this.ply >= MAXPLY) return 0;
    if (this.bare()) return 0;
    if (!this.moves().length) return -1; // no safe move: lost (no stalemate draw in Gungi)
    return null;
  }

  /** why the game ended, for the interface */
  endReason(): "marshal" | "nomoves" | "repetition" | "maxply" | "bare" | null {
    if (this.winner !== null) return "marshal";
    if (this.draft) return null;
    if ((this.hist.get(this.key()) ?? 0) >= 4) return "repetition";
    if (this.ply >= MAXPLY) return "maxply";
    if (this.bare()) return "bare";
    if (!this.moves().length) return "nomoves";
    return null;
  }

  bare(): boolean {
    if (sumHand(this.hand[0]) || sumHand(this.hand[1])) return false;
    const pcs: [number, number[]][] = [];
    this.board.forEach((t, sq) => { if (t.length) pcs.push([sq, t]); });
    if (pcs.length !== 2 || pcs.some(([, t]) => t.length !== 1 || Math.abs(t[0]) !== MARSHAL)) return false;
    const a = pcs[0][0], b = pcs[1][0];
    return Math.max(Math.abs((a % 9) - (b % 9)), Math.abs(((a / 9) | 0) - ((b / 9) | 0))) > 1;
  }

  // ---------- interface used by the search (same as the Python engine)
  static readonly NMOVES = 81 * 81 * 4 + 81 * 28 + 1;
  static readonly DONE = 81 * 81 * 4 + 81 * 28;

  index(m: Move): number {
    const r = this.turn === 1 ? (q: number) => 80 - q : (q: number) => q;
    if (m.k === "m") return (r(m.from) * 81 + r(m.to)) * 4 + m.mode;
    if (m.k === "d") return 81 * 81 * 4 + r(m.to) * 28 + (m.type - 1) * 2 + m.betray;
    return Game.DONE;
  }

  /** the rulebook's moves (a move that exposes the own Marshal is allowed and loses when the Marshal is taken); used inside a search tree */
  treeMoves(): Move[] {
    return this.draft ? this.moves() : [...this.pseudo(this.turn), ...this.drops(this.turn)];
  }

  /** [value for the side to move if the game is over, else null; moves] as gungigame.Game.leaf() */
  leaf(): [number | null, Move[]] {
    if (this.winner !== null) return [this.result(), []];
    if (!this.draft && ((this.hist.get(this.key()) ?? 0) >= 4 || this.ply >= MAXPLY || this.bare())) return [0, []];
    const M = this.treeMoves();
    if (this.winsAtOnce(M).length) return [1, []];
    if (!M.length) return [this.draft ? 0 : -1, M];
    return [null, M];
  }

  /** positions in `moves` of the moves that capture the enemy Marshal */
  winsAtOnce(moves: Move[]): number[] {
    if (this.draft || !this.win1) return [];
    const side = this.turn, B = this.board, out: number[] = [];
    moves.forEach((m, i) => {
      if (m.k === "m" && m.mode === 1) {
        const t = B[m.to];
        if (t.length && Math.abs(t[t.length - 1]) === MARSHAL && owner(t[t.length - 1]) !== side) out.push(i);
      }
    });
    return out;
  }

  /** network input: per square and tier: tier * 29 + (0 empty, 1-14 own, 15-28 opponent's), board turned for the side to move; 31 globals */
  encode(): { sq: Int32Array; gl: Int32Array } {
    const side = this.turn;
    const sq = new Int32Array(81 * 3);
    for (let j = 0; j < 81; j++) { sq[j * 3] = 0; sq[j * 3 + 1] = 29; sq[j * 3 + 2] = 58; }
    this.board.forEach((t, i) => {
      const j = side === 1 ? 80 - i : i;
      t.forEach((q, k) => { sq[j * 3 + k] = k * 29 + (owner(q) === side ? Math.abs(q) : 14 + Math.abs(q)); });
    });
    const gl = new Int32Array(31);
    for (let k = 1; k < 15; k++) { gl[k - 1] = this.hand[side][k]; gl[13 + k] = this.hand[1 - side][k]; }
    gl[28] = this.draft ? 1 : 0;
    gl[29] = (this.done[side] ? 1 : 0) + 2 * (this.done[1 - side] ? 1 : 0);
    gl[30] = MODE_LIST.indexOf(this.mode);
    return { sq, gl };
  }

  static readonly VALUE: Record<number, number> = { 1: 0, 2: 9, 3: 8, 4: 4, 5: 4, 6: 3, 7: 4, 8: 4, 9: 3, 10: 1, 11: 5, 12: 5, 13: 4, 14: 4 };

  /** load a full state (used by the verification and the rules explainer) */
  static fromState(s: { mode: ModeName; board: number[][]; hand: number[][]; turn: number; ply?: number; draft?: boolean; done?: boolean[]; placed?: number[] }): Game {
    const g = new Game(s.mode, false);
    g.board = s.board.map((t) => t.slice());
    g.hand = [s.hand[0].slice(), s.hand[1].slice()];
    g.turn = s.turn; g.ply = s.ply ?? 0; g.draft = s.draft ?? false;
    g.done = [!!s.done?.[0], !!s.done?.[1]]; g.placed = [s.placed?.[0] ?? 0, s.placed?.[1] ?? 0];
    g.record();
    return g;
  }
}
