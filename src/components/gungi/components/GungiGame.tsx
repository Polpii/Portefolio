"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Game, moveStr, parseMove, type ModeName, type Move } from "../engine/game";
import { PIECE_ORDER, PIECES, SIDE_NAME, sqName } from "../engine/pieces";
import { BotClient } from "../ai/botClient";
import { draftMove, LEVELS, type Level } from "../ai/classic";
import { Board, type Mark, type PopOption } from "./Board";
import { Disc } from "./Tower";
import { explorer } from "./diagrams";
import { PieceIcon } from "./pieceIcons";
import { useSettings } from "./settings";
import { IconBook, IconBrain, IconCheck, IconChip, IconFlip, IconFriends, IconGear, IconHome, IconPlay, IconSpark, IconUndo, IconUser } from "./icons";

type Opp = "pvp" | "meruem" | "classic";
type Rules = "beginner" | "advanced";
interface Setup { opp: Opp; rules: Rules; side: 0 | 1 | "random"; level: Level; sims: number }
interface Entry { side: number; type: number; text: string; draft: boolean }
interface ModelMeta { name: string; label: string; modes: string[]; params: number; files: Record<string, string>; default?: string }

export interface GungiGameProps {
  /** where the static files live (models/, ort/); default "/gungi" */
  assetBase?: string;
  /** called when the player asks for the rules (e.g. switch to the Learn tab) */
  onOpenRules?: () => void;
}

const BOT_NAME: Record<Opp, string> = { pvp: "", meruem: "Meruem", classic: "Classic bot" };

/** move-list text, by piece name: "Soldier e3 → e4", "Samurai d4 × d5", "Soldier drop e3" */
function describe(g: Game, m: Move): { type: number; text: string } {
  if (m.k === "done") return { type: 0, text: "Ready" };
  if (m.k === "d") {
    const n = PIECES[m.type].name;
    return { type: m.type, text: g.draft ? `${n} ${sqName(m.to)}` : `${n} drop ${sqName(m.to)}${m.betray ? " · betray" : ""}` };
  }
  const t = g.board[m.from], type = Math.abs(t[t.length - 1]);
  const onto = g.board[m.to].length > 0;
  const tail = m.mode === 3 ? " · betray" : m.mode !== 1 && onto ? " · stack" : "";
  return { type, text: `${PIECES[type].name} ${sqName(m.from)} ${m.mode === 1 ? "×" : "→"} ${sqName(m.to)}${tail}` };
}

function optionFor(m: Move, g: Game): { label: string; sub: string; tone: PopOption["tone"] } {
  if (m.k === "d") return m.betray
    ? { label: "Drop and betray", sub: "Enemy pieces below switch to your side", tone: "bet" }
    : { label: "Drop", sub: "Place it on top", tone: "mv" };
  if (m.k === "m" && m.mode === 1) return { label: "Capture", sub: "Remove the enemy pieces", tone: "cap" };
  if (m.k === "m" && m.mode === 2) return { label: "Stack", sub: "Sit on top; the enemy stays below", tone: "stk" };
  if (m.k === "m" && m.mode === 3) return { label: "Betray", sub: "Stack and turn the enemy pieces", tone: "bet" };
  return { label: m.k === "m" && g.board[m.to].length ? "Stack" : "Move", sub: "Climb on top of your piece", tone: "stk" };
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
  repetition: "The same position came up four times.",
  maxply: "400 moves without a winner.",
  bare: "Only the two Marshals are left.",
} as const;

