/// <reference lib="webworker" />
/**
 * Bot worker: runs Meruem (ONNX network + Gumbel MCTS) and the classic bot off the main thread.
 * Messages in : { type: "move", id, mode, history, bot: "meruem" | "classic", level?, sims?, model? }
 * Messages out: { type: "progress", id, done, total }, { type: "loading", id, what, loaded, total } (download of the network;
 * id 0 = the shared download), and { type: "move", id, move, info } or { type: "error", id, error }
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
  | { type: "loading"; id: number; what: string; loaded?: number; total?: number }
  | { type: "error"; id: number; error: string };

type Ort = typeof import("onnxruntime-web/wasm");
let ort: Ort | null = null;
let session: import("onnxruntime-web/wasm").InferenceSession | null = null;
let sessionUrl = "";

let loading: Promise<import("onnxruntime-web/wasm").InferenceSession> | null = null;

/** download a file and report the bytes received (the total is 0 when the server does not say it, or sends it compressed) */
async function fetchBytes(url: string, onBytes: (loaded: number, total: number) => void): Promise<Uint8Array> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`could not download ${url.split("/").pop()} (${r.status})`);
  const len = Number(r.headers.get("content-length") || 0);
  const total = r.headers.get("content-encoding") ? 0 : len;
  if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); onBytes(b.length, total); return b; }
  const reader = r.body.getReader();
  const parts: Uint8Array[] = [];
  let loaded = 0;
  onBytes(0, total);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); loaded += value.length;
    onBytes(loaded, total);
  }
  const out = new Uint8Array(loaded);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

async function getSession(spec: ModelSpec, id: number) {
  if (session && sessionUrl === spec.url) return session;
  post({ type: "loading", id, what: "model", loaded: 0, total: 0 });
  if (!loading) {
    loading = (async () => {
      const base = spec.wasmBase.endsWith("/") ? spec.wasmBase : spec.wasmBase + "/";
      const wasmUrl = new URL(base + "ort-wasm-simd-threaded.wasm", self.location.origin).href;
      const modelUrl = new URL(spec.url, self.location.origin).href;
      // both files are downloaded here, so the page can show a real progress bar
      const got = [0, 0], tot = [0, 0];
      let last = 0;
      const report = (i: number) => (l: number, t: number) => {
        got[i] = l; tot[i] = t;
        const now = performance.now();
        if (now - last < 120 && l !== t) return;
        last = now;
        const total = tot[0] && tot[1] ? tot[0] + tot[1] : 0;
        post({ type: "loading", id: 0, what: "model", loaded: got[0] + got[1], total });
      };
      const [wasm, model] = await Promise.all([
        ort ? Promise.resolve(null) : fetchBytes(wasmUrl, report(0)),
        fetchBytes(modelUrl, report(1)),
      ]);
      if (!ort) {
        ort = await import("onnxruntime-web/wasm");
        // the JavaScript glue is bundled with onnxruntime-web; the .wasm binary comes from our static files
        ort.env.wasm.wasmPaths = { wasm: wasmUrl };
        if (wasm) ort.env.wasm.wasmBinary = wasm;
        ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
      }
      const s = await ort.InferenceSession.create(model, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
      session = s; sessionUrl = spec.url;
      return s;
    })().finally(() => { loading = null; });
  }
  return loading;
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
