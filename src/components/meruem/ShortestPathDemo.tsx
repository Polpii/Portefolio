"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { drawAnt } from "./antDraw";

/**
 * Replays Meruem-220M's own written answers to shortest-path questions, before and after the self-repair, on the
 * graph they are about. The traces, answers and paths come from /Meruem/sp_demo.json (real model outputs); this
 * component only draws them. "Ignored detours" are computed from the model's own trace and the graph.
 */

type Edge = [string, string, number];
type ModelOut = { trace: string; answer: number | null; path?: string[] | null };
type Graph = {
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
type Rate = { before: number; after: number; twin?: number; n?: number };
type DemoData = {
  mock?: boolean;
  graphs: Graph[];
  rates?: { affected?: Rate; other?: Rate; seeds?: number };
  featured_note?: string;
};

type Update = { v: string; val: number };
type Ignored = { u: string; v: string; cand: number; kept: number };
type Step =
  | { kind: "start"; line: string; node: string; val: number }
  | { kind: "visit"; line: string; u: string; d: number; updates: Update[]; ignored: Ignored[] }
  | { kind: "reach"; line: string; node: string; val: number }
  | { kind: "answer"; line: string; val: number }
  | { kind: "other"; line: string };
type Snapshot = { labels: Record<string, number[]>; done: Set<string>; explored: Set<string> };

const STEP_MS = 1400;
const W = 520;
const H = 370;

const edgeKey = (a: string, b: string) => (a < b ? `${a}-${b}` : `${b}-${a}`);

function parseTrace(trace: string, graph: Graph): { steps: Step[]; snaps: Snapshot[] } {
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
function segDist(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function crosses(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }) {
  const o = (p: typeof a, q: typeof a, r: typeof a) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/**
 * Columns by number of hops from the start, the goal alone on the right; heights are chosen by a small
 * deterministic search so that no node sits on an edge and edges cross as little as possible.
 */
function layout(graph: Graph): Record<string, { x: number; y: number }> {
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

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, bg: string, fg: string, font = 15) {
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

function GraphPanel({
  graph,
  out,
  title,
  subtitle,
  startAt,
  tone,
}: {
  graph: Graph;
  out: ModelOut;
  title: string;
  subtitle: string;
  startAt: number;
  tone: "before" | "after";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { steps, snaps } = useMemo(() => parseTrace(out.trace, graph), [out.trace, graph]);
  const pos = useMemo(() => layout(graph), [graph]);
  const [step, setStep] = useState(0);
  const right = out.answer === graph.true_cost;
  const finished = step >= steps.length;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let lastStep = -1;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (now: number) => {
      const elapsed = reduce ? 1e9 : startAt ? now - startAt : 0;
      const i = Math.min(steps.length, Math.max(0, Math.floor(elapsed / STEP_MS)));
      const f = reduce ? 1 : Math.min(1, (elapsed - i * STEP_MS) / (STEP_MS * 0.7));
      if (i !== lastStep) {
        lastStep = i;
        setStep(i);
      }
      const k = canvas.width / W;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = "#fdf9f1";
      ctx.fillRect(0, 0, W, H);

      const cur = i < steps.length ? steps[i] : null;
      // state shown: everything before the current step, plus the current step once its ants have arrived
      const prev = i > 0 ? snaps[i - 1] : { labels: {}, done: new Set<string>(), explored: new Set<string>() };
      const shown = cur && f >= 1 ? snaps[i] : i >= steps.length ? snaps[snaps.length - 1] : prev;

      const pathEdges = new Set<string>();
      const path = finished || i >= steps.length ? out.path ?? [] : [];
      for (let j = 1; j < path.length; j++) pathEdges.add(edgeKey(path[j - 1], path[j]));

      // edges
      for (const [a, b, w] of graph.edges) {
        const pa = pos[a];
        const pb = pos[b];
        const key = edgeKey(a, b);
        if (pathEdges.has(key)) {
          ctx.strokeStyle = "rgba(242,184,75,0.35)";
          ctx.lineWidth = 22;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
        }
        ctx.strokeStyle = pathEdges.has(key) ? "#e39a32" : shown.explored.has(key) ? "#d7b47a" : "#e2d6c2";
        ctx.lineWidth = pathEdges.has(key) ? 5 : 3;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        pill(ctx, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, String(w), "#ffffff", "#8a7563", 13);
      }

      // a detour the model skipped: dashed red edge with the sum it did not write down
      if (cur?.kind === "visit" && cur.ignored.length) {
        const pulse = 0.55 + 0.45 * Math.sin(now / 180);
        for (const ig of cur.ignored) {
          const pa = pos[ig.u];
          const pb = pos[ig.v];
          ctx.setLineDash([10, 8]);
          ctx.strokeStyle = `rgba(214,72,72,${pulse})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
          ctx.setLineDash([]);
          const mx = (pa.x + pb.x) / 2;
          const my = (pa.y + pb.y) / 2;
          pill(ctx, mx, my + 26, `${ig.cand} < ${ig.kept}, not taken`, "#d64848", "#ffffff", 13);
        }
      }

      // ants walking along the edges of the current step
      const size = 9;
      if (cur?.kind === "visit" && f < 1) {
        for (const up of cur.updates) {
          const a = pos[cur.u];
          const b = pos[up.v];
          if (!a || !b) continue;
          const e = f * f * (3 - 2 * f);
          drawAnt(ctx, a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, Math.atan2(b.y - a.y, b.x - a.x), size, now / 60);
        }
      }
      // at the end, a small line of ants marches along the model's chosen path
      if (path.length > 1 && !reduce) {
        const segs = path.slice(1).map((v, j) => ({ a: pos[path[j]], b: pos[v] }));
        const lens = segs.map((s) => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y));
        const total = lens.reduce((x, y) => x + y, 0);
        for (let n = 0; n < 5; n++) {
          let s = ((now / 12 + (n * total) / 5) % total + total) % total;
          let j = 0;
          while (j < segs.length - 1 && s > lens[j]) s -= lens[j++];
          const { a, b } = segs[j];
          const t = s / lens[j];
          drawAnt(ctx, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, Math.atan2(b.y - a.y, b.x - a.x), size, now / 60, true);
        }
      }

      // nodes
      for (const x of graph.labels) {
        const p = pos[x];
        if (!p) continue;
        const isDone = shown.done.has(x);
        const isCur = cur?.kind === "visit" && cur.u === x;
        ctx.fillStyle = isCur ? "#f6cf7f" : isDone ? "#f3e2bf" : "#ffffff";
        ctx.strokeStyle = x === graph.dst ? "#5a463c" : isCur ? "#e39a32" : "#d9c9ae";
        ctx.lineWidth = x === graph.dst || isCur ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#3a2a22";
        ctx.font = "700 19px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(x, p.x, p.y + 1);
        if (x === graph.src || x === graph.dst) {
          ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
          ctx.fillStyle = "#8a7563";
          ctx.fillText(x === graph.src ? "start" : "goal", p.x, p.y + 39);
        }
        // the distance written next to the node, with older values struck through
        const vals = shown.labels[x];
        if (vals?.length) {
          const last = vals[vals.length - 1];
          const ox = p.x + 30;
          const oy = p.y - 30;
          if (vals.length > 1) {
            const old = String(vals[vals.length - 2]);
            ctx.font = "600 13px ui-sans-serif, system-ui, sans-serif";
            ctx.fillStyle = "#a8988a";
            ctx.textAlign = "left";
            ctx.fillText(old, ox - 6, oy - 20);
            const wOld = ctx.measureText(old).width;
            ctx.strokeStyle = "#a8988a";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(ox - 8, oy - 20);
            ctx.lineTo(ox - 4 + wOld, oy - 20);
            ctx.stroke();
          }
          pill(ctx, ox + 8, oy, String(last), "#3a2a22", "#ffffff", 14);
        }
      }

      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph, out, startAt, steps, snaps, pos]);

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-[#eadfca] bg-white">
      <div className="flex items-baseline justify-between gap-3 border-b border-[#eadfca] px-4 py-3">
        <div>
          <p className="font-semibold text-gray-950">{title}</p>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums transition-opacity duration-500 ${
            finished ? "opacity-100" : "opacity-0"
          } ${right ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
        >
          {right ? `Answer ${out.answer} ✓` : `Answer ${out.answer ?? "none"} ✗`}
        </span>
      </div>
      <canvas ref={canvasRef} className="block aspect-[16/11] w-full" aria-hidden="true" />
      <ol className="space-y-0.5 border-t border-[#eadfca] bg-[#fcfaf6] px-4 py-3 font-mono text-[12.5px] leading-6">
        {steps.map((s, j) => (
          <li
            key={j}
            className={`flex flex-wrap items-center gap-x-2 rounded px-1.5 transition-colors ${
              j === step ? (tone === "before" ? "bg-amber-100/70" : "bg-emerald-100/60") : ""
            } ${j > step ? "opacity-30" : ""}`}
          >
            <span className="text-gray-800">{s.line}</span>
            {s.kind === "visit" && s.ignored.length && j <= step ? (
              <span className="rounded bg-red-50 px-1.5 font-sans text-[11px] font-semibold text-red-700">
                skips {s.ignored.map((g) => `${g.v} = ${g.cand}`).join(", ")}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export default function ShortestPathDemo() {
  const [data, setData] = useState<DemoData | null>(null);
  const [gi, setGi] = useState(0);
  const [startAt, setStartAt] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    fetch("/Meruem/sp_demo.json")
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => setData(null));
  }, []);

  // start playing when the demo scrolls into view, not before
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !data) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !started.current) {
        started.current = true;
        setStartAt(performance.now());
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [data]);

  if (!data?.graphs?.length) return null;
  const graph = data.graphs[gi];
  const affected = data.rates?.affected;
  const replay = (i = gi) => {
    setGi(i);
    started.current = true;
    setStartAt(performance.now());
  };

  return (
    <div ref={rootRef} className="relative space-y-5">
      {data.mock ? (
        <div className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white">
          MOCK DATA: reference programs, not model outputs. Do not deploy.
        </div>
      ) : null}

      {affected ? (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <div className="rounded-xl border border-[#eadfca] bg-[#fdf9f1] px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-gray-500">Before repair</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-gray-950">{pct(affected.before)}</p>
            <p className="text-sm text-gray-600">
              right on the {affected.n ?? ""} graphs where the planted mistake changes the answer
            </p>
          </div>
          <span className="hidden text-2xl text-[#e39a32] sm:block" aria-hidden="true">
            →
          </span>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-emerald-700">After repair</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-gray-950">{pct(affected.after)}</p>
            <p className="text-sm text-gray-600">
              same graphs{affected.twin ? ` (the twin without the mistake: ${pct(affected.twin)})` : ""}
              {data.rates?.other ? `; other graphs ${pct(data.rates.other.before)} → ${pct(data.rates.other.after)}` : ""}
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-gray-500">Pick a graph:</span>
        {data.graphs.map((g, i) => (
          <button
            key={g.id}
            type="button"
            onClick={() => replay(i)}
            className={`h-9 min-w-9 rounded-full border px-3 text-sm font-medium transition ${
              i === gi ? "border-gray-950 bg-gray-950 text-white" : "border-gray-300 bg-white text-gray-800 hover:border-gray-950"
            }`}
          >
            {i + 1}
            {g.fixed === false ? <span className="ml-1.5 text-xs font-normal opacity-80">not fixed</span> : null}
          </button>
        ))}
        <button
          type="button"
          onClick={() => replay()}
          className="ml-auto rounded-full border border-gray-300 bg-white px-4 py-1.5 text-sm font-medium text-gray-800 transition hover:border-gray-950"
        >
          ↺ Replay
        </button>
      </div>

      <p className="text-sm leading-6 text-gray-600">
        Question: shortest distance from <strong className="text-gray-950">{graph.src}</strong> to{" "}
        <strong className="text-gray-950">{graph.dst}</strong>? The true answer is{" "}
        <strong className="text-gray-950">{graph.true_cost}</strong>, via {graph.true_path.join(" → ")}.
        {graph.twin ? ` The twin trained without the mistake answers ${graph.twin.answer}.` : ""}
      </p>

      <div className="grid gap-5 lg:grid-cols-2">
        <GraphPanel
          key={`b-${graph.id}`}
          graph={graph}
          out={graph.before}
          title="Before repair"
          subtitle="Meruem-220M with the planted error"
          startAt={startAt}
          tone="before"
        />
        <GraphPanel
          key={`a-${graph.id}`}
          graph={graph}
          out={graph.after}
          title="After repair"
          subtitle="Same model after the repair loop"
          startAt={startAt}
          tone="after"
        />
      </div>

      <p className="text-xs leading-5 text-gray-500">
        {data.featured_note ??
          "Graphs chosen for illustration. Each panel replays the model's own written answer, line by line."}{" "}
        A dashed red edge marks a shorter detour the model could have written down at that step and did not.
      </p>
    </div>
  );
}
