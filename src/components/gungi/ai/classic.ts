/**
 * "Classic bot": our own hand-written Gungi player (not a known engine).
 * Negamax alpha-beta with iterative deepening, killer moves, a capture-only quiescence search and an evaluation
 * made of material (pieces on top of towers count a little more), pieces in hand, advancement and mobility.
 * The draft (advanced rules) uses a fixed formation. Every move it plays is one of the rules engine's legal moves;
 * the search itself may skip some moves (drops near the leaves) to go deeper, which only affects its strength.
 */
import { ARCHER, CANNON, FORT, GENERAL, Game, INF, JUMPS, LANCER, LIEUT, MAJOR, MARSHAL, MUSKET, NINJA, RAYS, RIDER, SAMURAI, SOLDIER, TACT, type Move } from "../engine/game";

export type Level = "easy" | "medium" | "hard";
export const LEVELS: Record<Level, { depth: number; ms: number; noise: number; label: string; blurb: string }> = {
  easy: { depth: 1, ms: 400, noise: 2.0, label: "Easy", blurb: "Looks one move ahead and makes mistakes on purpose." },
  medium: { depth: 2, ms: 1500, noise: 0.3, label: "Medium", blurb: "Looks two moves ahead." },
  hard: { depth: 6, ms: 3000, noise: 0, label: "Hard", blurb: "Thinks for up to 3 seconds, as deep as it can." },
};

const V = Game.VALUE;
const WIN = 100000;
const HAND = 0.92; // a piece in hand is worth a little less than on the board
const MOB = 0.006; // per reachable square

/**
 * One pass over the board for `side`: number of reachable destination squares (mobility) and the capture moves
 * (same movement rules as Game.pseudo, restricted to captures).
 */
function scan(g: Game, side: number, wantCaps: boolean): { mob: number; caps: Move[] } {
  const B = g.board, f = side === 0 ? 1 : -1;
  let mob = 0;
  const caps: Move[] = [];
  for (let sq = 0; sq < 81; sq++) {
    const tw = B[sq];
    const n = tw.length;
    if (!n) continue;
    const top = tw[n - 1];
    if ((top > 0 ? 0 : 1) !== side) continue;
    const p = Math.abs(top), x = sq % 9, y = (sq / 9) | 0;
    const visit = (to: number) => {
      const dt = B[to], h = dt.length;
      if (!h) { mob++; return; }
      const q = dt[h - 1];
      if ((q > 0 ? 0 : 1) === side) { mob += 0.5; return; }
      if (h > n) return;
      mob++;
      if (wantCaps) caps.push({ k: "m", from: sq, to, mode: 1 });
    };
    for (const [[dx, dy], b] of RAYS[p]) {
      const rng = b === INF ? INF : b + n - 1;
      for (let k = 1; k <= rng; k++) {
        const nx = x + dx * k, ny = y + dy * f * k;
        if (nx < 0 || nx > 8 || ny < 0 || ny > 8) break;
        const to = ny * 9 + nx;
        visit(to);
        if (B[to].length) break;
      }
    }
    const jumps = JUMPS[p];
    if (jumps) {
      for (const [dx, dy, lo, cross] of jumps) {
        if (n < lo) continue;
        const nx = x + dx, ny = y + dy * f;
        if (nx < 0 || nx > 8 || ny < 0 || ny > 8) continue;
        let ok = true;
        for (const [cx, cy] of cross) if (B[(y + cy * f) * 9 + x + cx].length > n) { ok = false; break; }
        if (ok) visit(ny * 9 + nx);
      }
    }
  }
  return { mob, caps };
}

/** material + hand + advancement, from the point of view of `side` (no mobility) */
export function material(g: Game, side: number): number {
  let v = 0;
  const B = g.board;
  for (let sq = 0; sq < 81; sq++) {
    const t = B[sq];
    const n = t.length;
    if (!n) continue;
    for (let i = 0; i < n; i++) {
      const q = t[i], val = V[Math.abs(q)] * (i === n - 1 ? 1 + 0.06 * i : 1);
      v += q > 0 === (side === 0) ? val : -val;
    }
    const q = t[n - 1], y = (sq / 9) | 0, adv = q > 0 ? y : 8 - y;
    const s = q > 0 === (side === 0) ? 1 : -1;
    if (Math.abs(q) !== MARSHAL) v += s * 0.03 * adv;
    else v -= s * 0.06 * adv; // the Marshal is safer at home
  }
  for (let k = 1; k < 15; k++) v += HAND * V[k] * (g.hand[side][k] - g.hand[1 - side][k]);
  return v;
}

