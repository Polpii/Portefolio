/// <reference lib="webworker" />
/**
 * Bot worker: runs Meruem (ONNX network + Gumbel MCTS) and the classic bot off the main thread.
 * Messages in : { type: "move", id, mode, history, bot: "meruem" | "classic", level?, sims?, model? }
 * Messages out: { type: "progress", id, done, total } and { type: "move", id, move, info } or { type: "error", id, error }
 * The position is rebuilt from the mode and the full move list, so repetition counts are exact.
 */
import { Game, moveStr, parseMove, type ModeName } from "../engine/game";
import { classicMove, draftMove, type Level } from "./classic";
import { searchGumbel } from "./mcts";

export interface ModelSpec { url: string; wasmBase: string }
export type BotRequest = { type: "warm"; id: number; model: ModelSpec } | { type: "move"; id: number; mode: ModeName; history: string[]; bot: "meruem" | "classic"; level?: Level; sims?: number; model?: ModelSpec };
export type BotResponse =
  | { type: "progress"; id: number; done: number; total: number }
  | { type: "move"; id: number; move: string; info: Record<string, number | string> }
  | { type: "loading"; id: number; what: string }
  | { type: "error"; id: number; error: string };

type Ort = typeof import("onnxruntime-web/wasm");
let ort: Ort | null = null;
let session: import("onnxruntime-web/wasm").InferenceSession | null = null;
let sessionUrl = "";

async function getSession(spec: ModelSpec, id: number) {
  if (session && sessionUrl === spec.url) return session;
  post({ type: "loading", id, what: "model" });
  if (!ort) {
    ort = await import("onnxruntime-web/wasm");
    // the JavaScript glue is bundled with onnxruntime-web; only the .wasm binary is fetched from our static files
    const base = spec.wasmBase.endsWith("/") ? spec.wasmBase : spec.wasmBase + "/";
    ort.env.wasm.wasmPaths = { wasm: new URL(base + "ort-wasm-simd-threaded.wasm", self.location.origin).href };
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  }
  // resolve against the page origin: in a bundled worker (Next.js) self.location is a blob: URL, where "/gungi/..." does not parse
  session = await ort.InferenceSession.create(new URL(spec.url, self.location.origin).href, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  sessionUrl = spec.url;
  return session;
}

function post(msg: BotResponse) {
  (self as unknown as Worker).postMessage(msg);
}

function replay(mode: ModeName, history: string[]) {
  const g = new Game(mode);
  for (const s of history) g.push(parseMove(s));
  return g;
}

self.onmessage = async (e: MessageEvent<BotRequest>) => {
  const req = e.data;
  if (req.type === "warm") { getSession(req.model, req.id).catch(() => {}); return; }
  if (req.type !== "move") return;
  try {
    const g = replay(req.mode, req.history);
    const t0 = performance.now();
    if (req.bot === "classic") {
      const r = classicMove(g, req.level ?? "medium");
      post({ type: "move", id: req.id, move: moveStr(r.move), info: { depth: r.depth, nodes: r.nodes, ms: Math.round(performance.now() - t0) } });
      return;
    }
    if (g.draft) {
      // the network has not learned the draft yet: Meruem places its army with the classic formation
      post({ type: "move", id: req.id, move: moveStr(draftMove(g)), info: { draft: "formation" } });
      return;
    }
    const s = await getSession(req.model!, req.id);
    const O = ort!;
    const sims = req.sims ?? 32;
    let evals = 0;
    const r = await searchGumbel(g, async (pos) => {
      const { sq, gl } = pos.encode();
      const feeds = {
        sq: new O.Tensor("int64", BigInt64Array.from(sq, (v) => BigInt(v)), [1, 81, 3]),
        gl: new O.Tensor("int64", BigInt64Array.from(gl, (v) => BigInt(v)), [1, 31]),
      };
      const out = await s.run(feeds);
      evals++;
      const v = out.value.data as Float32Array;
      const mx = Math.max(v[0], v[1], v[2]);
      const e0 = Math.exp(v[0] - mx), e1 = Math.exp(v[1] - mx), e2 = Math.exp(v[2] - mx);
      return { logits: out.policy.data as Float32Array, value: (e0 - e2) / (e0 + e1 + e2) };
    }, { sims, m: 16, noise: true, onSim: (done) => post({ type: "progress", id: req.id, done, total: sims }) });
    post({
      type: "move", id: req.id, move: moveStr(r.move),
      info: { sims, evals, value: Number(r.value.toFixed(3)), ms: Math.round(performance.now() - t0), top: r.visits.slice(0, 3).map((x) => `${moveStr(x.move)}:${x.n}`).join(" ") },
    });
  } catch (err) {
    post({ type: "error", id: req.id, error: String((err as Error)?.message ?? err) });
  }
};