function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; label: ReactNode; disabled?: boolean; title?: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="gq-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={value === o.v} disabled={o.disabled} title={o.title}
          className={value === o.v ? "gq-on" : ""} onClick={() => onChange(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

/** symbol + name + count, as shown in the hands */
function HandChip({ side, type, count, selected, usable, locked, onClick }: { side: number; type: number; count: number; selected: boolean; usable: boolean; locked: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`gq-hchip ${selected ? "gq-sel" : ""} ${usable ? "gq-usable" : ""} ${locked ? "gq-locked" : ""}`} disabled={!usable}
      onClick={onClick} title={`${PIECES[type].name}: ${PIECES[type].short}`} aria-label={`${PIECES[type].name}, ${count} in hand`} aria-pressed={selected}>
      <Disc piece={side === 0 ? type : -type} label={false} />
      <span className="gq-hname">{PIECES[type].name}</span>
      {count > 1 && <span className="gq-hcount">×{count}</span>}
    </button>
  );
}

export function GungiGame({ assetBase = "/gungi", onOpenRules }: GungiGameProps) {
  const settings = useSettings();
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
  const [showSettings, setShowSettings] = useState(false);
  const [autoDraft, setAutoDraft] = useState(false);
  const [meta, setMeta] = useState<ModelMeta | null>(null);
  const bot = useRef<BotClient | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const g = gRef.current;
  const legal = useMemo(() => g.moves(), [tick, g]);
  const result = useMemo(() => {
    const r = g.result();
    if (r === null) return null;
    const winner = g.winner !== null ? g.winner : r === 0 ? -1 : r === 1 ? g.turn : 1 - g.turn;
    return { winner, reason: g.endReason() ?? "marshal" };
  }, [tick, g]);
  const lastMove = useMemo(() => g.stack[g.stack.length - 1]?.m ?? null, [tick, g]);
  const danger = useMemo(() => (g.draft || result ? null : g.attacked(g.turn) ? g.marshalSq(g.turn) : null), [tick, g, result]);
  const humanTurn = !result && human[g.turn];

  // model metadata (swappable model: public/gungi/models/meruem.json)
  useEffect(() => {
    let dead = false;
    fetch(`${assetBase}/models/meruem.json`).then((r) => (r.ok ? r.json() : null)).then((m) => { if (!dead) setMeta(m); }).catch(() => setMeta(null));
    return () => { dead = true; };
  }, [assetBase]);
  const meruemModes = meta?.modes ?? ["beginner"];

  useEffect(() => () => bot.current?.dispose(), []);
  const modelFile = meta?.files?.[meta.default ?? "int8"] ?? meta?.files?.int8 ?? "meruem.int8.onnx";
  const modelSpec = useMemo(() => ({ url: `${assetBase}/models/${modelFile}`, wasmBase: `${assetBase}/ort/` }), [assetBase, modelFile]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setSel(null); setPopover(null); setShowSettings(false); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const play = useCallback((m: Move) => {
    const gg = gRef.current;
    const d = describe(gg, m);
    const draft = gg.draft, side = gg.turn;
    gg.push(m);
    setEntries((e) => [...e, { side, type: d.type, text: d.text, draft }]);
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
      if (!gRef.current.moves().some((x) => moveStr(x) === a.move)) throw new Error("the bot proposed an illegal move");
      setThinking(null);
      play(parseMove(a.move));
    }).catch((err: Error) => {
      if (!alive || err.message === "cancelled") return;
      setThinking(null);
      setBotError(err.message);
    });
    return () => { alive = false; };
  }, [tick, screen, result, human, setup.opp, setup.level, setup.sims, modelSpec, play, g]);

  // automatic placement for the human during the setup phase
  useEffect(() => {
    if (screen !== "play" || !autoDraft || !g.draft || !human[g.turn] || result) return;
    const id = setTimeout(() => play(draftMove(g)), 90);
    return () => clearTimeout(id);
  }, [tick, autoDraft, screen, human, result, play, g]);

  useEffect(() => { if (result) { const id = setTimeout(() => setShowEnd(true), 650); return () => clearTimeout(id); } setShowEnd(false); }, [result]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [entries.length]);

  const start = (s: Setup = setup) => {
    bot.current?.cancel();
    const rules: ModeName = s.opp === "meruem" && !meruemModes.includes(s.rules) ? "beginner" : s.rules;
    gRef.current = new Game(rules);
    const side = s.side === "random" ? (Math.random() < 0.5 ? 0 : 1) : s.side;
    setHuman(s.opp === "pvp" ? [true, true] : [side === 0, side === 1]);
    setViewerWhite(s.opp === "pvp" ? true : side === 0);
    setEntries([]); setSel(null); setPopover(null); setThinking(null); setBotError(null); setShowEnd(false); setAutoDraft(false);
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
    else do { gg.pop(); n++; } while (gg.stack.length && !human[gg.turn]); // back to the human's previous turn
    setEntries((e) => e.slice(0, e.length - n));
    setSel(null); setPopover(null); setShowEnd(false); setAutoDraft(false);
    setTick((t) => t + 1);
  };

  // ---------- clicks
  const onSquare = (sq: number) => {
    if (!humanTurn || thinking) return;
    setPopover(null);
    const gg = gRef.current;
    const cand = sel ? legal.filter((m) => m.k !== "done" && m.to === sq && (sel.kind === "sq" ? m.k === "m" && m.from === sel.sq : m.k === "d" && m.type === sel.type)) : [];
    if (cand.length === 1) { play(cand[0]); return; }
    if (cand.length > 1) { setPopover({ sq, options: cand.map((m) => ({ ...optionFor(m, gg), pick: () => play(m) })) }); return; }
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

  const sideLabel = (side: number) => (setup.opp === "pvp" ? SIDE_NAME[side] : human[side] ? "You" : BOT_NAME[setup.opp]);
  const close = () => setShowSettings(false);

  // ---------- lobby
  if (screen === "lobby") {
    const preview = new Game(setup.rules);
    const choose = (p: Partial<Setup>) => setSetup((s) => ({ ...s, ...p }));
    const opps: [Opp, ReactNode, string, string][] = [
      ["classic", <IconChip key="i" />, "Classic bot", "Alpha-beta search, 3 levels"],
      ["meruem", <IconBrain key="i" />, "Meruem", "Our self-taught neural network"],
      ["pvp", <IconFriends key="i" />, "Friend", "Two players, one screen"],
    ];
    return (
      <div className="gq-lobby">
        <div className="gq-lobby-board">
          <Board board={preview.board} coords={false} label="Starting position" overlay={setup.rules === "advanced" ? (
            <div className="gq-preview-note"><b>Empty board</b><span>Both players place their army first.</span></div>
          ) : undefined} />
        </div>
        <div className="gq-panel gq-newgame">
          <h3>New game</h3>
          <div className="gq-opps" role="radiogroup" aria-label="Opponent">
            {opps.map(([id, icon, title, sub]) => (
              <button key={id} type="button" role="radio" aria-checked={setup.opp === id} className={`gq-opp ${setup.opp === id ? "gq-on" : ""}`}
                onClick={() => choose({ opp: id, rules: id === "meruem" && !meruemModes.includes(setup.rules) ? "beginner" : setup.rules })}>
                <span className="gq-opp-icon">{icon}</span>
                <span><b>{title}</b><small>{sub}</small></span>
              </button>
            ))}
          </div>
          <div className="gq-field">
            <label>Rules</label>
            <Seg label="Rules" value={setup.rules} onChange={(r) => choose({ rules: r })} options={[
              { v: "beginner", label: "Beginner" },
              { v: "advanced", label: "Advanced", disabled: setup.opp === "meruem" && !meruemModes.includes("advanced"), title: setup.opp === "meruem" ? "Meruem has only learned the Beginner rules so far" : undefined },
            ]} />
            <small className="gq-hint">{setup.rules === "beginner" ? "Ready-made setup, towers of 2." : "Place your own army, towers of 3."}</small>
          </div>
          {setup.opp !== "pvp" && (
            <div className="gq-field">
              <label>Play as</label>
              <Seg label="Play as" value={setup.side} onChange={(v) => choose({ side: v })} options={[
                { v: 0, label: <><span className="gq-sidedot gq-w" />White</> }, { v: 1, label: <><span className="gq-sidedot gq-b" />Black</> }, { v: "random", label: "Random" },
              ]} />
            </div>
          )}
          {setup.opp === "classic" && (
            <div className="gq-field">
              <label>Level</label>
              <Seg label="Level" value={setup.level} onChange={(v) => choose({ level: v })} options={(Object.keys(LEVELS) as Level[]).map((l) => ({ v: l, label: LEVELS[l].label, title: LEVELS[l].blurb }))} />
            </div>
          )}
          {setup.opp === "meruem" && (
            <div className="gq-field">
              <label>Thinking</label>
              <Seg label="Thinking" value={setup.sims} onChange={(v) => choose({ sims: v })} options={[{ v: 16, label: "Quick" }, { v: 32, label: "Normal" }, { v: 64, label: "Deep" }]} />
              <small className="gq-hint">{meta ? `${meta.label}. ` : ""}Runs in your browser. Still learning.</small>
            </div>
          )}
          <button type="button" className="gq-primary gq-big" onClick={() => start()}><IconPlay /> Play</button>
          {onOpenRules && <button type="button" className="gq-textbtn" onClick={onOpenRules}><IconBook /> New to Gungi? Learn it in 2 minutes</button>}
        </div>
      </div>
    );
  }

  // ---------- game
  const topSide = viewerWhite ? 1 : 0, bottomSide = 1 - topSide;
  const endTitle = result ? (result.winner === -1 ? "Draw" : setup.opp === "pvp" ? `${SIDE_NAME[result.winner]} wins` : human[result.winner] ? "You won" : `${BOT_NAME[setup.opp]} won`) : "";
  const endReason = result ? (result.reason === "nomoves" ? `${sideLabel(1 - (result.winner as number))} ${RESULT_TEXT.nomoves}` : RESULT_TEXT[result.reason as keyof typeof RESULT_TEXT]) : "";

  const bar = (side: number) => {
    const active = !result && g.turn === side;
    const botThinking = active && !!thinking && !human[side];
    return (
      <div className={`gq-bar ${active ? "gq-active" : ""}`}>
        <span className={`gq-avatar ${side === 0 ? "gq-w" : "gq-b"}`} aria-hidden>
          {setup.opp !== "pvp" && !human[side] ? (setup.opp === "meruem" ? <IconBrain /> : <IconChip />) : <IconUser />}
        </span>
        <span className="gq-barname">{sideLabel(side)}</span>
        {sideLabel(side) !== SIDE_NAME[side] && <span className="gq-barsub">{SIDE_NAME[side]}</span>}
        {active && <span className="gq-turn">{botThinking ? <><span className="gq-dots"><i /><i /><i /></span>{thinking?.loading ? "loading" : "thinking"}</> : g.draft ? "setting up" : "to move"}</span>}
      </div>
    );
  };

  const hand = (side: number) => {
    const items = PIECE_ORDER.filter((k) => g.hand[side][k] > 0);
    const active = !result && g.turn === side;
    const canClick = active && humanTurn && !thinking;
    return (
      <section className={`gq-panel gq-handcard ${side === bottomSide ? "gq-mine" : "gq-theirs"} ${canClick ? "gq-live" : ""}`} aria-label={`${sideLabel(side)}'s hand`}>
        <div className="gq-cardhead"><span className={`gq-sidedot ${side === 0 ? "gq-w" : "gq-b"}`} />{sideLabel(side) === "You" ? "Your hand" : `${sideLabel(side)}'s hand`}</div>
        {items.length === 0 ? <p className="gq-muted gq-small">{g.draft ? "Everything is placed." : "Empty."}</p> : (
          <div className="gq-hand">
            {items.map((k) => {
              const usable = canClick && legal.some((m) => m.k === "d" && m.type === k);
              return <HandChip key={k} side={side} type={k} count={g.hand[side][k]} selected={sel?.kind === "hand" && sel.type === k && active} usable={usable} locked={!usable && canClick} onClick={() => onHand(side, k)} />;
            })}
          </div>
        )}
      </section>
    );
  };

  // the selected piece: name, tier, and its moves on a small board
  const info = (() => {
    let type = 0, tier = 1, side = g.turn;
    if (sel?.kind === "sq") { const t = g.board[sel.sq]; const q = t[t.length - 1]; type = Math.abs(q); tier = t.length; side = q > 0 ? 0 : 1; }
    else if (sel?.kind === "hand") type = sel.type;
    if (!type) return (
      <section className="gq-panel gq-infocard gq-empty">
        <p>{result ? "Game over." : g.draft ? (humanTurn ? (g.placed[g.turn] === 0 ? "Pick your Marshal below, then a shaded square." : "Pick a piece from your hand, then a shaded square.") : "Your opponent is placing pieces.") : humanTurn ? "Tap one of your pieces to see where it can go." : "Waiting for your opponent."}</p>
      </section>
    );
    const ex = explorer(type, Math.min(3, tier), side);
    return (
      <section className="gq-panel gq-infocard" aria-live="polite">
        <div className="gq-infohead">
          <span className="gq-infotoken"><Disc piece={side === 0 ? type : -type} label={false} /></span>
          <div>
            <b>{PIECES[type].name}</b>
            <small>{sel?.kind === "hand" ? "In your hand" : tier > 1 ? `Tier ${tier}: moves ${tier - 1} farther` : "Tier 1"}</small>
          </div>
        </div>
        <div className="gq-infobody">
          <Board board={ex.board} marks={ex.marks} crop={ex.crop} viewerWhite={viewerWhite} size="mini" coords={false} label={`${PIECES[type].name} moves`} />
          <p>{PIECES[type].short}</p>
        </div>
      </section>
    );
  })();

  const play2 = entries.filter((e) => !e.draft);
  const setupN = entries.length - play2.length;
  const rows: [Entry | undefined, Entry | undefined][] = [];
  for (let i = 0; i < play2.length; i += 2) rows.push([play2[i], play2[i + 1]]);
  const cellOf = (e?: Entry) => e ? <span className="gq-mv">{e.type ? <PieceIcon type={e.type} className={`gq-mvicon ${e.side === 0 ? "gq-w" : "gq-b"}`} /> : null}{e.text}</span> : <span />;

  const status = (() => {
    if (thinking) return thinking.loading ? `Loading ${BOT_NAME[setup.opp]}…` : `${BOT_NAME[setup.opp]} is thinking`;
    if (result) return endTitle;
    const who = sideLabel(g.turn);
    if (g.draft) return who === "You" ? (g.placed[g.turn] === 0 ? "Place your Marshal" : "Place your army") : `${who} is placing`;
    return who === "You" ? "Your move" : `${who} to move`;
  })();

  return (
    <div className="gq-play">
      <div className="gq-boardcol">
        {bar(topSide)}
        <div className="gq-boardstage">
          <Board board={g.board} viewerWhite={viewerWhite} marks={marks} selected={sel?.kind === "sq" ? sel.sq : null} lastMove={lastMove} animId={tick}
            danger={danger} onSquare={onSquare} interactive={humanTurn && !thinking} popover={popover} onClosePopover={() => setPopover(null)}
            overlay={showEnd && result ? (
              <div className="gq-end" role="dialog" aria-label="Game over">
                <div className="gq-endcard">
                  <span className="gq-seal gq-seal-lg" aria-hidden>{result.winner === -1 ? "和" : "勝"}</span>
                  <h3>{endTitle}</h3>
                  <p>{endReason}</p>
                  <div className="gq-endbtns">
                    <button type="button" className="gq-primary" onClick={() => start()}><IconPlay /> Rematch</button>
                    <button type="button" className="gq-ghost" onClick={() => setScreen("lobby")}>New game</button>
                    <button type="button" className="gq-textbtn" onClick={() => setShowEnd(false)}>View board</button>
                  </div>
                </div>
              </div>
            ) : undefined} />
        </div>
        {bar(bottomSide)}
      </div>

      <aside className="gq-side">
        <section className={`gq-panel gq-status ${danger !== null && humanTurn ? "gq-alert" : ""}`} aria-live="polite">
          <div className="gq-statusline">
            {!result && <span className={`gq-sidedot ${g.turn === 0 ? "gq-w" : "gq-b"}`} aria-hidden />}
            <b>{status}</b>
            <span className="gq-mode">{g.mode === "beginner" ? "Beginner" : "Advanced"}{setup.opp === "classic" ? ` · ${LEVELS[setup.level].label}` : ""}</span>
          </div>
          {thinking && thinking.total > 0 && !thinking.loading && <span className="gq-progress"><span style={{ width: `${(100 * thinking.done) / thinking.total}%` }} /></span>}
          {!thinking && danger !== null && humanTurn && <small>Your Marshal is under attack.</small>}
          {botError && <small className="gq-err">The bot stopped: {botError}</small>}
          {g.draft && humanTurn && (
            <div className="gq-draftbtns">
              <button type="button" className="gq-primary gq-sm" disabled={!legal.some((m) => m.k === "done")} onClick={() => play({ k: "done" })}><IconCheck /> Ready</button>
              <button type="button" className="gq-ghost gq-sm" onClick={() => setAutoDraft(true)} disabled={autoDraft}><IconSpark /> Auto-place</button>
            </div>
          )}
        </section>

        {hand(topSide)}
        {info}
        {hand(bottomSide)}

        <section className="gq-panel gq-moves">
          <div className="gq-cardhead">Moves</div>
          <div className="gq-movelist" ref={listRef}>
            {setupN > 0 && <div className="gq-setuprow">Setup · {setupN} placement{setupN > 1 ? "s" : ""}</div>}
            {rows.length === 0 && setupN === 0 && <p className="gq-muted gq-small">No moves yet.</p>}
            {rows.map(([a, b], i) => (
              <div key={i} className={`gq-mvrow ${i % 2 ? "gq-odd" : ""}`}>
                <span className="gq-mvn">{i + 1}.</span>{cellOf(a)}{cellOf(b)}
              </div>
            ))}
          </div>
          <div className="gq-tools">
            <button type="button" className="gq-tool" onClick={undo} disabled={!g.stack.length || (setup.opp !== "pvp" && !g.stack.some((s) => human[s.turn]))} title="Undo" aria-label="Undo"><IconUndo /></button>
            <button type="button" className="gq-tool" onClick={() => setViewerWhite((v) => !v)} title="Flip board" aria-label="Flip board"><IconFlip /></button>
            <div className="gq-settingswrap">
              <button type="button" className={`gq-tool ${showSettings ? "gq-on" : ""}`} onClick={() => setShowSettings((v) => !v)} title="Settings" aria-label="Settings" aria-expanded={showSettings}><IconGear /></button>
              {showSettings && (
                <div className="gq-settings" role="dialog" aria-label="Settings">
                  <label>Pieces</label>
                  <Seg label="Pieces" value={settings.pieces} onChange={(v) => settings.setPieces(v)} options={[{ v: "symbols", label: "Symbols" }, { v: "kanji", label: "Kanji" }]} />
                  <label>Names on pieces</label>
                  <Seg label="Names on pieces" value={settings.labels ? "on" : "off"} onChange={(v) => settings.setLabels(v === "on")} options={[{ v: "on", label: "Show" }, { v: "off", label: "Hide" }]} />
                  <button type="button" className="gq-textbtn" onClick={close}>Close</button>
                </div>
              )}
            </div>
            {onOpenRules && <button type="button" className="gq-tool" onClick={onOpenRules} title="Rules" aria-label="Rules"><IconBook /></button>}
            <button type="button" className="gq-tool gq-tool-wide" onClick={() => { bot.current?.cancel(); setScreen("lobby"); }} title="New game"><IconHome /><span>New game</span></button>
          </div>
        </section>
      </aside>
    </div>
  );
}
