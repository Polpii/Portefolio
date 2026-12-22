/** Shared pieces of the Meruem shortest-path visuals: data types, trace parsing, graph layout, labels. */

export type Edge = [string, string, number];
export type ModelOut = { trace: string; answer: number | null; path?: string[] | null };
export type Graph = {
  id: string;
  labels: string[];
  edges: Edge[];
  src: string;
  dst: string;
  true_cost: number;
  true_path: string[];
  before: ModelOut;
  after: ModelOut;
  twin?: ModelOut;
  fixed?: boolean;
};
export type Rate = { before: number; after: number; twin?: number; n?: number };
export type DemoData = {
  mock?: boolean;
  graphs: Graph[];
  rates?: { affected?: Rate; other?: Rate; seeds?: number };
  featured_note?: string;
};

export type Update = { v: string; val: number };
export type Ignored = { u: string; v: string; cand: number; kept: number };
export type Step =
  | { kind: "start"; line: string; node: string; val: number }
  | { kind: "visit"; line: string; u: string; d: number; updates: Update[]; ignored: Ignored[] }
  | { kind: "reach"; line: string; node: string; val: number }
  | { kind: "answer"; line: string; val: number }
  | { kind: "other"; line: string };
export type Snapshot = { labels: Record<string, number[]>; done: Set<string>; explored: Set<string> };

export const edgeKey = (a: string, b: string) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function parseTrace(trace: string, graph: Graph): { steps: Step[]; snaps: Snapshot[] } {
  const adj: Record<string, { v: string; w: number }[]> = {};
  for (const x of graph.labels) adj[x] = [];
  for (const [a, b, w] of graph.edges) {
    adj[a]?.push({ v: b, w });
    adj[b]?.push({ v: a, w });
  }
  const labels: Record<string, number[]> = {};
  const done = new Set<string>();
  const explored = new Set<string>();
  const steps: Step[] = [];
  const snaps: Snapshot[] = [];
  const snap = () => snaps.push({ labels: structuredClone(labels), done: new Set(done), explored: new Set(explored) });

  for (const raw of trace.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^Start:\s*([A-Z])\s*=\s*(\d+)/))) {
      labels[m[1]] = [Number(m[2])];
      steps.push({ kind: "start", line, node: m[1], val: Number(m[2]) });
    } else if ((m = line.match(/^Visit\s+([A-Z])\s*\((\d+)\):\s*(.*)$/))) {
      const u = m[1];
      const d = Number(m[2]);
      const updates: Update[] = [];
      for (const part of m[3].split(",")) {
        const um = part.trim().match(/^([A-Z])\s*=\s*(\d+)$/);
        if (um) updates.push({ v: um[1], val: Number(um[2]) });
      }
      // detours the model could have taken from u but did not write down
      const ignored: Ignored[] = [];
      for (const { v, w } of adj[u] ?? []) {
        if (done.has(v) || updates.some((x) => x.v === v)) continue;
        const cur = labels[v]?.at(-1);
        if (cur !== undefined && d + w < cur) ignored.push({ u, v, cand: d + w, kept: cur });
      }
      done.add(u);
      for (const { v, val } of updates) {
        (labels[v] ??= []).push(val);
        explored.add(edgeKey(u, v));
      }
      steps.push({ kind: "visit", line, u, d, updates, ignored });
    } else if ((m = line.match(/^Reach\s+([A-Z])\s+with distance\s+(\d+)/))) {
      steps.push({ kind: "reach", line, node: m[1], val: Number(m[2]) });
    } else if ((m = line.match(/^Answer:\s*(\d+)/))) {
      steps.push({ kind: "answer", line, val: Number(m[1]) });
    } else {
      steps.push({ kind: "other", line });
    }
    snap();
  }
  return { steps, snaps };
}

/** Distance from point p to segment ab. */
export function segDist(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

export function crosses(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }) {
  const o = (p: typeof a, q: typeof a, r: typeof a) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/**
 * Columns by number of hops from the start, the goal alone on the right; heights are chosen by a small
 * deterministic search so that no node sits on an edge and edges cross as little as possible.
 */
export function layout(graph: Graph, W: number, H: number): Record<string, { x: number; y: number }> {
  const adj: Record<string, string[]> = {};
  for (const x of graph.labels) adj[x] = [];
  for (const [a, b] of graph.edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const depth: Record<string, number> = { [graph.src]: 0 };
  const queue = [graph.src];
  while (queue.length) {
    const u = queue.shift()!;
    for (const v of adj[u]) if (depth[v] === undefined) (depth[v] = depth[u] + 1), queue.push(v);
  }
  let maxD = 0;
  for (const x of graph.labels) if (x !== graph.dst) maxD = Math.max(maxD, depth[x] ?? 0);
  depth[graph.dst] = maxD + 1;
  const ncol = maxD + 2;
  const colX = (c: number) => 70 + (c / Math.max(1, ncol - 1)) * (W - 150);
  const top = 85;
  const bottom = H - 75;

  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let best: Record<string, { x: number; y: number }> = {};
  let bestScore = Infinity;
  for (let trial = 0; trial < 400; trial++) {
    const pos: Record<string, { x: number; y: number }> = {};
    for (const x of graph.labels) {
      const fixed = x === graph.src || x === graph.dst;
      pos[x] = { x: colX(depth[x] ?? 0), y: fixed ? (top + bottom) / 2 : top + rand() * (bottom - top) };
    }
    let score = 0;
    const nodes = graph.labels;
    for (const [a, b] of graph.edges)
      for (const n of nodes)
        if (n !== a && n !== b) {
          const dd = segDist(pos[n], pos[a], pos[b]);
          if (dd < 60) score += (60 - dd) * 20;
        }
    for (let i = 0; i < graph.edges.length; i++)
      for (let j = i + 1; j < graph.edges.length; j++) {
        const [a, b] = graph.edges[i];
        const [c, d] = graph.edges[j];
        if (new Set([a, b, c, d]).size === 4 && crosses(pos[a], pos[b], pos[c], pos[d])) score += 400;
      }
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const dd = Math.hypot(pos[nodes[i]].x - pos[nodes[j]].x, pos[nodes[i]].y - pos[nodes[j]].y);
        if (dd < 110) score += (110 - dd) * 10;
      }
    if (score < bestScore) {
      bestScore = score;
      best = pos;
    }
  }
  return best;
}

export function pill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, bg: string, fg: string, font = 15) {
  ctx.font = `600 ${font}px ui-sans-serif, system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 14;
  const h = font + 9;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 0.5);
}