export function evaluate(g: Game, side: number): number {
  return material(g, side) + MOB * (scan(g, side, false).mob - scan(g, 1 - side, false).mob);
}

function victim(g: Game, m: Move): number {
  if (m.k !== "m" || m.mode !== 1) return 0;
  let s = 0;
  const side = g.turn;
  for (const q of g.board[m.to]) if ((q > 0 ? 0 : 1) !== side) s += Math.abs(q) === MARSHAL ? 1000 : V[Math.abs(q)];
  return s;
}

interface Ctx { deadline: number; nodes: number; stop: boolean; killers: string[][]; mobility: boolean }

const mkey = (m: Move) => (m.k === "m" ? `m${m.from},${m.to},${m.mode}` : m.k === "d" ? `d${m.type},${m.to},${m.betray}` : "x");

function ordered(g: Game, M: Move[], ctx: Ctx, ply: number): Move[] {
  const kill = ctx.killers[ply] ?? [];
  const score = (m: Move) => {
    if (m.k === "m" && m.mode === 1) { const t = g.board[m.from]; return 10000 + victim(g, m) * 10 - V[Math.abs(t[t.length - 1])]; }
    if (kill.includes(mkey(m))) return 5000;
    if (m.k === "m") return m.mode === 3 ? 3000 : m.mode === 2 ? 1000 : 500;
    if (m.k === "d") return m.betray ? 2500 : 0;
    return 0;
  };
  return M.map((m) => [score(m), m] as [number, Move]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

function quiesce(g: Game, alpha: number, beta: number, qd: number, ctx: Ctx): number {
  ctx.nodes++;
  const side = g.turn;
  const mine = scan(g, side, true);
  let stand = material(g, side);
  if (ctx.mobility) stand += MOB * (mine.mob - scan(g, 1 - side, false).mob);
  if (stand >= beta || qd <= 0) return stand;
  // fail-soft: return the best value found, never the bound itself (a returned bound makes ties at the root)
  let best = stand;
  if (stand > alpha) alpha = stand;
  for (const m of ordered(g, mine.caps, ctx, 60)) {
    if (victim(g, m) >= 1000) return WIN;
    g.push(m, false);
    const v = -quiesce(g, -beta, -alpha, qd - 1, ctx);
    g.pop();
    if (v > best) best = v;
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return best;
}

function negamax(g: Game, depth: number, alpha: number, beta: number, ply: number, ctx: Ctx): number {
  if (g.winner !== null) return g.winner === g.turn ? WIN - ply : -(WIN - ply);
  if (g.ply >= 400) return 0;
  if ((++ctx.nodes & 127) === 0 && Date.now() > ctx.deadline) ctx.stop = true;
  if (ctx.stop) return 0;
  if (depth <= 0) return quiesce(g, alpha, beta, 4, ctx);
  // near the leaves, drops are left out of the search (they rarely change a short tactical line)
  const M = depth >= 2 ? g.treeMoves() : g.pseudo(g.turn);
  if (g.winsAtOnce(M).length) return WIN - ply - 1;
  if (!M.length) return depth >= 2 ? -(WIN - ply) : quiesce(g, alpha, beta, 4, ctx);
  let best = -Infinity;
  for (const m of ordered(g, M, ctx, ply)) {
    g.push(m, false);
    const v = -negamax(g, depth - 1, -beta, -alpha, ply + 1, ctx);
    g.pop();
    if (ctx.stop) return best === -Infinity ? 0 : best;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) {
      if (!(m.k === "m" && m.mode === 1)) {
        const k = (ctx.killers[ply] ??= []);
        const s = mkey(m);
        if (!k.includes(s)) { k.unshift(s); k.length = Math.min(k.length, 2); }
      }
      break;
    }
  }
  return best;
}

export interface ClassicResult { move: Move; depth: number; nodes: number; score: number }

export function classicMove(g0: Game, level: Level, rand: () => number = Math.random): ClassicResult {
  const g = g0.copy();
  if (g.draft) return { move: draftMove(g, rand), depth: 0, nodes: 0, score: 0 };
  const L = LEVELS[level];
  const root = g.moves();
  if (!root.length) throw new Error("no legal move");
  const win = g.winsAtOnce(root);
  if (win.length) return { move: root[win[0]], depth: 1, nodes: 1, score: WIN };
  if (root.length === 1) return { move: root[0], depth: 0, nodes: 0, score: 0 };
  const ctx: Ctx = { deadline: Date.now() + L.ms, nodes: 0, stop: false, killers: [], mobility: level !== "easy" };
  let scores = new Map<Move, number>();
  let order = ordered(g, root, ctx, 0);
  let done = 0;
  for (let d = 1; d <= L.depth; d++) {
    const cur = new Map<Move, number>();
    let alpha = -Infinity;
    for (const m of order) {
      g.push(m, true);
      let v: number;
      if ((g.hist.get(g.key()) ?? 0) >= 4) v = 0; // would be a draw by repetition
      else v = -negamax(g, d - 1, -Infinity, -(alpha - L.noise), 1, ctx);
      g.pop();
      if (ctx.stop) break;
      cur.set(m, v);
      if (v > alpha) alpha = v;
    }
    if (ctx.stop) {
      // unfinished iteration: the previous best was searched first; a later move that beat it at this depth is a real improvement
      const first = cur.get(order[0]);
      if (first !== undefined) {
        let bm: Move | null = null, bv = first;
        for (const [m, v] of cur) if (v > bv) { bv = v; bm = m; }
        if (bm) { scores = new Map(scores); scores.set(bm, Math.max(...scores.values()) + 1e-6); }
      }
      break;
    }
    scores = cur; done = d;
    order = order.slice().sort((a, b) => (cur.get(b) ?? -Infinity) - (cur.get(a) ?? -Infinity));
    if (Math.abs(alpha) > WIN / 2) break;
  }
  // pick the best score; easier levels add noise among moves that are not forced wins or losses
  // `order` is sorted by score with a stable sort, so among equal scores the move searched first (the exact one) comes first
  let best = order[0], bestV = -Infinity;
  for (const m of order) {
    const s = scores.get(m);
    if (s === undefined) continue;
    const v = s + (Math.abs(s) > WIN / 2 ? 0 : (rand() - 0.5) * 2 * L.noise);
    if (v > bestV) { bestV = v; best = m; }
  }
  return { move: best, depth: done, nodes: ctx.nodes, score: scores.get(best) ?? 0 };
}

// ---------- draft (advanced rules): a formation, written from White's side as (type, x, y); Black mirrors it
const FORMATION: [number, number, number][] = [
  [MARSHAL, 4, 0],
  [GENERAL, 3, 0], [LIEUT, 5, 0],
  [SOLDIER, 0, 2], [SOLDIER, 4, 2], [SOLDIER, 8, 2],
  [FORT, 2, 2], [FORT, 6, 2], [SAMURAI, 3, 2], [SAMURAI, 5, 2],
  [LANCER, 4, 1], [NINJA, 1, 1], [RIDER, 7, 1], [ARCHER, 2, 1], [ARCHER, 6, 1],
  [MAJOR, 3, 1], [MAJOR, 5, 1],
  [CANNON, 1, 0], [MUSKET, 7, 0], [TACT, 6, 0],
];

/** next placement of the formation, then "done" (the other pieces stay in hand for drops during the game) */
export function draftMove(g: Game, rand: () => number = Math.random): Move {
  const M = g.moves();
  const side = g.turn;
  const legal = new Map(M.map((m) => [m.k === "d" ? `${m.type}@${m.to}` : "done", m]));
  for (const [type, x, y0] of FORMATION) {
    const sq = side === 0 ? y0 * 9 + x : 80 - (y0 * 9 + x);
    if (g.board[sq].length) continue;
    const m = legal.get(`${type}@${sq}`);
    if (m) return m;
  }
  const done = legal.get("done");
  if (done) return done;
  return M[Math.floor(rand() * M.length)];
}
