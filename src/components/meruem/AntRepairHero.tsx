"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { drawAnt, GOLD } from "./antDraw";
import { edgeKey, layout, parseTrace, pill, type DemoData, type Graph, type ModelOut, type Step, type Snapshot } from "./spShared";

/**
 * Hero of the Meruem page. An ant stands for Meruem-220M and walks the graph exactly as the model's own written answer
 * says (one trace line at a time), first before the self-repair, then after it (the crowned ant). Everything shown
 * comes from /Meruem/sp_demo.json, real model outputs; the red road is computed from the trace and the graph only.
 */

// drawing area in world units: wide on desktop, squarer on phones so the graph stays readable
const WIDE = { W: 960, H: 500 };
const COMPACT = { W: 540, H: 470 };

type Pt = { x: number; y: number };
type Beat =
  | { kind: "title"; dur: number }
  | { kind: "start"; dur: number; i: number }
  | { kind: "walk"; dur: number; i: number; route: string[] }
  | { kind: "scout"; dur: number; i: number }
  | { kind: "ignore"; dur: number; i: number }
  | { kind: "march"; dur: number; i: number }
  | { kind: "pause"; dur: number; i: number };
type Run = { graph: Graph; out: ModelOut; repaired: boolean; steps: Step[]; snaps: Snapshot[]; beats: Beat[]; total: number };

function treeRoute(pred: Record<string, string | null>, from: string, to: string): string[] {
  const up = (x: string) => {
    const chain = [x];
    for (let k = 0; k < 12 && pred[chain[chain.length - 1]]; k++) chain.push(pred[chain[chain.length - 1]]!);
    return chain;
  };
  const a = up(from);
  const b = up(to);
  const meet = a.find((x) => b.includes(x));
  if (!meet) return [from, to];
  return [...a.slice(0, a.indexOf(meet) + 1), ...b.slice(0, b.indexOf(meet)).reverse()];
}

function routeLen(route: string[], pos: Record<string, Pt>) {
  let l = 0;
  for (let j = 1; j < route.length; j++) l += Math.hypot(pos[route[j]].x - pos[route[j - 1]].x, pos[route[j]].y - pos[route[j - 1]].y);
  return l;
}

