"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

/*
 * A chat front end for the Meruem assistant Space (Paul-Peter/Meruem, endpoint /respond).
 * The Space keeps the conversation in a server-side state tied to the client's session, so one Client per
 * conversation is kept and "New chat" starts a fresh one. Nothing connects to Hugging Face until the first message.
 */

const SPACE = "Paul-Peter/Meruem";
const SPACE_URL = "https://huggingface.co/spaces/Paul-Peter/Meruem";

type Mode = "Quick" | "Careful";
type Msg = {
  role: "user" | "assistant";
  text: string;
  mode?: Mode;
  status?: string;
  pending?: boolean;
  error?: boolean;
};

const SUGGESTIONS = [
  "How many days are there from March 3 to March 10?",
  "What is 17 × 23?",
  "A train leaves at 9:40 and arrives at 13:15. How long is the trip?",
  "Is 221 a prime number?",
];

type GradioJob = AsyncIterable<{
  type: string;
  data?: unknown[];
  stage?: string;
  position?: number;
  eta?: number;
  message?: string;
  title?: string;
}> & { cancel?: () => Promise<void> };
type GradioClient = { submit: (endpoint: string, data: Record<string, unknown>) => GradioJob };

/* Models write math as \( \) and \[ \]; remark-math reads $ and $$. */
function normaliseMath(s: string) {
  return s
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, m) => `\n$$\n${m.trim()}\n$$\n`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => `$${m.trim()}$`);
}

/* The Space appends a note after "\n\n---\n\u200b": "**K of 4** attempts gave this final answer", no single answer,
   or out of time. */
const NOTE_SEP = "\n\n---\n\u200b";
type Note = { kind: "agree"; k: number; of: number } | { kind: "text"; text: string; warn: boolean };
function splitNote(text: string): { body: string; note: Note | null } {
  const i = text.indexOf(NOTE_SEP);
  if (i < 0) return { body: text, note: null };
  const body = text.slice(0, i);
  const raw = text.slice(i + NOTE_SEP.length).trim();
  const m = raw.match(/\*\*(\d) of (\d)\*\*/);
  if (m) return { body, note: { kind: "agree", k: Number(m[1]), of: Number(m[2]) } };
  return { body, note: { kind: "text", text: raw.replace(/\*\*/g, ""), warn: /out of time|not finished/i.test(raw) } };
}

