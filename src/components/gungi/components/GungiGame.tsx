"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Game, moveStr, parseMove, type ModeName, type Move } from "../engine/game";
import { PIECE_ORDER, PIECES, SIDE_NAME, sqName } from "../engine/pieces";
import { BotClient } from "../ai/botClient";
import { draftMove, LEVELS, type Level } from "../ai/classic";
import { Board, type Mark, type PopOption } from "./Board";
import { Disc } from "./Tower";
import { IconBook, IconBrain, IconCheck, IconChip, IconClose, IconFlip, IconFriends, IconHome, IconPlay, IconSpark, IconUndo } from "./icons";

type Opp = "pvp" | "meruem" | "classic";
type Rules = "beginner" | "advanced";
interface Setup { opp: Opp; rules: Rules; side: 0 | 1 | "random"; level: Level; sims: number }
interface Entry { mv: string; side: number; text: string; title: string; draft: boolean }
interface ModelMeta { name: string; label: string; modes: string[]; params: number; files: Record<string, string>; default?: string }

export interface GungiGameProps {
  /** where the static files live (models/, ort/); default "/gungi" */
  assetBase?: string;
  /** called when the player asks for the full rules (e.g. scroll to the rules section) */
  onOpenRules?: () => void;
}

const BOT_NAME: Record<Opp, string> = { pvp: "", meruem: "Meruem", classic: "Classic bot" };

function describe(g: Game, m: Move): string {
  if (m.k === "done") return "Ready";
  if (m.k === "d") {
    const k = PIECES[m.type].kanji;
    return g.draft ? `${k} placed on ${sqName(m.to)}` : `${k} dropped on ${sqName(m.to)}${m.betray ? " · betrayal" : ""}`;
  }
  const t = g.board[m.from], p = PIECES[Math.abs(t[t.length - 1])].kanji;
  const onto = g.board[m.to].length > 0;
  const tail = m.mode === 1 ? "" : m.mode === 3 ? " · betrayal" : onto ? " · stack" : "";
  return `${p} ${sqName(m.from)}${m.mode === 1 ? " × " : " → "}${sqName(m.to)}${tail}`;
}

function optionFor(m: Move, g: Game): { label: string; sub: string; tone: PopOption["tone"] } {
  if (m.k === "d") return m.betray
    ? { label: "Drop + betray", sub: "Turn every enemy piece below to your side (paid from your hand)", tone: "bet" }
    : { label: "Drop", sub: "Place it on top", tone: "mv" };
  if (m.k === "m" && m.mode === 1) return { label: "Capture", sub: "Remove every enemy piece in this tower", tone: "cap" };
  if (m.k === "m" && m.mode === 2) return { label: "Stack on it", sub: "Sit on top; the enemy piece stays trapped below", tone: "stk" };
  if (m.k === "m" && m.mode === 3) return { label: "Betray", sub: "Stack and turn every enemy piece below to your side (paid from your hand)", tone: "bet" };
  return { label: g.board[(m as { to: number }).to]?.length ? "Stack" : "Move", sub: "Climb on top of your own piece", tone: "stk" };
}

function targetMark(g: Game, m: Move): Mark {
  if (m.k === "d") return "drop";
  if (m.k === "m") {
    if (m.mode === 1) return "capture";
    if (m.mode === 2 || m.mode === 3 || g.board[m.to].length) return "stack";
  }
  return "move";
}

const RESULT_TEXT = {
  marshal: "The Marshal was captured.",
  nomoves: "had no safe move left.",
  repetition: "The same position appeared four times.",
  maxply: "400 moves were played without a winner.",
  bare: "Only the two Marshals are left.",
} as const;

