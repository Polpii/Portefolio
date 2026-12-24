import type { ModeName } from "../engine/game";
import type { Level } from "./classic";
import type { BotRequest, BotResponse, ModelSpec } from "./bot.worker";

export interface MoveAnswer { move: string; info: Record<string, number | string> }

/** Main-thread handle on the bot worker. One request at a time; a new request cancels the previous one. */
export class BotClient {
  private worker: Worker | null = null;
  private id = 0;
  /** download progress of Meruem's network (bytes; total 0 = unknown), whichever request started it */
  onLoad: ((loaded: number, total: number) => void) | null = null;
  private pending = new Map<number, { resolve: (a: MoveAnswer) => void; reject: (e: Error) => void; onProgress?: (done: number, total: number) => void; onLoading?: (what: string) => void }>();

  private ensure() {
    if (this.worker) return this.worker;
    const w = new Worker(new URL("./bot.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<BotResponse>) => {
      const r = e.data, p = this.pending.get(r.id);
      if (r.type === "loading" && r.loaded !== undefined) this.onLoad?.(r.loaded, r.total ?? 0);
      if (!p) return;
      if (r.type === "progress") p.onProgress?.(r.done, r.total);
      else if (r.type === "loading") p.onLoading?.(r.what);
      else if (r.type === "move") { this.pending.delete(r.id); p.resolve({ move: r.move, info: r.info }); }
      else { this.pending.delete(r.id); p.reject(new Error(r.error)); }
    };
    w.onerror = (e) => {
      for (const p of this.pending.values()) p.reject(new Error(e.message || "worker error"));
      this.pending.clear();
    };
    this.worker = w;
    return w;
  }

  ask(req: { mode: ModeName; history: string[]; bot: "meruem" | "classic"; level?: Level; sims?: number; model?: ModelSpec },
    cb: { onProgress?: (done: number, total: number) => void; onLoading?: (what: string) => void } = {}): Promise<MoveAnswer> {
    this.cancel();
    const id = ++this.id;
    const msg: BotRequest = { type: "move", id, ...req };
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, ...cb });
      this.ensure().postMessage(msg);
    });
  }

  /** stop a search in progress (the worker is restarted, so the next request starts at once) */
  cancel() {
    if (!this.pending.size) return;
    for (const p of this.pending.values()) p.reject(new Error("cancelled"));
    this.pending.clear();
    this.worker?.terminate();
    this.worker = null;
  }

  dispose() {
    this.cancel();
    this.worker?.terminate();
    this.worker = null;
  }

  /** start the worker and load the network before the first move */
  warm(model: ModelSpec) {
    this.ensure().postMessage({ type: "warm", id: 0, model } satisfies BotRequest);
  }
}