function alongRoute(route: string[], pos: Record<string, Pt>, f: number) {
  const total = routeLen(route, pos);
  if (route.length < 2 || total === 0) return { ...pos[route[0]], a: 0 };
  let s = Math.max(0, Math.min(1, f)) * total;
  for (let j = 1; j < route.length; j++) {
    const a = pos[route[j - 1]];
    const b = pos[route[j]];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (s <= l || j === route.length - 1) {
      const t = l ? Math.min(1, s / l) : 1;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    s -= l;
  }
  return { ...pos[route[route.length - 1]], a: 0 };
}

function buildRun(graph: Graph, out: ModelOut, repaired: boolean, pos: Record<string, Pt>): Run {
  const { steps, snaps } = parseTrace(out.trace, graph);
  const beats: Beat[] = [{ kind: "title", dur: 1700 }];
  const pred: Record<string, string | null> = { [graph.src]: null };
  let at = graph.src;
  steps.forEach((s, i) => {
    if (s.kind === "start") beats.push({ kind: "start", dur: 700, i });
    if (s.kind === "visit") {
      if (s.u !== at && pos[s.u]) {
        const route = treeRoute(pred, at, s.u);
        beats.push({ kind: "walk", dur: Math.max(450, routeLen(route, pos) * 2.6), i, route });
        at = s.u;
      }
      if (s.updates.length) beats.push({ kind: "scout", dur: 950, i });
      else beats.push({ kind: "pause", dur: 500, i });
      if (s.ignored.length) beats.push({ kind: "ignore", dur: 2600, i });
      for (const up of s.updates) pred[up.v] = s.u;
    }
    if (s.kind === "reach") beats.push({ kind: "pause", dur: 500, i });
  });
  beats.push({ kind: "march", dur: 3400, i: steps.length - 1 });
  const total = beats.reduce((x, b) => x + b.dur, 0);
  return { graph, out, repaired, steps, snaps, beats, total };
}

function drawCrown(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.lineTo(x - s, y - s * 1.3);
  ctx.lineTo(x - s * 0.5, y - s * 0.6);
  ctx.lineTo(x, y - s * 1.7);
  ctx.lineTo(x + s * 0.5, y - s * 0.6);
  ctx.lineTo(x + s, y - s * 1.3);
  ctx.lineTo(x + s, y);
  ctx.closePath();
  ctx.fill();
}

export default function AntRepairHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [data, setData] = useState<DemoData | null>(null);
  const [gi, setGi] = useState(0);
  const [view, setView] = useState({ repaired: false, line: "", ignored: "", verdict: "" });
  const jumpRef = useRef<(i: number) => void>(() => {});
  const [dims, setDims] = useState(WIDE);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const apply = () => setDims(mq.matches ? COMPACT : WIDE);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    fetch("/Meruem/sp_demo.json")
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => setData(null));
  }, []);

  const runs = useMemo(() => {
    if (!data?.graphs?.length) return [];
    return data.graphs.map((g) => {
      const pos = layout(g, dims.W, dims.H);
      return { pos, before: buildRun(g, g.before, false, pos), after: buildRun(g, g.after, true, pos) };
    });
  }, [data, dims]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !runs.length) return;
    const { W, H } = dims;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let graphIdx = 0;
    let phase = 0; // 0 = before repair, 1 = after repair
    let t = 0;
    let last = performance.now();
    let visible = true;
    let raf = 0;
    let shownKey = "";

    jumpRef.current = (i: number) => {
      graphIdx = i;
      phase = 0;
      t = 0;
      setGi(i);
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const frame = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      let run = phase === 0 ? runs[graphIdx].before : runs[graphIdx].after;
      if (!reduce) t += dt;
      if (t >= run.total) {
        t = 0;
        if (phase === 0) phase = 1;
        else {
          phase = 0;
          graphIdx = (graphIdx + 1) % runs.length;
          setGi(graphIdx);
        }
        run = phase === 0 ? runs[graphIdx].before : runs[graphIdx].after;
      }
      if (reduce) t = run.total - 1;
      const graph = run.graph;
      const P = runs[graphIdx].pos;

      // which beat are we in
      let acc = 0;
      let bi = 0;
      while (bi < run.beats.length - 1 && acc + run.beats[bi].dur <= t) acc += run.beats[bi++].dur;
      const beat = run.beats[bi];
      const f = Math.min(1, (t - acc) / beat.dur);
      const stepIdx = "i" in beat ? beat.i : -1;
      const empty: Snapshot = { labels: {}, done: new Set(), explored: new Set() };
      // labels: everything up to the current step, but a step's new labels only once its scouts have arrived
      const snap =
        stepIdx < 0
          ? empty
          : beat.kind === "walk" || (beat.kind === "scout" && f < 1)
            ? stepIdx > 0
              ? run.snaps[stepIdx - 1]
              : empty
            : run.snaps[stepIdx];
      const step = stepIdx >= 0 ? run.steps[stepIdx] : null;
      const cur = step?.kind === "visit" ? step : null;

      // caption under the canvas (React state only when it changes)
      const line = beat.kind === "title" ? "" : beat.kind === "march" ? `Answer: ${run.out.answer}` : step?.line ?? "";
      const ign =
        beat.kind === "ignore" && cur
          ? cur.ignored
              .map((g) => `The road ${g.u}-${g.v} gives ${g.v} = ${g.cand}, shorter than ${g.kept}, but it keeps ${g.kept}.`)
              .join(" ")
          : "";
      const right = run.out.answer === graph.true_cost;
      const verdict = beat.kind === "march" ? (right ? "right" : "wrong") : "";
      const key = `${graphIdx}|${phase}|${line}|${ign}|${verdict}`;
      if (key !== shownKey) {
        shownKey = key;
        setView({ repaired: run.repaired, line, ignored: ign, verdict });
      }

      const k = canvas.width / W;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, run.repaired ? "#f6fbf5" : "#fdf9f1");
      bg.addColorStop(1, run.repaired ? "#edf6ea" : "#f6eedf");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const marchPath = beat.kind === "march" ? run.out.path ?? [] : [];
      const pathEdges = new Set<string>();
      for (let j = 1; j < marchPath.length; j++) pathEdges.add(edgeKey(marchPath[j - 1], marchPath[j]));

      for (const [a, b, w] of graph.edges) {
        const pa = P[a];
        const pb = P[b];
        const kk = edgeKey(a, b);
        if (pathEdges.has(kk)) {
          ctx.strokeStyle = run.repaired ? "rgba(110,190,120,0.35)" : "rgba(242,184,75,0.4)";
          ctx.lineWidth = 26;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
        }
        ctx.strokeStyle = pathEdges.has(kk) ? (run.repaired ? "#4f9e5c" : "#e39a32") : snap.explored.has(kk) ? "#d7b47a" : "#e2d6c2";
        ctx.lineWidth = pathEdges.has(kk) ? 6 : 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        pill(ctx, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, String(w), "#ffffff", "#8a7563", 15);
      }

      // the road the model walks past: computed from its own trace and the graph
      if (beat.kind === "ignore" && cur) {
        const pulse = 0.55 + 0.45 * Math.sin(now / 170);
        for (const g of cur.ignored) {
          const pa = P[g.u];
          const pb = P[g.v];
          ctx.setLineDash([12, 9]);
          ctx.strokeStyle = `rgba(214,72,72,${pulse})`;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
          ctx.setLineDash([]);
          // the tag sits beside the road, on its lower side, so the road's weight stays readable
          const len = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1;
          let nx = -(pb.y - pa.y) / len;
          let ny = (pb.x - pa.x) / len;
          if (ny < 0) (nx = -nx), (ny = -ny);
          pill(ctx, (pa.x + pb.x) / 2 + nx * 40, (pa.y + pb.y) / 2 + ny * 40, `${g.cand} < ${g.kept}, ignored`, "#d64848", "#ffffff", 15);
        }
      }

      // nodes and the distances the model has written
      for (const x of graph.labels) {
        const p = P[x];
        const isCur = cur?.u === x && beat.kind !== "march";
        ctx.fillStyle = isCur ? "#f6cf7f" : snap.done.has(x) ? "#f3e2bf" : "#ffffff";
        ctx.strokeStyle = x === graph.dst ? "#5a463c" : isCur ? "#e39a32" : "#d9c9ae";
        ctx.lineWidth = x === graph.dst || isCur ? 4 : 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#3a2a22";
        ctx.font = "700 22px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(x, p.x, p.y + 1);
        if (x === graph.src || x === graph.dst) {
          ctx.font = "600 13px ui-sans-serif, system-ui, sans-serif";
          ctx.fillStyle = "#8a7563";
          ctx.fillText(x === graph.src ? "start" : "goal", p.x, p.y + 46);
        }
        const vals = snap.labels[x];
        if (vals?.length) {
          const ox = p.x + 36;
          const oy = p.y - 34;
          if (vals.length > 1) {
            const old = String(vals[vals.length - 2]);
            ctx.font = "600 15px ui-sans-serif, system-ui, sans-serif";
            ctx.fillStyle = "#a8988a";
            ctx.textAlign = "left";
            ctx.fillText(old, ox - 6, oy - 24);
            const wo = ctx.measureText(old).width;
            ctx.strokeStyle = "#a8988a";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(ox - 8, oy - 24);
            ctx.lineTo(ox - 4 + wo, oy - 24);
            ctx.stroke();
          }
          pill(ctx, ox + 8, oy, String(vals[vals.length - 1]), "#3a2a22", "#ffffff", 16);
        }
      }

      // ants
      const size = 18;
      const crowned = (x: number, y: number, a: number, carry = false) => {
        drawAnt(ctx, x, y, a, size, now / 55, carry);
        if (run.repaired) drawCrown(ctx, x + Math.cos(a) * size * 0.44, y + Math.sin(a) * size * 0.44 - size * 0.25, size * 0.42);
      };
      if (beat.kind === "walk") {
        const e = f * f * (3 - 2 * f);
        const p = alongRoute(beat.route, P, e);
        crowned(p.x, p.y, p.a);
      } else if (beat.kind === "march") {
        const path = marchPath.length > 1 ? marchPath : [graph.src];
        for (let n = 0; n < 5; n++) {
          const ff = f * 1.25 - n * 0.06;
          if (ff < 0) continue;
          const p = alongRoute(path, P, Math.min(1, ff));
          crowned(p.x, p.y, p.a, true);
        }
        if (f > 0.75) {
          const d = P[graph.dst];
          pill(
            ctx,
            d.x,
            d.y + 82,
            right ? `${run.out.answer} ✓ shortest` : `${run.out.answer} ✗ (shortest is ${graph.true_cost})`,
            right ? "#3f8f4e" : "#d64848",
            "#ffffff",
            17,
          );
        }
      } else if (beat.kind !== "title") {
        const here = cur ? cur.u : graph.src;
        const p = P[here];
        crowned(p.x - 34, p.y + 22, -0.5);
        if (beat.kind === "scout" && cur) {
          const e = f * f * (3 - 2 * f);
          for (const up of cur.updates) {
            const a = P[cur.u];
            const b = P[up.v];
            drawAnt(ctx, a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, Math.atan2(b.y - a.y, b.x - a.x), size * 0.75, now / 50);
          }
        }
      }

      // title card at the start of each run
      if (beat.kind === "title") {
        const alpha = Math.min(1, f * 4, (1 - f) * 4);
        ctx.fillStyle = `rgba(255,255,255,${0.75 * alpha})`;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = alpha;
        pill(
          ctx,
          W / 2,
          H / 2 - 22,
          run.repaired ? "After the repair" : "Before the repair",
          run.repaired ? "#3f8f4e" : "#3a2a22",
          "#ffffff",
          26,
        );
        ctx.fillStyle = "#5a463c";
        ctx.font = "500 18px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`Shortest distance from ${graph.src} to ${graph.dst}?`, W / 2, H / 2 + 30);
        ctx.globalAlpha = 1;
      }

      raf = visible && !reduce ? requestAnimationFrame(frame) : 0;
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !document.hidden;
      if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(canvas);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [runs, dims]);

  const graphs = data?.graphs ?? [];
  const g = graphs[gi];

  return (
    <figure className="overflow-hidden rounded-xl border border-[#eadfca] bg-[#fdf9f1]">
      <div className="relative">
        <canvas
          ref={canvasRef}
          className="block w-full"
          style={{ aspectRatio: `${dims.W} / ${dims.H}` }}
          role="img"
          aria-label="An ant stands for the model and walks a small road map following the model's own written answer. Before the repair, it walks past a shorter road and gives a longer distance. After the repair, a crowned ant takes the shorter road and gives the right distance."
        />
        <div className="pointer-events-none absolute left-3 top-3">
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm ${
              view.repaired ? "bg-[#3f8f4e] text-white" : "bg-[#3a2a22] text-white"
            }`}
          >
            {view.repaired ? "After the repair" : "Before the repair"}
          </span>
        </div>
        {graphs.length ? (
          <div className="absolute right-3 top-3 flex items-center gap-1.5">
            {graphs.map((x, i) => (
              <button
                key={x.id}
                type="button"
                onClick={() => jumpRef.current(i)}
                aria-label={`Show graph ${i + 1}${x.fixed === false ? " (not fixed by the repair)" : ""}`}
                className={`h-2.5 rounded-full transition-all ${i === gi ? "w-6 bg-[#3a2a22]" : `w-2.5 ${x.fixed === false ? "bg-red-300" : "bg-[#d9c9ae]"} hover:bg-[#8a7563]`}`}
              />
            ))}
          </div>
        ) : null}
      </div>
      <figcaption className="min-h-[92px] border-t border-[#eadfca] px-4 py-3 text-sm leading-6 text-[#5a463c]">
        {g ? (
          <p className="text-xs text-[#8a7563]">
            Graph {gi + 1} of {graphs.length}
            {g.fixed === false ? " · this one is still wrong after the repair" : ""}. The ant follows what Meruem-220M wrote,
            one line at a time.
          </p>
        ) : null}
        <p className="mt-1 font-mono text-[13px] text-gray-900">
          {view.line ? (
            <>
              <span className="text-[#8a7563]">Meruem writes: </span>
              {view.line}
            </>
          ) : (
            "\u00a0"
          )}
        </p>
        {view.ignored ? <p className="mt-1 text-[13px] font-medium text-red-700">{view.ignored}</p> : null}
      </figcaption>
    </figure>
  );
}