function NoteBadge({ note }: { note: Note }) {
  if (note.kind === "agree") {
    const tone = note.k === note.of ? "text-[#23795d] bg-[#3fae8a]/10" : note.k >= 3 ? "text-[#1c62b3] bg-[#257de0]/10" : "text-amber-800 bg-amber-100";
    return (
      <div className={`mt-2 inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>
        <span className="flex gap-0.5">
          {Array.from({ length: note.of }, (_, i) => (
            <span key={i} className={`h-2 w-2 rounded-full ${i < note.k ? "bg-current" : "bg-current opacity-20"}`} />
          ))}
        </span>
        {note.k} of {note.of} attempts gave this answer
      </div>
    );
  }
  return (
    <div className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${note.warn ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600"}`}>
      {note.text}
    </div>
  );
}

function friendlyError(raw: string) {
  if (/quota|limit/i.test(raw)) {
    return "Hugging Face's free daily limit for this demo is used up for now. Please try again later, or open the chat on Hugging Face while signed in to get more.";
  }
  if (/sleep|starting|building|unavailable|503/i.test(raw)) {
    return "The model is waking up on Hugging Face. Please try again in a minute.";
  }
  return "Something went wrong on the Hugging Face side. Please try again.";
}

export default function MeruemChat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("Quick");
  const [busy, setBusy] = useState(false);
  const clientRef = useRef<GradioClient | null>(null);
  const jobRef = useRef<GradioJob | null>(null);
  const stoppedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "0px";
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
  }, [input]);

  const patchLast = (patch: Partial<Msg>) =>
    setMessages((ms) => {
      const out = ms.slice();
      out[out.length - 1] = { ...out[out.length - 1], ...patch };
      return out;
    });

  const send = useCallback(
    async (textArg?: string) => {
      const text = (textArg ?? input).trim();
      if (!text || busy) return;
      setInput("");
      setBusy(true);
      stoppedRef.current = false;
      setMessages((ms) => [
        ...ms,
        { role: "user", text },
        {
          role: "assistant",
          text: "",
          mode,
          pending: true,
          status: clientRef.current ? "Thinking…" : "Connecting to the model on Hugging Face…",
        },
      ]);
      try {
        if (!clientRef.current) {
          const { Client } = await import("@gradio/client");
          clientRef.current = (await Client.connect(SPACE, { events: ["data", "status"] })) as unknown as GradioClient;
        }
        const job = clientRef.current.submit("/respond", { message: text, mode });
        jobRef.current = job;
        let got = false;
        for await (const ev of job) {
          if (ev.type === "status") {
            if (ev.stage === "error" || (ev.title && ev.message)) throw new Error(`${ev.title ?? ""} ${ev.message ?? "error"}`);
            if (ev.stage === "pending" && !got) {
              const q = typeof ev.position === "number" && ev.position > 0 ? `In the queue (position ${ev.position + 1})…` : "Waiting for a GPU…";
              patchLast({ status: q });
            }
          } else if (ev.type === "data" && Array.isArray(ev.data)) {
            const v = ev.data[0];
            if (typeof v === "string" && v.startsWith("Working on four answers")) {
              patchLast({ status: "Solving it four times in parallel, then comparing. About a minute…" });
            } else if (typeof v === "string") {
              got = true;
              patchLast({ text: v, status: undefined });
            }
          }
        }
        if (stoppedRef.current) return;
        if (!got) throw new Error("no answer");
        patchLast({ pending: false, status: undefined });
      } catch (e) {
        if (stoppedRef.current) return;
        const raw = e instanceof Error ? e.message : String(e);
        patchLast({ pending: false, status: undefined, error: true, text: friendlyError(raw) });
      } finally {
        jobRef.current = null;
        setBusy(false);
      }
    },
    [busy, input, mode],
  );

  const stop = async () => {
    stoppedRef.current = true;
    try {
      await jobRef.current?.cancel?.();
    } catch {
      /* ignore */
    }
    setMessages((ms) => {
      const out = ms.slice();
      const last = out[out.length - 1];
      out[out.length - 1] = { ...last, pending: false, status: undefined, text: last.text || "_Stopped._" };
      return out;
    });
    setBusy(false);
  };

  const reset = () => {
    if (busy) return;
    clientRef.current = null;
    setMessages([]);
  };

  const empty = messages.length === 0;

  return (
    <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-[0_20px_60px_-30px_rgba(30,40,60,0.35)]">
      {/* header */}
      <div className="flex items-center gap-3 border-b border-gray-100 bg-gradient-to-r from-[#f3fbf7] via-white to-[#fdf8ee] px-4 py-3 sm:px-5">
        <AntAvatar size={38} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-950">Meruem-4B</p>
          <p className="truncate text-xs text-gray-500">Qwen3.5-4B (Qwen team, Alibaba), trained further by Paul-Peter Arslan</p>
        </div>
        <ModeToggle mode={mode} setMode={setMode} disabled={busy} />
        {!empty ? (
          <button
            onClick={reset}
            disabled={busy}
            className="hidden rounded-full border border-gray-200 px-3 py-1.5 text-xs text-gray-600 transition hover:border-gray-400 disabled:opacity-40 sm:block"
          >
            New chat
          </button>
        ) : null}
      </div>

      {/* messages */}
      <div ref={scrollRef} className="h-[460px] overflow-y-auto bg-[#fcfcfb] px-4 py-5 sm:h-[520px] sm:px-6">
        {empty ? (
          <div className="flex min-h-full flex-col items-center justify-center py-2 text-center">
            <AntAvatar size={64} />
            <p className="mt-4 text-lg font-semibold text-gray-950">Hi, I&apos;m Meruem.</p>
            <p className="mt-1 max-w-sm text-sm leading-6 text-gray-500">
              Best on short problems with one final answer. In Careful mode I try four times and tell you how many
              attempts agree.
            </p>
            <div className="mt-6 grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-left text-sm leading-5 text-gray-700 shadow-sm transition hover:-translate-y-0.5 hover:border-[#3fae8a]/60 hover:shadow"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-gray-950 px-4 py-2.5 text-sm leading-6 text-white">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex gap-3">
                  <div className="mt-0.5 shrink-0">
                    <AntAvatar size={28} />
                  </div>
                  <div className="min-w-0 max-w-[88%]">
                    {m.mode === "Careful" ? (
                      <span className="mb-1 inline-block rounded-full bg-[#3fae8a]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#23795d]">
                        Careful · 4 attempts
                      </span>
                    ) : null}
                    <div
                      className={`rounded-2xl rounded-tl-md border px-4 py-2.5 text-sm leading-6 ${
                        m.error ? "border-amber-200 bg-amber-50 text-amber-900" : "border-gray-200 bg-white text-gray-800"
                      }`}
                    >
                      {m.text
                        ? (() => {
                            const { body, note } = splitNote(m.text);
                            return (
                              <>
                                <div className="meruem-md">
                                  <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                                    {normaliseMath(body)}
                                  </ReactMarkdown>
                                </div>
                                {note ? <NoteBadge note={note} /> : null}
                              </>
                            );
                          })()
                        : null}
                      {m.pending && m.status ? (
                        <div className="flex items-center gap-2 text-gray-500">
                          <TypingDots />
                          <span className="text-xs">{m.status}</span>
                        </div>
                      ) : null}
                      {m.pending && !m.status && m.text ? <span className="ml-0.5 inline-block h-4 w-[2px] animate-pulse bg-gray-400 align-middle" /> : null}
                      {m.error ? (
                        <a href={SPACE_URL} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs underline underline-offset-2">
                          Open on Hugging Face
                        </a>
                      ) : null}
                    </div>
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </div>

      {/* composer */}
      <div className="border-t border-gray-100 bg-white p-3 sm:p-4">
        <div className="flex items-end gap-2 rounded-2xl border border-gray-200 bg-white px-3 py-2 transition focus-within:border-[#3fae8a] focus-within:ring-4 focus-within:ring-[#3fae8a]/10">
          <textarea
            ref={taRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={mode === "Careful" ? "Ask a question (Careful mode takes about a minute)…" : "Ask Meruem a question…"}
            className="max-h-40 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-sm leading-6 text-gray-900 outline-none placeholder:text-gray-400"
          />
          {busy ? (
            <button
              onClick={stop}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-200 text-gray-700 transition hover:bg-gray-300"
              aria-label="Stop"
            >
              <span className="h-3 w-3 rounded-sm bg-gray-700" />
            </button>
          ) : (
            <button
              onClick={() => send()}
              disabled={!input.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-950 text-white transition hover:bg-gray-700 disabled:bg-gray-200 disabled:text-gray-400"
              aria-label="Send"
            >
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
                <path d="M10 3.5a1 1 0 0 1 .7.3l5 5a1 1 0 1 1-1.4 1.4L11 6.9V16a1 1 0 1 1-2 0V6.9l-3.3 3.3a1 1 0 0 1-1.4-1.4l5-5a1 1 0 0 1 .7-.3Z" />
              </svg>
            </button>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 px-1">
          <p className="text-[11px] leading-4 text-gray-400">
            Runs on Hugging Face&apos;s free shared GPUs: the first answer can take a moment, and each visitor has a
            small daily limit. It can be wrong. Please do not enter private information.
          </p>
          {!empty ? (
            <button onClick={reset} disabled={busy} className="shrink-0 text-[11px] text-gray-500 underline underline-offset-2 disabled:opacity-40 sm:hidden">
              New chat
            </button>
          ) : null}
        </div>
      </div>

      <style>{`
        .meruem-md > * + * { margin-top: 0.6em; }
        .meruem-md ul { list-style: disc; padding-left: 1.25em; }
        .meruem-md ol { list-style: decimal; padding-left: 1.25em; }
        .meruem-md li + li { margin-top: 0.2em; }
        .meruem-md strong { font-weight: 600; color: #0b0f19; }
        .meruem-md code { background: #f3f4f6; border-radius: 6px; padding: 0.1em 0.35em; font-size: 0.9em; }
        .meruem-md pre { background: #0f172a; color: #e5e7eb; border-radius: 12px; padding: 0.8em 1em; overflow-x: auto; }
        .meruem-md pre code { background: transparent; padding: 0; color: inherit; }
        .meruem-md a { text-decoration: underline; text-underline-offset: 2px; }
        .meruem-md h1, .meruem-md h2, .meruem-md h3 { font-weight: 600; color: #0b0f19; }
        .meruem-md table { border-collapse: collapse; font-size: 0.92em; }
        .meruem-md th, .meruem-md td { border: 1px solid #e5e7eb; padding: 0.3em 0.6em; }
        .meruem-md .katex-display { overflow-x: auto; overflow-y: hidden; padding: 0.2em 0; }
        @keyframes meruemdot { 0%, 80%, 100% { opacity: .25; transform: translateY(0) } 40% { opacity: 1; transform: translateY(-2px) } }
      `}</style>
    </div>
  );
}

function ModeToggle({ mode, setMode, disabled }: { mode: Mode; setMode: (m: Mode) => void; disabled: boolean }) {
  return (
    <div className="flex rounded-full bg-gray-100 p-0.5 text-xs" role="radiogroup" aria-label="Answer mode">
      {(["Quick", "Careful"] as Mode[]).map((m) => (
        <button
          key={m}
          role="radio"
          aria-checked={mode === m}
          disabled={disabled}
          onClick={() => setMode(m)}
          title={m === "Quick" ? "One direct answer" : "Solves it four times and shows how many attempts agree"}
          className={`rounded-full px-3 py-1.5 font-medium transition disabled:cursor-not-allowed ${
            mode === m ? "bg-white text-gray-950 shadow-sm" : "text-gray-500 hover:text-gray-800"
          }`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

function TypingDots() {
  return (
    <span className="flex gap-1">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 rounded-full bg-gray-400" style={{ animation: `meruemdot 1.2s ${i * 0.15}s infinite ease-in-out` }} />
      ))}
    </span>
  );
}

/* The crowned-ant mascot, drawn small. */
function AntAvatar({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <defs>
        <radialGradient id="mhead" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#8fe0c3" />
          <stop offset="100%" stopColor="#3fae8a" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill="#eef8f3" />
      <path d="M22 22 C18 14 16 12 13 11" stroke="#2f7f66" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M42 22 C46 14 48 12 51 11" stroke="#2f7f66" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <circle cx="13" cy="11" r="3" fill="#f5c542" />
      <circle cx="51" cy="11" r="3" fill="#f5c542" />
      <circle cx="32" cy="38" r="17" fill="url(#mhead)" />
      <path d="M23 22 L26 15 L32 20 L38 15 L41 22 Z" fill="#f5c542" stroke="#d9a21c" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="32" cy="19.5" r="1.6" fill="#ee7fac" />
      <ellipse cx="26" cy="37" rx="3.2" ry="3.8" fill="#1d1b2e" />
      <ellipse cx="38" cy="37" rx="3.2" ry="3.8" fill="#1d1b2e" />
      <circle cx="25" cy="35.6" r="1.2" fill="#fff" />
      <circle cx="37" cy="35.6" r="1.2" fill="#fff" />
      <ellipse cx="21.5" cy="43" rx="2.6" ry="1.6" fill="#e8a0a8" opacity="0.7" />
      <ellipse cx="42.5" cy="43" rx="2.6" ry="1.6" fill="#e8a0a8" opacity="0.7" />
      <path d="M29.5 44 Q31 45.5 32 44 Q33 45.5 34.5 44" stroke="#1d1b2e" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
