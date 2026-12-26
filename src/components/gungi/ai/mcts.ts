/**
 * Meruem's search in the browser: a single-game port of search_gumbel() in our Python search code
 * (Gumbel AlphaZero root, Danihelka et al. 2022: m root candidates by Gumbel-top-k, sequential halving
 * over the simulation budget; PUCT below the root; the value is win minus loss probability for the side to move).
 * The network is any function from a position to (policy logits over every move index, value).
 */
import { Game, type Move } from "../engine/game";

export type Evaluator = (g: Game) => Promise<{ logits: Float32Array; value: number }>;

class Node {
  moves: Move[] | null = null;
  P!: Float32Array;
  N!: Float32Array;
  W!: Float32Array;
  kids!: (Node | null)[];
  term: number | null = null;
  pend: Move[] | null = null;
}

function expand(node: Node, g: Game, logits: Float32Array, moves: Move[]) {
  node.moves = moves; node.pend = null;
  const n = moves.length;
  const x = new Float32Array(n);
  let mx = -Infinity;
  for (let i = 0; i < n; i++) { x[i] = logits[g.index(moves[i])]; if (x[i] > mx) mx = x[i]; }
  let s = 0;
  for (let i = 0; i < n; i++) { x[i] = Math.exp(x[i] - mx); s += x[i]; }
  for (let i = 0; i < n; i++) x[i] /= s;
  node.P = x; node.N = new Float32Array(n); node.W = new Float32Array(n); node.kids = new Array(n).fill(null);
}

function gumbel(rand: () => number) {
  return -Math.log(-Math.log(Math.max(1e-12, Math.min(1 - 1e-12, rand()))));
}

export interface SearchOptions { sims: number; m?: number; noise?: boolean; c?: number; fpu?: number; cVisit?: number; cScale?: number; rand?: () => number; onSim?: (done: number) => void }
export interface SearchResult { move: Move; value: number; visits: { move: Move; n: number; q: number; p: number }[] }

export async function searchGumbel(g: Game, evaluate: Evaluator, o: SearchOptions): Promise<SearchResult> {
  const { sims, m = 16, noise = true, c = 1.5, fpu = 0.2, cVisit = 50, cScale = 0.1, rand = Math.random } = o;
  g = g.copy();
  const root = new Node();
  const rootMoves = g.moves(); // the moves offered at the root are the legal (safe) moves
  const ev0 = await evaluate(g);
  expand(root, g, ev0.logits, rootMoves);
  const n = rootMoves.length;
  const lg = Array.from(root.P, (p) => Math.log(Math.max(p, 1e-12)));
  const gum = Array.from({ length: n }, () => (noise ? gumbel(rand) : 0));
  let k = Math.min(m, n);
  let cand = Array.from({ length: n }, (_, i) => i).sort((a, b) => gum[b] + lg[b] - (gum[a] + lg[a])).slice(0, k);
  const win = g.winsAtOnce(rootMoves);
  if (win.length) { cand = [win[0]]; k = 1; }
  const phases = k > 1 ? Math.max(1, Math.ceil(Math.log2(k))) : 1;
  let left = sims;
  let queue: number[] = [];
  const sigma = (q: number) => (cVisit + Math.max(0, ...root.N)) * cScale * q;
  const qOf = (node: Node, a: number) => (node.N[a] > 0 ? node.W[a] / node.N[a] : 0);

  const refill = () => {
    let tot = 0; for (const v of root.N) tot += v;
    if (cand.length > 1 && !queue.length && tot > 0) {
      const sc = cand.map((a) => gum[a] + lg[a] + sigma(qOf(root, a)));
      const order = sc.map((_, i) => i).sort((x, y) => sc[y] - sc[x]);
      cand = order.slice(0, Math.max(1, Math.floor(cand.length / 2))).map((i) => cand[i]);
    }
    if (!queue.length) {
      const per = cand.length > 1 ? Math.max(1, Math.floor(left / (phases * cand.length))) : left;
      queue = cand.flatMap((a) => new Array(Math.max(1, per)).fill(a));
    }
  };

  if (n > 0 && !(n === 1)) {
    for (let s = 0; s < sims; s++) {
      refill();
      let a = queue.length ? queue.shift()! : cand[0];
      left = Math.max(0, left - 1);
      let node = root;
      const path: [Node, number][] = [];
      for (;;) {
        g.push(node.moves![a]); path.push([node, a]);
        if (!node.kids[a]) node.kids[a] = new Node();
        node = node.kids[a]!;
        if (node.term !== null) break;
        if (node.moves === null) {
          const [t, M] = g.leaf();
          if (t !== null) { node.term = t; node.moves = []; } else node.pend = M;
          break;
        }
        let tot = 0, wsum = 0;
        for (let i = 0; i < node.N.length; i++) { tot += node.N[i]; wsum += node.W[i]; }
        let bi = 0, bv = -Infinity;
        const sq = Math.sqrt(tot + 1);
        for (let i = 0; i < node.N.length; i++) {
          const q = node.N[i] > 0 ? node.W[i] / node.N[i] : (tot ? wsum / tot : 0) - fpu;
          const u = q + (c * node.P[i] * sq) / (1 + node.N[i]);
          if (u > bv) { bv = u; bi = i; }
        }
        a = bi;
      }
      let v: number;
      if (node.term !== null) v = node.term;
      else {
        const ev = await evaluate(g);
        expand(node, g, ev.logits, node.pend!);
        v = ev.value;
      }
      for (let i = path.length - 1; i >= 0; i--) {
        const [nd, ai] = path[i];
        v = -v;
        nd.N[ai] += 1; nd.W[ai] += v;
        g.pop();
      }
      o.onSim?.(s + 1);
    }
  }
  const best = n === 1 ? 0 : cand.reduce((b, a) => (gum[a] + lg[a] + sigma(qOf(root, a)) > gum[b] + lg[b] + sigma(qOf(root, b)) ? a : b), cand[0]);
  const visits = rootMoves.map((mv, i) => ({ move: mv, n: root.N[i], q: qOf(root, i), p: root.P[i] })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n);
  return { move: rootMoves[best], value: ev0.value, visits };
}