export function GungiGame({ assetBase = "/gungi", onOpenRules }: GungiGameProps) {
  const [screen, setScreen] = useState<"lobby" | "play">("lobby");
  const [setup, setSetup] = useState<Setup>({ opp: "classic", rules: "beginner", side: 0, level: "medium", sims: 32 });
  const [human, setHuman] = useState<[boolean, boolean]>([true, true]);
  const gRef = useRef<Game>(new Game("beginner"));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [tick, setTick] = useState(0);
  const [sel, setSel] = useState<{ kind: "sq"; sq: number } | { kind: "hand"; type: number } | null>(null);
  const [popover, setPopover] = useState<{ sq: number; options: PopOption[] } | null>(null);
  const [viewerWhite, setViewerWhite] = useState(true);
  const [thinking, setThinking] = useState<{ done: number; total: number; loading?: string } | null>(null);
  const [botError, setBotError] = useState<string | null>(null);
  const [showEnd, setShowEnd] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [autoDraft, setAutoDraft] = useState(false);
  const [meta, setMeta] = useState<ModelMeta | null>(null);
  const [lastInfo, setLastInfo] = useState<string>("");
  const bot = useRef<BotClient | null>(null);
  const histRef = useRef<HTMLOListElement>(null);

  const g = gRef.current;
  const legal = useMemo(() => g.moves(), [tick, g]);
  const result = useMemo(() => {
    const r = g.result();
    if (r === null) return null;
    const winner = g.winner !== null ? g.winner : r === 0 ? -1 : r === 1 ? g.turn : 1 - g.turn;
    return { winner, reason: g.endReason() ?? "marshal" };
  }, [tick, g]);
  const lastMove = useMemo(() => {
    const s = g.stack[g.stack.length - 1];
    return s ? s.m : null;
  }, [tick, g]);
  const danger = useMemo(() => (g.draft || result ? null : g.attacked(g.turn) ? g.marshalSq(g.turn) : null), [tick, g, result]);
  const humanTurn = !result && human[g.turn];

  // model metadata (swappable model: public/gungi/models/meruem.json)
  useEffect(() => {
    let dead = false;
    fetch(`${assetBase}/models/meruem.json`).then((r) => (r.ok ? r.json() : null)).then((m) => { if (!dead) setMeta(m); }).catch(() => setMeta(null));
    return () => { dead = true; };
  }, [assetBase]);
  const meruemModes = meta?.modes ?? ["beginner"];
  const meruemOk = meruemModes.includes(setup.rules);

  useEffect(() => () => bot.current?.dispose(), []);
  const modelFile = meta?.files?.[meta.default ?? "int8"] ?? meta?.files?.int8 ?? "meruem.int8.onnx";
  const modelSpec = useMemo(() => ({ url: `${assetBase}/models/${modelFile}`, wasmBase: `${assetBase}/ort/` }), [assetBase, modelFile]);

  // Esc clears the selection
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setSel(null); setPopover(null); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const play = useCallback((m: Move) => {
    const gg = gRef.current;
    const text = describe(gg, m);
    const draft = gg.draft, side = gg.turn;
    const t = m.k === "m" ? gg.board[m.from] : null;
    const type = m.k === "d" ? m.type : t ? Math.abs(t[t.length - 1]) : 0;
    const title = `${SIDE_NAME[side]}${type ? " " + PIECES[type].name : ""}`;
    gg.push(m);
    setEntries((e) => [...e, { mv: moveStr(m), side, text, title, draft }]);
    setSel(null); setPopover(null);
    setTick((t) => t + 1);
  }, []);

  // the bot's turn
  useEffect(() => {
    if (screen !== "play" || result || human[g.turn]) return;
    const opp = setup.opp;
    if (opp === "pvp") return;
    if (!bot.current) bot.current = new BotClient();
    const history = g.stack.map((s) => moveStr(s.m));
    const started = performance.now();
    setThinking({ done: 0, total: opp === "meruem" && !g.draft ? setup.sims : 0 });
    setBotError(null);
    let alive = true;
    bot.current.ask(
      { mode: g.mode, history, bot: opp, level: setup.level, sims: setup.sims, model: modelSpec },
      { onProgress: (done, total) => alive && setThinking({ done, total }), onLoading: (what) => alive && setThinking((t) => ({ done: 0, total: t?.total ?? 0, loading: what })) },
    ).then(async (a) => {
      if (!alive) return;
      const minMs = g.draft ? 160 : 450; // a short pause so a fast bot does not feel abrupt
      const wait = minMs - (performance.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (!alive) return;
      const m = parseMove(a.move);
      if (!gRef.current.moves().some((x) => moveStr(x) === a.move)) throw new Error("the bot proposed an illegal move");
      setThinking(null);
      if (a.info.ms !== undefined) setLastInfo(opp === "meruem" ? `${a.info.sims} simulations in ${(Number(a.info.ms) / 1000).toFixed(1)} s` : `depth ${a.info.depth}, ${a.info.nodes} positions, ${(Number(a.info.ms) / 1000).toFixed(1)} s`);
      play(m);
    }).catch((err: Error) => {
      if (!alive || err.message === "cancelled") return;
      setThinking(null);
      setBotError(err.message);
    });
    return () => { alive = false; };
  }, [tick, screen, result, human, setup.opp, setup.level, setup.sims, modelSpec, play, g]);

  // automatic placement for the human during the draft
  useEffect(() => {
    if (screen !== "play" || !autoDraft || !g.draft || !human[g.turn] || result) return;
    const id = setTimeout(() => play(draftMove(g)), 110);
    return () => clearTimeout(id);
  }, [tick, autoDraft, screen, human, result, play, g]);

  useEffect(() => { if (result) { const id = setTimeout(() => setShowEnd(true), 650); return () => clearTimeout(id); } setShowEnd(false); }, [result]);
  useEffect(() => { histRef.current?.scrollTo({ top: histRef.current.scrollHeight, behavior: "smooth" }); }, [entries.length]);

  const start = (s: Setup = setup) => {
    bot.current?.cancel();
    const rules: ModeName = s.opp === "meruem" && !meruemModes.includes(s.rules) ? "beginner" : s.rules;
    gRef.current = new Game(rules);
    const side = s.side === "random" ? (Math.random() < 0.5 ? 0 : 1) : s.side;
    const hum: [boolean, boolean] = s.opp === "pvp" ? [true, true] : [side === 0, side === 1];
    setHuman(hum);
    setViewerWhite(s.opp === "pvp" ? true : side === 0);
    setEntries([]); setSel(null); setPopover(null); setThinking(null); setBotError(null); setShowEnd(false); setAutoDraft(false); setLastInfo("");
    setScreen("play");
    setTick((t) => t + 1);
    if (s.opp === "meruem") {
      if (!bot.current) bot.current = new BotClient();
      bot.current.warm(modelSpec); // download the network while the player thinks about the first move
    }
  };

  const undo = () => {
    const gg = gRef.current;
    if (!gg.stack.length) return;
    bot.current?.cancel();
    setThinking(null);
    let n = 0;
    if (setup.opp === "pvp") { gg.pop(); n = 1; }
    else {
      // go back to the human's previous turn
      do { gg.pop(); n++; } while (gg.stack.length && !human[gg.turn]);
    }
    setEntries((e) => e.slice(0, e.length - n));
    setSel(null); setPopover(null); setShowEnd(false); setAutoDraft(false);
    setTick((t) => t + 1);
  };

  // ---------- clicks
  const onSquare = (sq: number) => {
    if (!humanTurn || thinking) return;
    setPopover(null);
    const gg = gRef.current;
    // targets of the current selection
    const cand = sel ? legal.filter((m) => m.k !== "done" && m.to === sq && (sel.kind === "sq" ? m.k === "m" && m.from === sel.sq : m.k === "d" && m.type === sel.type)) : [];
    if (cand.length === 1) { play(cand[0]); return; }
    if (cand.length > 1) {
      setPopover({ sq, options: cand.map((m) => ({ ...optionFor(m, gg), pick: () => play(m) })) });
      return;
    }
    const t = gg.board[sq];
    if (t.length && (t[t.length - 1] > 0 ? 0 : 1) === gg.turn && legal.some((m) => m.k === "m" && m.from === sq)) {
      setSel(sel?.kind === "sq" && sel.sq === sq ? null : { kind: "sq", sq });
    } else setSel(null);
  };
  const onHand = (side: number, type: number) => {
    if (!humanTurn || thinking || side !== g.turn) return;
    setPopover(null);
    setSel(sel?.kind === "hand" && sel.type === type ? null : { kind: "hand", type });
  };

  const marks = useMemo(() => {
    const mk = new Map<number, Mark[]>();
    const add = (sq: number, m: Mark) => { const a = mk.get(sq) ?? []; if (!a.includes(m)) a.push(m); mk.set(sq, a); };
    if (g.draft && humanTurn) for (let sq = 0; sq < 81; sq++) { const y = (sq / 9) | 0; if (g.turn === 0 ? y <= 2 : y >= 6) add(sq, "zone"); }
    if (!sel) return mk;
    for (const m of legal) {
      if (m.k === "done") continue;
      if (sel.kind === "sq" && m.k === "m" && m.from === sel.sq) add(m.to, targetMark(g, m));
      if (sel.kind === "hand" && m.k === "d" && m.type === sel.type) add(m.to, "drop");
    }
    return mk;
  }, [sel, legal, g, humanTurn, tick]);

  // ---------- views
  const sideLabel = (side: number) => {
    if (setup.opp === "pvp") return SIDE_NAME[side];
    return human[side] ? "You" : BOT_NAME[setup.opp];
  };

  const status = (() => {
    if (result) return result.winner === -1 ? "Draw" : `${sideLabel(result.winner)} ${sideLabel(result.winner) === "You" ? "win" : "wins"}!`;
    if (thinking) return thinking.loading ? `Loading ${BOT_NAME[setup.opp]}'s network…` : `${BOT_NAME[setup.opp]} is thinking…`;
    const who = sideLabel(g.turn);
    if (g.draft) {
      if (g.placed[g.turn] === 0) return who === "You" ? "Setup: place your Marshal first" : `Setup: ${who} places the Marshal`;
      return who === "You" ? "Setup: place a piece, or press Ready" : `Setup: ${who} to place`;
    }
    if (who === "You") return "Your move";
    return `${who} to move`;
  })();

  const handBar = (side: number, pos: "top" | "bottom") => {
    const active = !result && g.turn === side;
    const items = PIECE_ORDER.filter((k) => g.hand[side][k] > 0);
    const canClick = active && humanTurn && !thinking;
    return (
      <div className={`gq-player gq-player-${pos} ${active ? "gq-active" : ""}`}>
        <div className="gq-player-head">
          <span className={`gq-sidechip ${side === 0 ? "gq-w" : "gq-b"}`} aria-hidden />
          <span className="gq-player-name">{sideLabel(side)}</span>
          <span className="gq-player-sub">{[sideLabel(side) !== SIDE_NAME[side] ? SIDE_NAME[side] : "", side === 0 ? "moves first" : ""].filter(Boolean).join(" · ")}</span>
          {active && <span className="gq-turnpill">{thinking && !human[side] ? <><span className="gq-dots"><i /><i /><i /></span>thinking</> : g.draft ? "placing" : "to move"}</span>}
        </div>
        <div className="gq-hand" aria-label={`${sideLabel(side)}'s hand`}>
          {items.length === 0 && <span className="gq-hand-empty">{g.draft ? "All pieces placed" : "No pieces in hand"}</span>}
          {items.map((k) => {
            const selected = sel?.kind === "hand" && sel.type === k && active;
            const usable = canClick && legal.some((m) => m.k === "d" && m.type === k);
            return (
              <button key={k} type="button" className={`gq-handpiece ${selected ? "gq-sel" : ""} ${!usable && canClick ? "gq-locked" : ""}`} disabled={!usable}
                onClick={() => onHand(side, k)} title={`${PIECES[k].name}: ${PIECES[k].short}`} aria-label={`${PIECES[k].name}, ${g.hand[side][k]} in hand`}>
                <Disc piece={side === 0 ? k : -k} up={(side === 0) === viewerWhite} />
                {g.hand[side][k] > 1 && <span className="gq-count">×{g.hand[side][k]}</span>}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const selInfo = (() => {
    let type = 0, tier = 0;
    if (sel?.kind === "sq") { const t = g.board[sel.sq]; type = Math.abs(t[t.length - 1]); tier = t.length; }
    else if (sel?.kind === "hand") type = sel.type;
    if (!type) return null;
    const P = PIECES[type];
    return (
      <div className="gq-inspect" aria-live="polite">
        <Disc piece={g.turn === 0 ? type : -type} up />
        <div>
          <b>{P.name}</b> <span className="gq-muted">{P.kanji}{tier > 1 ? ` · tier ${tier}` : ""}</span>
          <p>{P.short}{tier > 1 ? ` On tier ${tier}, its short steps reach ${tier - 1} square${tier > 2 ? "s" : ""} farther.` : ""}</p>
        </div>
      </div>
    );
  })();

  // ---------- lobby
  if (screen === "lobby") {
    const preview = new Game(setup.rules);
    const choose = (p: Partial<Setup>) => setSetup((s) => ({ ...s, ...p }));
    const meruemBlocked = setup.opp === "meruem" && !meruemOk;
    return (
      <div className="gq-lobby">
        <div className="gq-lobby-main">
          <h3 className="gq-step"><span>1</span>Choose your opponent</h3>
          <div className="gq-opps" role="radiogroup" aria-label="Opponent">
            {([
              ["pvp", <IconFriends key="i" />, "A friend", "Same screen, take turns.", null],
              ["meruem", <IconBrain key="i" />, "Meruem", "Our AlphaZero-style network. It learns by playing itself, and it is still young.", "Neural net"],
              ["classic", <IconChip key="i" />, "Classic bot", "A hand-written search (alpha-beta). Three levels.", "Alpha-beta"],
            ] as const).map(([id, icon, title, sub, tag]) => (
              <button key={id} type="button" role="radio" aria-checked={setup.opp === id} className={`gq-opp ${setup.opp === id ? "gq-on" : ""}`}
                onClick={() => choose({ opp: id, rules: id === "meruem" && !meruemModes.includes(setup.rules) ? "beginner" : setup.rules })}>
                <span className="gq-opp-icon">{icon}</span>
                <span className="gq-opp-title">{title}{tag && <em>{tag}</em>}</span>
                <span className="gq-opp-sub">{sub}</span>
                {setup.opp === id && <span className="gq-opp-check"><IconCheck /></span>}
              </button>
            ))}
          </div>

          <h3 className="gq-step"><span>2</span>Pick the rules</h3>
          <div className="gq-seg" role="radiogroup" aria-label="Rules">
            {(["beginner", "advanced"] as const).map((r) => {
              const off = setup.opp === "meruem" && !meruemModes.includes(r);
              return (
                <button key={r} type="button" role="radio" aria-checked={setup.rules === r} disabled={off} className={`gq-segbtn ${setup.rules === r ? "gq-on" : ""}`} onClick={() => choose({ rules: r })}>
                  <b>{r === "beginner" ? "Beginner" : "Advanced"}</b>
                  <span>{r === "beginner" ? "Ready-made setup, towers of 2. Start here." : off ? "Meruem has only learned the Beginner rules so far." : "Place your own army first, towers of 3, every piece."}</span>
                </button>
              );
            })}
          </div>

          {setup.opp !== "pvp" && (
            <>
              <h3 className="gq-step"><span>3</span>Set up the match</h3>
              <div className="gq-row">
                <div className="gq-field">
                  <label>Play as</label>
                  <div className="gq-chips" role="radiogroup" aria-label="Play as">
                    {([[0, "White", "moves first"], [1, "Black", ""], ["random", "Random", ""]] as const).map(([v, l, s]) => (
                      <button key={String(v)} type="button" role="radio" aria-checked={setup.side === v} className={`gq-chip ${setup.side === v ? "gq-on" : ""}`} onClick={() => choose({ side: v })}>
                        {v !== "random" && <span className={`gq-sidechip ${v === 0 ? "gq-w" : "gq-b"}`} aria-hidden />}{l}{s && <small>{s}</small>}
                      </button>
                    ))}
                  </div>
                </div>
                {setup.opp === "classic" ? (
                  <div className="gq-field">
                    <label>Difficulty</label>
                    <div className="gq-chips" role="radiogroup" aria-label="Difficulty">
                      {(Object.keys(LEVELS) as Level[]).map((l) => (
                        <button key={l} type="button" role="radio" aria-checked={setup.level === l} className={`gq-chip ${setup.level === l ? "gq-on" : ""}`} onClick={() => choose({ level: l })} title={LEVELS[l].blurb}>{LEVELS[l].label}</button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="gq-field">
                    <label>Thinking time</label>
                    <div className="gq-chips" role="radiogroup" aria-label="Thinking time">
                      {([[16, "Quick"], [32, "Normal"], [64, "Deep"]] as const).map(([v, l]) => (
                        <button key={v} type="button" role="radio" aria-checked={setup.sims === v} className={`gq-chip ${setup.sims === v ? "gq-on" : ""}`} onClick={() => choose({ sims: v })} title={`${v} simulations per move`}>{l}</button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {setup.opp === "meruem" && (
                <p className="gq-note">
                  {meta ? <>Model: <b>{meta.label}</b> · {(meta.params / 1e6).toFixed(1)}M parameters. </> : null}
                  Meruem runs entirely in your browser: a small transformer guides a tree search. It started learning very recently, so expect a beginner.
                </p>
              )}
            </>
          )}

          <div className="gq-startrow">
            <button type="button" className="gq-primary" onClick={() => start()} disabled={meruemBlocked}>
              <IconPlay /> Start game
            </button>
            <button type="button" className="gq-link" onClick={() => setShowHelp(true)}><IconBook /> New to Gungi? How to play</button>
          </div>
        </div>
        <div className="gq-lobby-preview" aria-hidden>
          <Board board={preview.board} coords={false} label="Starting position" overlay={setup.rules === "advanced" ? (
            <div className="gq-preview-note"><b>You build your own army</b><span>In Advanced rules the board starts empty. Both players place their pieces in their own three rows, then the battle begins.</span></div>
          ) : undefined} />
          <p className="gq-caption">{setup.rules === "beginner" ? "The Beginner setup. White (light pieces) starts at the bottom and moves first." : "Advanced: the board starts empty."}</p>
        </div>
        {showHelp && <HowTo onClose={() => setShowHelp(false)} onOpenRules={onOpenRules} />}
      </div>
    );
  }

  // ---------- game
  const topSide = viewerWhite ? 1 : 0, bottomSide = 1 - topSide;
  const endTitle = result ? (result.winner === -1 ? "Draw" : setup.opp === "pvp" ? `${SIDE_NAME[result.winner]} wins` : human[result.winner] ? "You win!" : `${BOT_NAME[setup.opp]} wins`) : "";
  const endReason = result ? (result.reason === "nomoves" ? `${sideLabel(1 - (result.winner as number))} ${RESULT_TEXT.nomoves}` : RESULT_TEXT[result.reason as keyof typeof RESULT_TEXT]) : "";

  return (
    <div className="gq-play">
      <div className="gq-boardcol">
        {handBar(topSide, "top")}
        <div className="gq-boardstage">
          <Board board={g.board} viewerWhite={viewerWhite} marks={marks} selected={sel?.kind === "sq" ? sel.sq : null} lastMove={lastMove} animId={tick}
            danger={danger} onSquare={onSquare} interactive={humanTurn && !thinking} popover={popover} onClosePopover={() => setPopover(null)}
            overlay={showEnd && result ? (
              <div className="gq-end" role="dialog" aria-label="Game over">
                <div className="gq-endcard">
                  <span className={`gq-seal ${result.winner === -1 ? "gq-seal-draw" : ""}`} aria-hidden>{result.winner === -1 ? "和" : "勝"}</span>
                  <h3>{endTitle}</h3>
                  <p>{endReason}</p>
                  <div className="gq-endbtns">
                    <button type="button" className="gq-primary" onClick={() => start()}><IconPlay /> Play again</button>
                    <button type="button" className="gq-ghost" onClick={() => setScreen("lobby")}>Change mode</button>
                    <button type="button" className="gq-link" onClick={() => setShowEnd(false)}>Look at the board</button>
                  </div>
                </div>
              </div>
            ) : undefined} />
        </div>
        {handBar(bottomSide, "bottom")}
      </div>

      <aside className="gq-side">
        <div className={`gq-status ${danger !== null && humanTurn ? "gq-status-danger" : ""}`} aria-live="polite">
          <span className={`gq-sidechip ${g.turn === 0 ? "gq-w" : "gq-b"}`} aria-hidden />
          <div>
            <b>{status}</b>
            {thinking && thinking.total > 0 && !thinking.loading && (
              <span className="gq-progress"><span style={{ width: `${(100 * thinking.done) / thinking.total}%` }} /></span>
            )}
            {!thinking && danger !== null && humanTurn && <small>Your Marshal is under attack. Only safe moves are shown.</small>}
            {!thinking && !danger && humanTurn && !g.draft && !sel && entries.length < 2 && <small>Tap one of your pieces to see where it can go.</small>}
            {!thinking && humanTurn && g.draft && <small>Your three home rows are shaded. Pieces you keep in hand can be dropped later.</small>}
            {botError && <small className="gq-err">The bot stopped: {botError}</small>}
          </div>
        </div>

        {g.draft && humanTurn && (
          <div className="gq-draftbar">
            <button type="button" className="gq-primary gq-small" disabled={!legal.some((m) => m.k === "done")} onClick={() => play({ k: "done" })}><IconCheck /> Ready</button>
            <button type="button" className="gq-ghost gq-small" onClick={() => setAutoDraft(true)} disabled={autoDraft}><IconSpark /> {setup.opp === "pvp" ? "Auto-place both armies" : "Auto-place my army"}</button>
          </div>
        )}

        {selInfo}

        <div className="gq-controls">
          <button type="button" className="gq-tool" onClick={undo} disabled={!g.stack.length || (setup.opp !== "pvp" && !g.stack.some((s) => human[s.turn]))} title="Undo"><IconUndo /><span>Undo</span></button>
          <button type="button" className="gq-tool" onClick={() => setViewerWhite((v) => !v)} title="Flip the board"><IconFlip /><span>Flip</span></button>
          <button type="button" className="gq-tool" onClick={() => setShowHelp(true)} title="How to play"><IconBook /><span>Rules</span></button>
          <button type="button" className="gq-tool" onClick={() => { bot.current?.cancel(); setScreen("lobby"); }} title="Back to the menu"><IconHome /><span>Menu</span></button>
        </div>

        <div className="gq-history">
          <div className="gq-history-head"><b>Moves</b><span className="gq-muted">{setup.rules === "beginner" || g.mode === "beginner" ? "Beginner" : "Advanced"}{setup.opp === "classic" ? ` · ${LEVELS[setup.level].label}` : ""}</span></div>
          {entries.length === 0 ? <p className="gq-muted gq-history-empty">No moves yet. {sideLabel(g.turn) === "You" ? "Your turn!" : ""}</p> : (
            <ol ref={histRef}>
              {entries.map((e, i) => (
                <li key={i} className={e.draft ? "gq-h-draft" : ""}>
                  <span className="gq-hn">{i + 1}</span>
                  <span className={`gq-sidechip gq-tiny ${e.side === 0 ? "gq-w" : "gq-b"}`} aria-hidden />
                  <span className="gq-ht" title={e.title}>{e.text}</span>
                </li>
              ))}
            </ol>
          )}
          {lastInfo && <p className="gq-muted gq-botinfo">{BOT_NAME[setup.opp]}: {lastInfo}</p>}
        </div>
      </aside>
      {showHelp && <HowTo onClose={() => setShowHelp(false)} onOpenRules={onOpenRules} />}
    </div>
  );
}

/** short "how to play" overlay */
export function HowTo({ onClose, onOpenRules }: { onClose: () => void; onOpenRules?: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const steps: [string, string, string][] = [
    ["帥", "Capture the enemy Marshal", "That is the whole goal. Protect yours: the game never lets you leave it open to capture."],
    ["侍", "Move one piece per turn", "Tap a piece: the dots show where it can go. Each piece has its own pattern."],
    ["兵", "Or drop a piece from your hand", "Tap a piece in your hand, then a square in your own half of the board."],
    ["砦", "Build towers", "Land on a piece to stack on top. Higher pieces move farther. The number on a tower is its height."],
    ["大", "Capture", "Land on an enemy tower that is not taller than your piece: every enemy piece in it is removed."],
  ];
  return (
    <div className="gq-modal" role="dialog" aria-modal="true" aria-label="How to play" onClick={onClose}>
      <div className="gq-modalcard" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="gq-x" onClick={onClose} aria-label="Close"><IconClose /></button>
        <h3>How to play, in one minute</h3>
        <ol className="gq-howto">
          {steps.map(([k, t, s]) => (
            <li key={t}><span className="gq-disc gq-w gq-up gq-howdisc"><span className="gq-kanji">{k}</span></span><div><b>{t}</b><p>{s}</p></div></li>
          ))}
        </ol>
        <div className="gq-modalbtns">
          {onOpenRules && <button type="button" className="gq-primary" onClick={() => { onClose(); onOpenRules(); }}><IconBook /> Full visual rules</button>}
          <button type="button" className="gq-ghost" onClick={onClose}>Got it</button>
        </div>
      </div>
    </div>
  );
}
