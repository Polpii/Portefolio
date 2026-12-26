"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Game, INF, JUMPS, MARSHAL, RAYS, moveStr, parseMove, type ModeName, type Move, type Undo } from "../engine/game";
import { PIECE_ORDER, PIECES, SIDE_NAME, sqName } from "../engine/pieces";
import { BotClient } from "../ai/botClient";
import { draftMove, LEVELS, type Level } from "../ai/classic";
import { Board, LockGlyph, MarkBadge, type Mark, type PopOption, type Popover } from "./Board";
import { Disc } from "./Tower";
import { explorer } from "./diagrams";
import { PieceIcon } from "./pieceIcons";
import { useSettings } from "./settings";
import { tierLine, tierNote } from "./tierText";
import { IconBook, IconBrain, IconCheck, IconChip, IconCrown, IconFlip, IconFriends, IconGear, IconHelp, IconPlay, IconPlus, IconSpark, IconUndo, IconUser } from "./icons";

type Opp = "pvp" | "meruem" | "classic";
type Rules = "beginner" | "advanced";
interface Setup { opp: Opp; rules: Rules; side: 0 | 1 | "random"; level: Level; sims: number }
interface Entry { side: number; type: number; text: string; sqs: string; draft: boolean }
interface ModelMeta { name: string; label: string; modes: string[]; params: number; files: Record<string, string>; default?: string }
type Sel =
  | { kind: "sq"; sq: number } // your piece, ready to move
  | { kind: "peek"; sq: number } // any tower, looked at only (enemy, not your turn, or no legal move)
  | { kind: "hand"; type: number } // a hand piece, ready to place
  | { kind: "handinfo"; side: number; type: number }; // a hand piece that cannot be placed now

export interface GungiGameProps {
  /** where the static files live (models/, ort/); default "/gungi" */
  assetBase?: string;
  /** called when the player asks for the rules (e.g. switch to the Learn tab); a piece type and tier open that piece's card */
  onOpenRules?: (piece?: number, tier?: number) => void;
  /** change this number to start a Beginner game against the Classic bot (Easy) at once, e.g. from the Learn tab */
  quickStart?: number;
  /** told whether a game is in progress (used by the Learn tab's "Back to your game") */
  onGameState?: (inProgress: boolean) => void;
  /** told which screen is shown (the app header shows "New game" while a game screen is open) */
  onScreenChange?: (screen: "lobby" | "play") => void;
  /** change this number to open the "Start a new game?" sheet (from a "New game" button outside the component).
   *  When this prop is given, the game's own tool row has no New game button. */
  newGameReq?: number;
}

const BOT_NAME: Record<Opp, string> = { pvp: "", meruem: "Meruem", classic: "Classic bot" };
const DEFAULT_SETUP: Setup = { opp: "classic", rules: "beginner", side: 0, level: "easy", sims: 32 };
const owner = (q: number) => (q > 0 ? 0 : 1);
const nameOf = (q: number) => PIECES[Math.abs(q)].name;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const isPhone = () => typeof window !== "undefined" && window.innerWidth <= 560;
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** move-list text: the piece name first, the squares apart ("Soldier" + "e3 → e4") */
function describe(g: Game, m: Move): { type: number; text: string; sqs: string } {
  if (m.k === "done") return { type: 0, text: "Ready", sqs: "" };
  const dt = g.board[m.to], side = g.turn;
  const enemy = dt.filter((q) => owner(q) !== side);
  const what = enemy.length === 1 ? nameOf(enemy[0]) : `${enemy.length} pieces`;
  if (m.k === "d") {
    const n = PIECES[m.type].name;
    if (g.draft) return { type: m.type, text: n, sqs: sqName(m.to) };
    return { type: m.type, text: `${n} placed${m.betray ? ` · betray (${what})` : dt.length ? " · tower" : ""}`, sqs: sqName(m.to) };
  }
  const t = g.board[m.from], type = Math.abs(t[t.length - 1]);
  const tail = m.mode === 1 ? ` takes ${what}` : m.mode === 3 ? ` · betray (${what})` : dt.length ? " · tower" : "";
  return { type, text: `${PIECES[type].name}${tail}`, sqs: `${sqName(m.from)} ${m.mode === 1 ? "×" : "→"} ${sqName(m.to)}` };
}

/** what the board shows for a target square */
function targetMarks(g: Game, m: Move): Mark {
  if (m.k === "d") return m.betray ? "betray" : g.board[m.to].length ? "stack" : "drop";
  if (m.k !== "m") return "move";
  if (m.mode === 1) return "capture";
  if (m.mode === 3) return "betray";
  if (m.mode === 2 || g.board[m.to].length) return "stack";
  // a jump (Cannon, Archer, Musketeer): drawn as a diamond
  const t = g.board[m.from], p = Math.abs(t[t.length - 1]), f = owner(t[t.length - 1]) === 0 ? 1 : -1;
  const dx = (m.to % 9) - (m.from % 9), dy = (((m.to / 9) | 0) - ((m.from / 9) | 0)) * f;
  if ((JUMPS[p] ?? []).some(([jx, jy, lo]) => jx === dx && jy === dy && t.length >= lo)) return "jump";
  return "move";
}

/** occupied squares the piece on `sq` reaches: the end of each ray and each open jump (same walk as the engine's pseudo()) */
function reached(g: Game, sq: number): number[] {
  const B = g.board, tw = B[sq];
  if (!tw.length) return [];
  const side = owner(tw[tw.length - 1]), p = Math.abs(tw[tw.length - 1]), t = tw.length, f = side === 0 ? 1 : -1;
  const x = sq % 9, y = (sq / 9) | 0, out: number[] = [];
  for (const [[dx, dy], b] of RAYS[p]) {
    const rng = b === INF ? INF : b + t - 1;
    for (let k = 1; k <= rng; k++) {
      const nx = x + dx * k, ny = y + dy * f * k;
      if (nx < 0 || nx > 8 || ny < 0 || ny > 8) break;
      if (B[ny * 9 + nx].length) { out.push(ny * 9 + nx); break; }
    }
  }
  for (const [dx, dy, lo, cross] of JUMPS[p] ?? []) {
    if (t < lo) continue;
    const nx = x + dx, ny = y + dy * f;
    if (nx < 0 || nx > 8 || ny < 0 || ny > 8) continue;
    if (B[ny * 9 + nx].length && cross.every(([cx, cy]) => B[(y + cy * f) * 9 + x + cx].length <= t)) out.push(ny * 9 + nx);
  }
  return out;
}

/** squares the piece on `sq` reaches but cannot take, because the enemy tower there is taller */
function tooTall(g: Game, sq: number): number[] {
  const tw = g.board[sq];
  if (!tw.length) return [];
  const side = owner(tw[tw.length - 1]);
  return reached(g, sq).filter((to) => { const d = g.board[to]; return d.length > tw.length && owner(d[d.length - 1]) !== side; });
}

/** your own pieces the piece on `sq` reaches but may not climb on, with the reason (the engine's canStack, in words) */
function cantClimb(g: Game, sq: number, legal: Move[]): { sq: number; toast: string; line: string }[] {
  const B = g.board, tw = B[sq];
  if (!tw.length) return [];
  const side = owner(tw[tw.length - 1]), p = Math.abs(tw[tw.length - 1]), t = tw.length, max = g.M.max;
  const out: { sq: number; toast: string; line: string }[] = [];
  for (const to of reached(g, sq)) {
    const d = B[to], h = d.length, top = d[h - 1];
    if (!h || owner(top) !== side || legal.some((m) => m.k === "m" && m.from === sq && m.to === to)) continue;
    if (Math.abs(top) === MARSHAL) out.push({ sq: to, toast: "Nothing can stand on a Marshal", line: "your Marshal (nothing can stand on a Marshal)" });
    else if (h + 1 > max) out.push({ sq: to, toast: `This tower is full (${max} high)`, line: `your full tower (${max} high is the most${g.mode === "beginner" ? " in Beginner" : ""})` });
    else if (h > t) out.push({ sq: to, toast: `Too tall: your ${PIECES[p].name} must be at least as high`, line: `your taller tower (your ${PIECES[p].name} must stand at least as high)` });
    else if (p === MARSHAL && !g.M.mstack) out.push({ sq: to, toast: "In Beginner the Marshal can't climb onto pieces", line: "your pieces (in Beginner the Marshal can't climb)" });
  }
  return out;
}

/** the rows where `side` may place a piece now (the engine's drop rule, for the explanation) */
function dropRows(g: Game, side: number): [number, number] | null {
  if (g.draft) return side === 0 ? [0, 2] : [6, 8];
  let far = -1;
  for (let sq = 0; sq < 81; sq++) {
    const t = g.board[sq];
    if (t.length && owner(t[t.length - 1]) === side) { const r = (sq / 9) | 0; far = far < 0 ? r : side === 0 ? Math.max(far, r) : Math.min(far, r); }
  }
  if (far < 0) return null;
  return side === 0 ? [0, far] : [far, 8];
}

/** squares of the pieces that attack `side`'s Marshal */
function attackersOf(g: Game, side: number): number[] {
  const ms = g.marshalSq(side);
  if (ms === null) return [];
  const out: number[] = [];
  for (let sq = 0; sq < 81; sq++) { const t = g.board[sq]; if (t.length && owner(t[t.length - 1]) !== side && g.hits(sq, ms, 1 - side)) out.push(sq); }
  return out;
}

/** a move in words, seen from the mover: "1 square forward", "2 squares back-left" */
function stepWords(from: number, to: number, side: number) {
  const f = side === 0 ? 1 : -1;
  const dx = ((to % 9) - (from % 9)) * f, dy = (((to / 9) | 0) - ((from / 9) | 0)) * f;
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  const v = dy > 0 ? "forward" : dy < 0 ? "back" : "", h = dx > 0 ? "right" : dx < 0 ? "left" : "";
  return `${plural(n, "square")} ${v && h ? `${v}-${h}` : v || h}`;
}

const RESULT_TEXT = {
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

/** symbol + name + count, as shown in the hands. A locked chip stays tappable, to say why it is locked. */
function HandChip({ side, type, count, selected, usable, locked, reason, onClick }: { side: number; type: number; count: number; selected: boolean; usable: boolean; locked: boolean; reason?: string; onClick: () => void }) {
  return (
    <button type="button" className={`gq-hchip ${selected ? "gq-sel" : ""} ${usable ? "gq-usable" : ""} ${locked ? "gq-locked" : ""}`}
      aria-disabled={!usable} onClick={onClick} title={locked && reason ? reason : `${PIECES[type].name}: ${PIECES[type].short}`}
      aria-label={`${PIECES[type].name}, ${count} in hand${locked && reason ? `. ${reason}` : ""}`} aria-pressed={selected}>
      <Disc piece={side === 0 ? type : -type} label={false} />
      <span className="gq-hname">{PIECES[type].name}</span>
      {count > 1 && <span className="gq-hcount">×{count}</span>}
    </button>
  );
}

/** a mark sample for the legends: the same dots and badges as on the board */
type SwatchKind = "move" | "jump" | "stack" | "cap" | "both" | "bet";
export const Swatch = ({ k }: { k: SwatchKind }) => (k === "move" || k === "jump"
  ? <span className={`gq-swatch gq-sw-${k}`} aria-hidden />
  : <span className="gq-swbadge" aria-hidden><MarkBadge cap={k === "cap" || k === "both"} stk={k === "stack" || k === "both"} bet={k === "bet"} /></span>);

export function GungiGame({ assetBase = "/gungi", onOpenRules, quickStart = 0, onGameState, onScreenChange, newGameReq }: GungiGameProps) {
  const settings = useSettings();
  const [screen, setScreen] = useState<"lobby" | "play">("lobby");
  const [setup, setSetup] = useState<Setup>(DEFAULT_SETUP);
  const [seen, setSeen] = useState<boolean | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [tips, setTips] = useState(true);
  const [handHint, setHandHint] = useState(true);
  const [gamesPlayed, setGamesPlayed] = useState(0);
  const [human, setHuman] = useState<[boolean, boolean]>([true, true]);
  const gRef = useRef<Game>(new Game("beginner"));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [tick, setTick] = useState(0);
  const [replay, setReplay] = useState(0);
  const [sel, setSel] = useState<Sel | null>(null);
  const [popover, setPopover] = useState<Popover | null>(null);
  const [viewerWhite, setViewerWhite] = useState(true);
  const [thinking, setThinking] = useState<{ done: number; total: number; loading?: boolean } | null>(null);
  const [load, setLoad] = useState<{ loaded: number; total: number; t0: number } | null>(null);
  const [slowLoad, setSlowLoad] = useState(false);
  const [botError, setBotError] = useState<string | null>(null);
  const [showEnd, setShowEnd] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [askNew, setAskNew] = useState(false);
  const [autoDraft, setAutoDraft] = useState<[boolean, boolean]>([false, false]); // "Place the rest for me", per side
  const [meta, setMeta] = useState<ModelMeta | null>(null);
  const [note, setNote] = useState<{ text: string; id: number; warn?: boolean } | null>(null);
  const [nudge, setNudge] = useState<{ sq: number; id: number } | null>(null);
  const [toast, setToast] = useState<{ sq: number; text: string; id: number; piece?: number; ms?: number } | null>(null);
  const [flashSq, setFlashSq] = useState<{ sq: number; id: number } | null>(null);
  const [setupDone, setSetupDone] = useState(false);
  const [movesOpen, setMovesOpen] = useState(false);
  const [otherHandOpen, setOtherHandOpen] = useState(false);
  const [scrollReq, setScrollReq] = useState(0);
  const bot = useRef<BotClient | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const playRef = useRef<HTMLDivElement>(null);
  const lobbyRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sticky = useRef<[number, number]>([0, 0]); // the last hand type each side placed during the setup
  const counted = useRef(false);
  const wasDraft = useRef(false);
  const noteId = useRef(0);
  const lobbyScroll = useRef(false);

  const g = gRef.current;
  const legal = useMemo(() => g.moves(), [tick, g]);
  const result = useMemo(() => {
    const r = g.result();
    if (r === null) return null;
    const winner = g.winner !== null ? g.winner : r === 0 ? -1 : r === 1 ? g.turn : 1 - g.turn;
    return { winner, reason: g.endReason() ?? "marshal" };
  }, [tick, g]);
  const lastUndo: Undo | null = useMemo(() => g.stack[g.stack.length - 1] ?? null, [tick, g]);
  const lastMove = lastUndo?.m ?? null;
  const lastCaptured = useMemo(() => {
    if (!lastUndo || lastUndo.m.k !== "m" || lastUndo.m.mode !== 1) return null;
    return lastUndo.squares[1][1].filter((q) => owner(q) !== lastUndo.turn);
  }, [lastUndo]);
  // the Marshal in danger (kept after a checkmate, so the end of the game explains itself)
  const danger = useMemo(() => {
    if (g.draft) return null;
    if (result && result.reason !== "nomoves") return null;
    return g.attacked(g.turn) ? g.marshalSq(g.turn) : null;
  }, [tick, g, result]);
  const attackers = useMemo(() => (danger === null ? [] : attackersOf(g, g.turn)), [danger, g, tick]);
  const humanTurn = !result && human[g.turn];
  const canAct = humanTurn && !thinking;
  const pvp = setup.opp === "pvp";
  // the last move was made by the other side (the bot, or the other player on this screen): shown strongly
  const oppMove = !!lastUndo && lastUndo.m.k !== "done" && !lastUndo.draft && (pvp || !human[lastUndo.turn]);
  const justPlayed = oppMove && !result && humanTurn && !g.draft;

  const say = useCallback((text: string, warn = false) => setNote({ text, id: ++noteId.current, warn }), []);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 2800); return () => clearTimeout(id); }, [note]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), toast.ms ?? 2200); return () => clearTimeout(id); }, [toast]);
  const boardToast = (sq: number, text: string, ms = 2200, piece?: number) => setToast({ sq, text, id: Date.now(), ms, piece });

  // remembered choices
  useEffect(() => {
    setSeen(!!store.get("gungi.seen"));
    setTips(store.get("gungi.coach") !== "off");
    setHandHint(!store.get("gungi.handHint"));
    setGamesPlayed(Number(store.get("gungi.games") ?? 0));
    try {
      const s = JSON.parse(store.get("gungi.setup") ?? "null");
      if (s && ["pvp", "meruem", "classic"].includes(s.opp)) setSetup({ ...DEFAULT_SETUP, ...s });
    } catch { /* keep the defaults */ }
  }, []);
  const markSeen = () => { if (!seen) { setSeen(true); store.set("gungi.seen", "1"); } };
  const setTipsOn = (on: boolean) => { setTips(on); store.set("gungi.coach", on ? "on" : "off"); };

  // model metadata (swappable model: public/gungi/models/meruem.json)
  useEffect(() => {
    let dead = false;
    fetch(`${assetBase}/models/meruem.json`).then((r) => (r.ok ? r.json() : null)).then((m) => { if (!dead) setMeta(m); }).catch(() => setMeta(null));
    return () => { dead = true; };
  }, [assetBase]);
  const meruemModes = meta?.modes ?? ["beginner"];

  useEffect(() => () => bot.current?.dispose(), []);
  const modelFile = meta?.files?.[meta.default ?? "int8"] ?? meta?.files?.int8 ?? "meruem_g6c41.int8.onnx";
  const modelSpec = useMemo(() => ({ url: `${assetBase}/models/${modelFile}`, wasmBase: `${assetBase}/ort/` }), [assetBase, modelFile]);
  const getBot = () => {
    if (!bot.current) {
      bot.current = new BotClient();
      bot.current.onLoad = (loaded, total) => setLoad((l) => ({ loaded, total, t0: l?.t0 ?? performance.now() }));
    }
    return bot.current;
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setSel(null); setPopover(null); setShowSettings(false); setAskNew(false); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const sideName = useCallback((side: number) => (setup.opp === "pvp" ? SIDE_NAME[side] : human[side] ? "You" : BOT_NAME[setup.opp]), [setup.opp, human]);
  const possessive = useCallback((side: number, lower = false) => {
    const n = sideName(side);
    return n === "You" ? (lower ? "your" : "Your") : `${n}'s`;
  }, [sideName]);

  /** the landing menu, in words about this square */
  const optionFor = useCallback((m: Move, gg: Game): { label: string; sub: string; tone: PopOption["tone"] } => {
    if (m.k === "done") return { label: "Ready", sub: "", tone: "mv" };
    const side = gg.turn, dt = gg.board[m.to], h = dt.length;
    const top = dt[h - 1];
    const enemy = dt.filter((q) => owner(q) !== side), ownBelow = dt.filter((q) => owner(q) === side);
    const eName = enemy.length === 1 ? `the ${SIDE_NAME[owner(enemy[0])]} ${nameOf(enemy[0])}` : `${enemy.length} enemy pieces`;
    const mover = m.k === "m" ? nameOf(gg.board[m.from][gg.board[m.from].length - 1]) : PIECES[m.type].name;
    if ((m.k === "m" && m.mode === 3) || (m.k === "d" && m.betray)) {
      const need = new Map<number, number>();
      for (const q of enemy) need.set(Math.abs(q), (need.get(Math.abs(q)) ?? 0) + 1);
      const pay = [...need].map(([k, n]) => {
        const have = gg.hand[side][k] - (m.k === "d" && k === m.type ? 1 : 0);
        return `${n === 1 ? `a ${PIECES[k].name}` : `${n} ${PIECES[k].name}s`} from your hand (${have} → ${have - n})`;
      }).join(" and ");
      return { label: "Betray: turn it to your side", sub: `It becomes yours. You pay ${pay}.`, tone: "bet" };
    }
    if (m.k === "m" && m.mode === 1) {
      const lead = enemy.length === 1 ? `${eName.charAt(0).toUpperCase()}${eName.slice(1)} leaves` : `${enemy.length} enemy pieces leave`;
      return { label: "Capture it", sub: `${lead} the board${ownBelow.length ? `. Your ${nameOf(ownBelow[ownBelow.length - 1])} under it is free again` : ""}.`, tone: "cap" };
    }
    if (m.k === "m" && m.mode === 2) return { label: "Build a tower on it", sub: `It stays trapped under your ${mover}.`, tone: "stk" };
    if (h) {
      if (m.k === "d") return { label: "Build a tower", sub: `Your ${mover} goes on top of your ${nameOf(top)}.`, tone: "stk" };
      return { label: "Build a tower", sub: `Your ${mover} goes on top. Up there it reaches ${plural(h, "square")} more.`, tone: "stk" };
    }
    return { label: m.k === "d" ? "Place here" : "Move here", sub: "", tone: "mv" };
  }, []);

  const play = useCallback((m: Move) => {
    const gg = gRef.current;
    const d = describe(gg, m);
    const draft = gg.draft, side = gg.turn;
    // what a capture or a betrayal does, said on the board
    if (m.k !== "done" && !draft) {
      const dt = gg.board[m.to];
      const enemy = dt.filter((q) => owner(q) !== side), own = dt.filter((q) => owner(q) === side);
      const isPvp = setup.opp === "pvp";
      const who = isPvp ? SIDE_NAME[side] : human[side] ? "You" : BOT_NAME[setup.opp];
      if (m.k === "m" && m.mode === 1 && enemy.length) {
        const v = enemy[enemy.length - 1];
        const victim = enemy.length > 1 ? `${enemy.length} pieces` : isPvp ? `${SIDE_NAME[owner(v)]}'s ${nameOf(v)}` : human[owner(v)] ? `your ${nameOf(v)}` : `${BOT_NAME[setup.opp]}'s ${nameOf(v)}`;
        const freed = own.length ? ` · ${who === "You" ? "your" : "its"} ${nameOf(own[own.length - 1])} is free again` : "";
        setToast({ sq: m.to, text: `${who} took ${victim}${freed}`, id: Date.now(), piece: v, ms: 3500 });
      } else if ((m.k === "m" && m.mode === 3) || (m.k === "d" && m.betray)) {
        const what = enemy.length === 1 ? `the ${SIDE_NAME[owner(enemy[0])]} ${nameOf(enemy[0])}` : `${enemy.length} pieces`;
        setToast({ sq: m.to, text: `Betrayed: ${what} now ${enemy.length === 1 ? "plays" : "play"} for ${who === "You" ? "you" : who}`, id: Date.now(), ms: 4000 });
      }
      if (m.k === "d" && human[side]) { setHandHint(false); store.set("gungi.handHint", "1"); }
    }
    if (draft && m.k === "d") sticky.current[side] = m.type;
    gg.push(m);
    setEntries((e) => [...e, { side, type: d.type, text: d.text, sqs: d.sqs, draft }]);
    setSel(null); setPopover(null); setNote(null);
    setTick((t) => t + 1);
  }, [setup.opp, human]);

  // the bot's turn: a pause long enough to see that it is the bot's turn, then its move (drawn slowly, with an arrow)
  useEffect(() => {
    if (screen !== "play" || result || human[g.turn]) return;
    const opp = setup.opp;
    if (opp === "pvp") return;
    const b = getBot();
    const history = g.stack.map((s) => moveStr(s.m));
    const started = performance.now();
    setThinking({ done: 0, total: opp === "meruem" && !g.draft ? setup.sims : 0 });
    setBotError(null);
    let alive = true;
    b.ask(
      { mode: g.mode, history, bot: opp, level: setup.level, sims: setup.sims, model: modelSpec },
      { onProgress: (done, total) => alive && setThinking({ done, total }), onLoading: () => alive && setThinking((t) => ({ done: 0, total: t?.total ?? 0, loading: true })) },
    ).then(async (a) => {
      if (!alive) return;
      const minMs = g.draft ? 300 : opp === "classic" ? 900 : 600;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, screen, result, human, setup.opp, setup.level, setup.sims, modelSpec, play, g]);

  // a slow first download of Meruem: offer the Classic bot after 20 s
  useEffect(() => {
    if (!thinking?.loading) { setSlowLoad(false); return; }
    const id = setTimeout(() => setSlowLoad(true), 20000);
    return () => clearTimeout(id);
  }, [thinking?.loading]);

  // automatic placement for the human during the setup phase
  useEffect(() => {
    if (screen !== "play" || !autoDraft[g.turn] || !g.draft || !human[g.turn] || result) return;
    const id = setTimeout(() => play(draftMove(g)), 90);
    return () => clearTimeout(id);
  }, [tick, autoDraft, screen, human, result, play, g]);

  // setup phase: a piece is always picked (the Marshal first, then the last type placed, then the next type left), so the dots always show
  useEffect(() => {
    if (screen !== "play" || !g.draft || !human[g.turn] || autoDraft[g.turn] || thinking) return;
    const side = g.turn;
    const ok = (k: number) => k > 0 && g.hand[side][k] > 0 && legal.some((m) => m.k === "d" && m.type === k);
    let type = g.placed[side] === 0 ? MARSHAL : sticky.current[side];
    if (!ok(type)) type = PIECE_ORDER.find(ok) ?? 0;
    if (type) setSel((s) => s ?? { kind: "hand", type });
  }, [tick, screen, autoDraft, thinking, human, legal, g]);

  // "Setup done" for a moment when the battle starts
  useEffect(() => {
    if (wasDraft.current && !g.draft && screen === "play") {
      setSetupDone(true);
      const id = setTimeout(() => setSetupDone(false), 1800);
      wasDraft.current = g.draft;
      return () => clearTimeout(id);
    }
    wasDraft.current = g.draft;
  }, [tick, screen, g]);

  // end of the game: the card after a short pause, the board in view, the tips counted
  useEffect(() => {
    if (!result) { setShowEnd(false); return; }
    if (!counted.current) {
      counted.current = true;
      const n = Number(store.get("gungi.games") ?? 0) + 1;
      store.set("gungi.games", String(n));
      setGamesPlayed(n);
      if (n >= 3 && store.get("gungi.coach") !== "on") { setTips(false); store.set("gungi.coach", "off"); }
    }
    const id = setTimeout(() => { setShowEnd(true); setScrollReq((x) => x + 1); }, 650);
    return () => clearTimeout(id);
  }, [result]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [entries.length, movesOpen]);
  useEffect(() => { onGameState?.(screen === "play" && !result); }, [screen, result, onGameState]);
  useEffect(() => { onScreenChange?.(screen); }, [screen, onScreenChange]);

  // bring the game into view (after Play, Play again and at the end); on phones always line the board up under the page header
  useEffect(() => {
    if (!scrollReq) return;
    const id = requestAnimationFrame(() => {
      const el = playRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const off = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      if (r.top < off - 8 || r.top > (isPhone() ? off + 8 : window.innerHeight * 0.3)) {
        el.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [scrollReq]);
  // the lobby opened from a game: its top in view
  useEffect(() => {
    if (screen !== "lobby" || !lobbyScroll.current) return;
    lobbyScroll.current = false;
    const id = requestAnimationFrame(() => {
      const el = lobbyRef.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [screen]);

  const start = (s: Setup = setup) => {
    bot.current?.cancel();
    markSeen();
    store.set("gungi.setup", JSON.stringify(s));
    const rules: ModeName = s.opp === "meruem" && !meruemModes.includes(s.rules) ? "beginner" : s.rules;
    gRef.current = new Game(rules);
    const side = s.side === "random" ? (Math.random() < 0.5 ? 0 : 1) : s.side;
    setSetup(s);
    setHuman(s.opp === "pvp" ? [true, true] : [side === 0, side === 1]);
    setViewerWhite(s.opp === "pvp" ? true : side === 0);
    setEntries([]); setSel(null); setPopover(null); setThinking(null); setBotError(null); setShowEnd(false); setAutoDraft([false, false]);
    setNote(null); setToast(null); setAskNew(false); setOtherHandOpen(false); setFlashSq(null);
    sticky.current = [0, 0]; counted.current = false; wasDraft.current = false;
    setScreen("play");
    setTick((t) => t + 1);
    setScrollReq((x) => x + 1);
    if (s.opp === "meruem") getBot().warm(modelSpec); // download the network while the player thinks about the first move
  };
  const firstGame = () => start({ ...setup, opp: "classic", rules: "beginner", side: 0, level: "easy" });

  // a Beginner game against the Classic bot (Easy), asked for by the Learn tab
  const quickRef = useRef(quickStart);
  useEffect(() => {
    if (quickStart && quickStart !== quickRef.current) firstGame();
    quickRef.current = quickStart;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickStart]);
  // "New game" pressed outside the component (the app header): the same sheet as the tool button
  const newRef = useRef(newGameReq);
  useEffect(() => {
    if (newGameReq && newGameReq !== newRef.current && screen === "play") { setPopover(null); setShowSettings(false); setAskNew(true); }
    newRef.current = newGameReq;
  }, [newGameReq, screen]);

  const undo = () => {
    const gg = gRef.current;
    if (!gg.stack.length) return;
    bot.current?.cancel();
    setThinking(null);
    let n = 0;
    if (setup.opp === "pvp") { gg.pop(); n = 1; }
    else do { gg.pop(); n++; } while (gg.stack.length && !human[gg.turn]); // back to the human's previous turn
    setEntries((e) => e.slice(0, e.length - n));
    setSel(null); setPopover(null); setShowEnd(false); setAutoDraft([false, false]); setToast(null);
    counted.current = false;
    say(setup.opp === "pvp" ? "Took back the last move." : n > 1 ? `Took back your move and ${BOT_NAME[setup.opp]}'s reply.` : "Took back your move.");
    setTick((t) => t + 1);
  };
  const leave = () => { bot.current?.cancel(); setThinking(null); setAskNew(false); lobbyScroll.current = true; setScreen("lobby"); };

  // ---------- clicks
  const stuckReason = (gg: Game, sq: number) => {
    if (gg.attacked(gg.turn)) return "Your Marshal is under attack, and this piece can't save it.";
    if (gg.pseudo(gg.turn).some((m) => m.k === "m" && m.from === sq)) return "Moving it would leave your Marshal open to capture.";
    return "Every square it reaches is blocked, or holds a tower too tall to take.";
  };
  /** the sheet for a square with several actions (or your own piece: build a tower, or pick that piece) */
  const openSheet = (gg: Game, from: number | null, sq: number, cand: Move[], pickInstead: boolean) => {
    const t = gg.board[sq];
    const opts: PopOption[] = cand.map((m) => ({ ...optionFor(m, gg), pick: () => play(m) }));
    const rank = { cap: 0, stk: 1, bet: 2, mv: 3 } as const;
    opts.sort((a, b) => rank[a.tone ?? "mv"] - rank[b.tone ?? "mv"]);
    if (opts.length) opts[0].primary = true;
    const moverQ = from !== null ? gg.board[from][gg.board[from].length - 1] : sel?.kind === "hand" ? (gg.turn === 0 ? sel.type : -sel.type) : 0;
    const top = t[t.length - 1];
    if (pickInstead) {
      const n = nameOf(top);
      opts.push({ label: `No, just select my ${n}`, sub: "", tone: "mv", pick: () => { setPopover(null); setSel({ kind: "sq", sq }); } });
    }
    const tgt = !t.length ? "" : t.length > 1 ? ` → a tower of ${t.length}` : owner(top) === gg.turn ? ` → your ${nameOf(top)}` : ` → the ${SIDE_NAME[owner(top)]} ${nameOf(top)}`;
    setPopover({
      sq, from, options: opts,
      title: moverQ ? `Your ${nameOf(moverQ)}${tgt}` : undefined,
      ghost: t.length && moverQ ? { piece: moverQ, height: t.length + 1 } : null,
    });
  };
  const onSquare = (sq: number) => {
    const gg = gRef.current;
    setPopover(null);
    const t = gg.board[sq];
    const peek = () => setSel((s) => (s?.kind === "peek" && s.sq === sq ? null : { kind: "peek", sq }));
    if (!canAct) {
      if (t.length) peek();
      else if (!result && thinking) say(`Wait for ${BOT_NAME[setup.opp]}'s move.`);
      else setSel(null);
      return;
    }
    const top = t[t.length - 1];
    const ownTop = t.length > 0 && owner(top) === gg.turn;
    const ownMovable = ownTop && legal.some((m) => m.k === "m" && m.from === sq);
    const cand = sel && (sel.kind === "sq" || sel.kind === "hand")
      ? legal.filter((m) => m.k !== "done" && m.to === sq && (sel.kind === "sq" ? m.k === "m" && m.from === sel.sq : m.k === "d" && m.type === sel.type))
      : [];
    if (cand.length) {
      const from = sel?.kind === "sq" ? sel.sq : null;
      // tapping another of your pieces: ask, so a wish to look at that piece never spends a move
      if (sel?.kind === "sq" && ownMovable && sq !== sel.sq) { openSheet(gg, from, sq, cand, true); return; }
      if (cand.length === 1) { play(cand[0]); return; }
      openSheet(gg, from, sq, cand, false);
      return;
    }
    if (sel?.kind === "sq" && tooTall(gg, sel.sq).includes(sq)) {
      const mt = gg.board[sel.sq];
      say(`That tower is ${t.length} high. Your ${nameOf(mt[mt.length - 1])} is only ${mt.length} high. Build your own tower first.`, true);
      boardToast(sq, "Too tall to take");
      setNudge({ sq: sel.sq, id: Date.now() });
      return;
    }
    if (sel?.kind === "sq") {
      const cc = cantClimb(gg, sel.sq, legal).find((c) => c.sq === sq);
      // the reason on the square, then that piece is selected, as with any tap on your piece (a Beginner Marshal switching pieces is not worth a message)
      if (cc && !(gg.mode === "beginner" && Math.abs(gg.board[sel.sq][gg.board[sel.sq].length - 1]) === MARSHAL)) boardToast(sq, cc.toast);
    }
    if (ownMovable) { setSel(sel?.kind === "sq" && sel.sq === sq ? null : { kind: "sq", sq }); return; }
    if (ownTop) {
      setSel({ kind: "peek", sq });
      setNudge({ sq, id: Date.now() });
      if (!gg.draft) say(`This ${nameOf(top)} can't move right now.`, true);
      return;
    }
    if (t.length) { peek(); return; }
    if (sel?.kind === "hand") say(gg.draft ? "Place pieces on the shaded rows." : "You can place pieces only on your side, up to the dashed line.", true);
    if (sel?.kind === "sq") setFlashSq({ sq: sel.sq, id: Date.now() }); // the selection is dropped on purpose: show it
    setSel(null);
  };
  // drag and drop: one move, no sheet unless the square offers two actions
  const onDragStart = (sq: number) => { setPopover(null); setSel({ kind: "sq", sq }); };
  const onDrop = (from: number, to: number | null) => {
    if (to === null || to === from || !canAct) return;
    const gg = gRef.current;
    const cand = legal.filter((m) => m.k === "m" && m.from === from && m.to === to);
    if (!cand.length) {
      if (tooTall(gg, from).includes(to)) boardToast(to, "Too tall to take");
      else { const cc = cantClimb(gg, from, legal).find((c) => c.sq === to); if (cc) boardToast(to, cc.toast); }
      return;
    }
    if (cand.length === 1) { play(cand[0]); return; }
    openSheet(gg, from, to, cand, false);
  };
  const onHand = (side: number, type: number, usable: boolean) => {
    if (!canAct || side !== g.turn) return;
    setPopover(null);
    if (!usable) { setSel({ kind: "handinfo", side, type }); return; }
    const again = sel?.kind === "hand" && sel.type === type;
    setSel(again ? null : { kind: "hand", type });
    // the dots are on the board: bring it into view when most of it is off screen
    if (!again) requestAnimationFrame(() => {
      const el = stageRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const topLimit = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      const vis = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, topLimit));
      if (vis < 0.6 * r.height) el.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
    });
  };

  const climbs = useMemo(() => (sel?.kind === "sq" && canAct ? cantClimb(g, sel.sq, legal) : []), [sel, g, legal, canAct, tick]);
  const blockedSqs = useMemo(() => (sel?.kind === "sq" && canAct ? tooTall(g, sel.sq) : []), [sel, g, canAct, tick]);

  const marks = useMemo(() => {
    const mk = new Map<number, Mark[]>();
    const add = (sq: number, m: Mark) => { const a = mk.get(sq) ?? []; if (!a.includes(m)) a.push(m); mk.set(sq, a); };
    const zone = (side: number) => { const r = dropRows(g, side); if (r) for (let y = r[0]; y <= r[1]; y++) for (let x = 0; x < 9; x++) add(y * 9 + x, "zone"); };
    if (g.draft && humanTurn) zone(g.turn);
    if (!sel) return mk;
    if (sel.kind === "peek") {
      const t = g.board[sel.sq];
      if (!t.length) return mk;
      const side = owner(t[t.length - 1]);
      if (canAct && side === g.turn) return mk; // your own piece with no legal move: nothing to show
      for (const m of g.pseudo(side)) if (m.k === "m" && m.from === sel.sq) add(m.to, "peek");
      return mk;
    }
    if (sel.kind === "handinfo") return mk;
    if (sel.kind === "hand" && !g.draft) zone(g.turn);
    for (const m of legal) {
      if (m.k === "done") continue;
      if (sel.kind === "sq" && m.k === "m" && m.from === sel.sq) add(m.to, targetMarks(g, m));
      if (sel.kind === "hand" && m.k === "d" && m.type === sel.type) add(m.to, targetMarks(g, m));
    }
    for (const s of blockedSqs) add(s, "blocked");
    for (const c of climbs) add(c.sq, "noland");
    return mk;
  }, [sel, legal, g, humanTurn, canAct, tick, blockedSqs, climbs]);

  const selectable = useMemo(() => {
    const s = new Set<number>();
    if (canAct) for (const m of legal) if (m.k === "m") s.add(m.from);
    return s;
  }, [legal, canAct]);
  // the Marshal is attacked: the pieces that can help stand out, the others are dimmed
  const helpers = useMemo(() => {
    if (danger === null || !canAct || g.draft) return null;
    const cannot = new Set<number>();
    for (let s = 0; s < 81; s++) { const t = g.board[s]; if (t.length && owner(t[t.length - 1]) === g.turn && !selectable.has(s)) cannot.add(s); }
    return { can: selectable, cannot };
  }, [danger, canAct, g, selectable, tick]);
  const ghostPiece = useMemo(() => {
    if (!sel || !canAct) return null;
    if (sel.kind === "sq") { const t = g.board[sel.sq]; return t[t.length - 1] ?? null; }
    if (sel.kind === "hand") return g.turn === 0 ? sel.type : -sel.type;
    return null;
  }, [sel, canAct, g, tick]);
  const zoneEdge = useMemo(() => {
    if (g.draft && humanTurn) return { row: g.turn === 0 ? 2 : 6, side: g.turn, label: "your setup area" };
    if (sel?.kind !== "hand" || g.draft || !canAct) return null;
    const r = dropRows(g, g.turn);
    if (!r) return null;
    return { row: g.turn === 0 ? r[1] : r[0], side: g.turn, label: "your side ends here" };
  }, [sel, g, canAct, humanTurn, tick]);

  const close = () => setShowSettings(false);

  // ---------- lobby
  if (screen === "lobby") {
    const preview = new Game(setup.rules);
    const choose = (p: Partial<Setup>) => setSetup((s) => ({ ...s, ...p }));
    const opps: [Opp, ReactNode, string, string][] = [
      ["classic", <IconChip key="i" />, "Classic bot", "Answers fast. Easy, Medium or Hard."],
      ["meruem", <IconBrain key="i" />, "Meruem", "A computer brain that learned from the classic bot, then by playing itself. Still learning. About 2 s per move."],
      ["pvp", <IconFriends key="i" />, "Friend", "Two players take turns on this screen."],
    ];
    const welcome = seen === false && !showForm;
    return (
      <div className="gq-lobby" ref={lobbyRef}>
        <div className="gq-lobby-board">
          <Board board={preview.board} coords={false} label="Starting position" overlay={setup.rules === "advanced" && !welcome ? (
            <div className="gq-preview-note"><b>Empty board</b><span>Both players place their army first.</span></div>
          ) : undefined} />
        </div>
        {welcome ? (
          <div className="gq-panel gq-newgame gq-firstvisit">
            <h3>Chess with towers, from Hunter × Hunter</h3>
            <p className="gq-fv-lines">Capture the enemy Marshal (the crown) to win.<br />Pieces can climb on each other to make towers.</p>
            <div className="gq-fv-play">
              <button type="button" className="gq-primary gq-big" onClick={firstGame}><IconPlay /> Play your first game</button>
              <small className="gq-hint gq-center">Easy computer · you play White · pieces already set up</small>
            </div>
            <div className="gq-fv-opps" role="group" aria-label="Other opponents">
              <button type="button" className="gq-ghost" onClick={() => start({ ...setup, opp: "meruem", rules: "beginner", side: 0 })}><IconBrain /> Play Meruem</button>
              <button type="button" className="gq-ghost" onClick={() => start({ ...setup, opp: "pvp", rules: "beginner" })}><IconFriends /> Play a friend</button>
            </div>
            {onOpenRules && <button type="button" className="gq-ghost gq-wide" onClick={() => { markSeen(); onOpenRules(); }}><IconBook /> Learn the rules first (2 min)</button>}
            <button type="button" className="gq-textbtn" onClick={() => { setShowForm(true); markSeen(); }}>All options (level, colour, Advanced rules) ▸</button>
          </div>
        ) : (
          <div className="gq-panel gq-newgame">
            <h3>New game</h3>
            <div className="gq-opps" role="radiogroup" aria-label="Opponent">
              {opps.map(([id, icon, title, sub]) => (
                <button key={id} type="button" role="radio" aria-checked={setup.opp === id} className={`gq-opp ${setup.opp === id ? "gq-on" : ""}`}
                  title={id === "meruem" && meta ? meta.label : undefined}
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
                { v: "advanced", label: "Advanced", disabled: setup.opp === "meruem" && !meruemModes.includes("advanced") },
              ]} />
              {setup.opp === "meruem" && !meruemModes.includes("advanced")
                ? <small className="gq-hint gq-hint-warn">Meruem only knows the Beginner rules for now.</small>
                : <small className="gq-hint">{setup.rules === "beginner" ? "Armies start in place. Best for your first games." : "You place your whole army first (about 25 pieces). Towers up to 3."}</small>}
            </div>
            {setup.opp !== "pvp" && (
              <div className="gq-field">
                <label>Play as</label>
                <Seg label="Play as" value={setup.side} onChange={(v) => choose({ side: v })} options={[
                  { v: 0, label: <><span className="gq-sidedot gq-w" /><span className="gq-long">White (moves first)</span><span className="gq-short">White · 1st</span></> },
                  { v: 1, label: <><span className="gq-sidedot gq-b" />Black</> }, { v: "random", label: "Random" },
                ]} />
              </div>
            )}
            {setup.opp === "classic" && (
              <div className="gq-field">
                <label>Level</label>
                <Seg label="Level" value={setup.level} onChange={(v) => choose({ level: v })} options={(Object.keys(LEVELS) as Level[]).map((l) => ({ v: l, label: LEVELS[l].label, title: LEVELS[l].blurb }))} />
                <small className="gq-hint">{LEVELS[setup.level].blurb}</small>
              </div>
            )}
            {setup.opp === "meruem" && (
              <div className="gq-field">
                <label>Thinking</label>
                <Seg label="Thinking" value={setup.sims} onChange={(v) => choose({ sims: v })} options={[{ v: 16, label: "Quick" }, { v: 32, label: "Normal" }, { v: 64, label: "Deep" }]} />
                <small className="gq-hint">Quick plays faster, Deep plays better. The first game downloads Meruem once (about 20 MB).</small>
              </div>
            )}
            <button type="button" className="gq-primary gq-big gq-stickyplay" onClick={() => start()}><IconPlay /> Play</button>
          </div>
        )}
      </div>
    );
  }

  // ---------- game
  const topSide = viewerWhite ? 1 : 0, bottomSide = 1 - topSide;
  const loser = result && result.winner !== -1 ? 1 - result.winner : null;
  const mateCheck = !!result && result.reason === "nomoves" && danger !== null;
  const endTitle = !result ? "" : result.winner === -1 ? "Draw" : pvp ? `${SIDE_NAME[result.winner]} wins` : human[result.winner] ? "You won" : "You lost";
  const humanMoved = g.stack.some((u) => human[u.turn]);
  const endReason = (() => {
    if (!result) return "";
    if (result.reason === "marshal" && lastMove && lastMove.k !== "done") {
      const by = lastMove.k === "m" ? nameOf(g.board[lastMove.to][g.board[lastMove.to].length - 1]) : null;
      return `${sideName(result.winner)} captured ${possessive(loser!, true)} Marshal (the crown)${by ? ` with ${sideName(result.winner) === "You" ? "your" : "the"} ${by}` : ""}.`;
    }
    if (result.reason === "nomoves") {
      const ms = danger !== null ? sqName(danger) : "";
      const a = attackers[0];
      const at = a !== undefined ? g.board[a] : null;
      const atName = at && at.length ? nameOf(at[at.length - 1]) : null;
      if (mateCheck && atName) {
        if (!pvp && human[loser!]) return `Your Marshal (the crown) on ${ms} was trapped by the ${atName} on ${sqName(a)}. It had no safe square.`;
        if (!pvp) return `You trapped ${BOT_NAME[setup.opp]}'s Marshal on ${ms} with your ${atName} on ${sqName(a)}.`;
        return `${SIDE_NAME[loser!]}'s Marshal on ${ms} was trapped by the ${atName} on ${sqName(a)}. It had no safe square.`;
      }
      return `No safe move left: every move would leave ${possessive(loser!, true)} Marshal open.`;
    }
    return RESULT_TEXT[result.reason as keyof typeof RESULT_TEXT] ?? "";
  })();
  const outcome = !result ? "" : result.winner === -1 ? "draw" : pvp || human[result.winner] ? "win" : "loss";

  // the last move, in words: who, which piece, where (direction words first, the squares apart)
  const narration = (() => {
    const u = lastUndo;
    if (!u || u.m.k === "done") return null;
    const who = sideName(u.turn), whose = possessive(u.turn), its = who === "You" ? "your" : pvp ? "the" : "its";
    const m = u.m;
    if (m.k === "d") {
      const before = u.squares[0][1];
      if (u.draft) return { text: `${who} placed a ${PIECES[m.type].name}`, sqs: sqName(m.to), type: m.type };
      let s = `${who} put a ${PIECES[m.type].name} from ${who === "You" ? "your" : "the"} hand on the board`;
      if (before.length) s += `, on top of ${its} ${nameOf(before[before.length - 1])}`;
      if (m.betray) s += ` and turned ${plural(before.filter((q) => owner(q) !== u.turn).length, "piece")} to ${who === "You" ? "your" : "its"} side`;
      return { text: s, sqs: sqName(m.to), type: m.type };
    }
    const from = u.squares[0][1], before = u.squares[1][1];
    const pq = from[from.length - 1], p = nameOf(pq);
    const enemy = before.filter((q) => owner(q) !== u.turn);
    const sqs = `${sqName(m.from)} → ${sqName(m.to)}`;
    const victim = (q: number) => (pvp ? `${SIDE_NAME[owner(q)]}'s ${nameOf(q)}` : human[owner(q)] ? `your ${nameOf(q)}` : `${BOT_NAME[setup.opp]}'s ${nameOf(q)}`);
    if (m.mode === 1) return { text: `${whose} ${p} captured ${enemy.length === 1 ? victim(enemy[0]) : plural(enemy.length, "piece")}!`, sqs, type: Math.abs(pq) };
    if (m.mode === 3) return { text: `${who} stacked the ${p} on enemy pieces and turned ${plural(enemy.length, "piece")} to ${who === "You" ? "your" : "its"} side`, sqs, type: Math.abs(pq) };
    if (before.length) {
      const tq = before[before.length - 1];
      const on = owner(tq) === u.turn ? `${its} ${nameOf(tq)}` : victim(tq);
      return { text: `${who} built a tower: the ${p} climbed on ${on}`, sqs, type: Math.abs(pq) };
    }
    return { text: `${who} moved the ${p} ${stepWords(m.from, m.to, u.turn)}`, sqs, type: Math.abs(pq) };
  })();

  const bar = (side: number) => {
    const active = !result && g.turn === side;
    const botThinking = active && !!thinking && !human[side];
    const pillText = botThinking ? (thinking?.loading ? "loading" : "thinking") : g.draft ? (pvp || human[side] ? "placing" : "setting up") : !pvp && human[side] ? "your turn" : pvp ? `${SIDE_NAME[side]}'s turn` : "to move";
    const played = !active && justPlayed && !sel && lastUndo?.turn === side;
    return (
      <div className={`gq-bar ${active ? "gq-active" : ""}`}>
        <span className={`gq-avatar ${side === 0 ? "gq-w" : "gq-b"}`} aria-hidden>
          {!pvp && !human[side] ? (setup.opp === "meruem" ? <IconBrain /> : <IconChip />) : <IconUser />}
        </span>
        <span className="gq-barname">{sideName(side)}</span>
        {sideName(side) !== SIDE_NAME[side] && <span className="gq-barsub">{SIDE_NAME[side]}</span>}
        {g.draft && g.done[side] && <span className="gq-readytag">Ready ✓</span>}
        {active && <span className="gq-turn">{botThinking && <span className="gq-dots"><i /><i /><i /></span>}{pillText}</span>}
        {played && <span className="gq-playedtag">just played</span>}
      </div>
    );
  };

  const hand = (side: number) => {
    const items = PIECE_ORDER.filter((k) => g.hand[side][k] > 0);
    const active = !result && g.turn === side;
    const canClick = active && canAct;
    // the same place every turn: your hand (in Friend games, the hand of the side at the bottom) first
    const first = pvp ? side === bottomSide : human[side];
    const left = items.reduce((s, k) => s + g.hand[side][k], 0);
    const anyUsable = canClick && legal.some((m) => m.k === "d");
    const lockReason = (k: number) => {
      if (g.draft && g.placed[side] === 0 && k !== MARSHAL) return "Place your Marshal first.";
      if (danger !== null) return "Your Marshal is under attack, and placing this piece would not save it.";
      return "No square is open for this piece right now.";
    };
    const collapsed = g.draft && !active && !otherHandOpen;
    const title = sideName(side) === "You" ? "Your hand" : `${sideName(side)}'s hand`;
    return (
      <section className={`gq-panel gq-handcard ${first ? "gq-first" : "gq-second gq-opphand"} ${canClick ? "gq-live" : "gq-idle"} ${!first && !otherHandOpen && !active ? "gq-folded" : ""}`} aria-label={title}>
        <div className="gq-cardhead">
          <span className={`gq-sidedot ${side === 0 ? "gq-w" : "gq-b"}`} />{title}
          <span className="gq-handleft">· {left}{collapsed ? " left" : ""}</span>
          {!first && items.length > 0 && <button type="button" className={`gq-textbtn gq-showhand ${g.draft && !active ? "" : "gq-phoneonly"}`} aria-expanded={otherHandOpen} onClick={() => setOtherHandOpen((v) => !v)}>{otherHandOpen ? "Hide" : "Show"}</button>}
        </div>
        {canClick && handHint && !g.draft && items.length > 0 && <p className="gq-handhint">Spare pieces. On your turn you can place one on the board instead of moving.</p>}
        {collapsed ? null : items.length === 0 ? <p className="gq-muted gq-small">{g.draft ? "Everything is placed." : "Empty."}</p> : (
          <div className="gq-hand">
            {items.map((k) => {
              const usable = canClick && legal.some((m) => m.k === "d" && m.type === k);
              return <HandChip key={k} side={side} type={k} count={g.hand[side][k]} selected={(sel?.kind === "hand" || sel?.kind === "handinfo") && sel.type === k && active}
                usable={usable} locked={!usable && canClick} reason={!usable && canClick ? lockReason(k) : undefined} onClick={() => onHand(side, k, usable)} />;
            })}
          </div>
        )}
        {canClick && !anyUsable && items.length > 0 && !g.draft && <p className="gq-handwhy">{danger !== null ? "You can't place a piece now: your Marshal is under attack." : "No square is open for these pieces right now."}</p>}
      </section>
    );
  };

  // the tip card (nothing selected): what to do now, and what the marks mean
  const legend = (
    <span className="gq-legend gq-legend-lines">
      <span><Swatch k="move" /> go here</span>
      <span><Swatch k="stack" /> build a tower: climb on your piece or an enemy&apos;s</span>
      <span><Swatch k="cap" /> capture</span>
      <span><Swatch k="both" /> capture or build a tower: you choose</span>
      {g.mode !== "beginner" && <span><Swatch k="bet" /> betray (turn an enemy piece to your side)</span>}
    </span>
  );
  const coach = (() => {
    if (result) return null;
    if (!tips) {
      return <section className="gq-panel gq-infocard gq-coach gq-coachmini" aria-live="polite"><p>{humanTurn ? "Tap a piece to see where it can go." : `${sideName(g.turn)} is thinking…`}</p></section>;
    }
    let text: ReactNode = null;
    let extra: ReactNode = null;
    if (g.draft) {
      if (!humanTurn) text = `${sideName(g.turn)} is placing pieces.`;
      else text = g.placed[g.turn] === 0 ? "Place your Marshal first: it is already picked. Tap a shaded square." : "Tap a dot to place the picked piece, or pick another piece in your hand. Pieces you keep can be placed later, during the game.";
    } else if (humanTurn && danger !== null) {
      const dropsHelp = legal.some((m) => m.k === "d");
      text = <><b>Your Marshal is attacked!</b> Only the bright pieces can save it. Tap one{dropsHelp ? ", or a piece in your hand" : ""}.</>;
    } else if (humanTurn && lastUndo && lastUndo.m.k === "d" && !lastUndo.draft && !human[lastUndo.turn]) {
      text = <>{sideName(lastUndo.turn)} placed a {PIECES[lastUndo.m.type].name} from its hand. You can do this too: tap a piece in your hand.</>;
    } else if (humanTurn) {
      text = <>Goal: capture the enemy Marshal (the crown). Tap one of your pieces to see where it can go.</>;
      extra = <>{legend}{gamesPlayed < 2 && <small className="gq-coachnote">Nothing can climb on a Marshal, and you can&apos;t climb a taller tower.</small>}</>;
    } else text = `${sideName(g.turn)} is thinking…`;
    return (
      <section className="gq-panel gq-infocard gq-coach" aria-live="polite">
        <p>{text}</p>
        {extra}
        <button type="button" className="gq-textbtn gq-hidetips" onClick={() => setTipsOn(false)}>Hide tips</button>
      </section>
    );
  })();

  const ownerWord = (side: number) => (pvp ? `${SIDE_NAME[side]}'s` : human[side] ? "Your" : `${BOT_NAME[setup.opp]}'s`);

  const info = (() => {
    if (!sel) return coach;
    if (sel.kind === "hand" || sel.kind === "handinfo") {
      const type = sel.type, side = sel.kind === "handinfo" ? sel.side : g.turn;
      const ex = explorer(type, 1, side);
      const why = sel.kind === "handinfo" ? (g.draft && g.placed[side] === 0 && type !== MARSHAL ? "Place your Marshal first." : danger !== null ? "You can't place it now: your Marshal is under attack, and placing it would not save it." : "No square is open for it right now.") : null;
      return (
        <section className="gq-panel gq-infocard" aria-live="polite">
          <div className="gq-infohead">
            <span className="gq-infotoken"><Disc piece={side === 0 ? type : -type} label={false} /></span>
            <div><b>{PIECES[type].name} · in {pvp ? `${SIDE_NAME[side]}'s` : "your"} hand</b>
              <small>{g.draft ? "Tap a dot in your setup area to place it." : danger !== null && !why ? "Place it on a dot to block the attack." : "Tap a dot to place it, on your side of the board, up to the dashed line."}</small></div>
          </div>
          {why && <p className="gq-why">{why}</p>}
          {!why && !g.draft && danger === null && <p className="gq-cardline">You can also put it on top of your own piece (<Swatch k="stack" />). Not on a Marshal, and not on a full tower.</p>}
          <div className="gq-infobody">
            <Board board={ex.board} marks={ex.marks} crop={ex.crop} viewerWhite={viewerWhite} size="mini" coords={false} label={`${PIECES[type].name} moves`} />
            <div><p className="gq-cap">Once placed, it moves like this:</p><p>{PIECES[type].short}</p></div>
          </div>
          {onOpenRules && <button type="button" className="gq-textbtn gq-more" onClick={() => onOpenRules(type, 1)}>More about the {PIECES[type].name} ›</button>}
        </section>
      );
    }
    const t = g.board[sel.sq];
    if (!t.length) return coach;
    const q = t[t.length - 1], type = Math.abs(q), tier = t.length, side = owner(q);
    const mine = sel.kind === "sq";
    const stuck = sel.kind === "peek" && canAct && side === g.turn && !g.draft;
    const yours = pvp ? side === g.turn : human[side];
    const waiting = sel.kind === "peek" && !canAct && yours && !result && !pvp;
    const ex = explorer(type, Math.min(3, tier), side);
    const counts = { move: 0, capture: 0, stack: 0, betray: 0, both: 0 };
    if (mine) for (const s of marks.values()) {
      const c = s.includes("capture"), st = s.includes("stack"), b = s.includes("betray");
      if (c) counts.capture++;
      if (st) counts.stack++;
      if (b) counts.betray++;
      if (c && (st || b)) counts.both++;
      if (s.includes("move") || s.includes("jump")) counts.move++;
    }
    const total = [...marks.values()].filter((s) => s.some((m) => m === "move" || m === "jump" || m === "capture" || m === "stack" || m === "betray")).length;
    const whose = ownerWord(side);
    const title = tier > 1 ? `${whose} tower · ${tier} high` : `${whose} ${PIECES[type].name}`;
    // the Marshal is attacked: what each target does for it
    let rescue: string | null = null;
    if (mine && danger !== null && total) {
      let esc = 0, capA = 0, block = 0, tall = 0;
      for (const [s, ms] of marks) {
        if (!ms.some((m) => m === "move" || m === "jump" || m === "capture" || m === "stack" || m === "betray")) continue;
        if (type === MARSHAL) esc++;
        else if (attackers.includes(s) && ms.includes("capture")) capA++;
        else { block++; if (g.board[s].length) tall++; }
      }
      rescue = `This can save your Marshal: ${plural(total, "square")} (${[esc && plural(esc, "escape"), capA && "capture the attacker", block && `${plural(block, "block")}${tall ? ": the tower gets too tall to jump over" : ""}`].filter(Boolean).join(", ")}).`;
    }
    const chip = (k: SwatchKind, n: number, w: string) => (n ? <span className="gq-countchip" key={w}><Swatch k={k} /> {n} {w}</span> : null);
    const climbLines = [...new Set(climbs.map((c) => c.line))];
    return (
      <section className="gq-panel gq-infocard" aria-live="polite">
        <div className="gq-infohead">
          <span className="gq-infotoken"><Disc piece={q} label={false} /></span>
          <div>
            <b>{title}</b>
            <small>{tier > 1 ? `${whose} ${PIECES[type].name} on top moves it · ` : ""}{tierLine(type, tier)}</small>
          </div>
        </div>
        {tier > 1 && (
          <ol className="gq-towerlist" aria-label="Pieces in the tower, top first">
            {[...t].reverse().map((p, i) => (
              <li key={i}><span className="gq-tltoken"><Disc piece={p} label={false} /></span>{ownerWord(owner(p))} {nameOf(p)}
                <span className="gq-tltag">{i === 0 ? "on top · moves" : owner(p) !== side ? "trapped" : "under · waits"}</span></li>
            ))}
          </ol>
        )}
        {mine && (total
          ? <div className="gq-counts">{rescue ? <span className="gq-rescue">{rescue}</span> : <>
              <span className="gq-countlead">You can go to {plural(total, "square")}:</span>
              {chip("move", counts.move, counts.move === 1 ? "move" : "moves")}
              {chip("stack", counts.stack, counts.stack === 1 ? "tower" : "towers")}
              {chip("cap", counts.capture, counts.capture === 1 ? "capture" : "captures")}
              {chip("bet", counts.betray, "betray")}
            </>}</div>
          : <p className="gq-why">This piece can&apos;t move right now.</p>)}
        {mine && counts.both > 0 && <p className="gq-cardline gq-muted"><Swatch k="both" /> squares: you choose to capture it or build a tower on it.</p>}
        {mine && counts.stack > 0 && counts.both === 0 && <p className="gq-cardline gq-muted"><Swatch k="stack" /> means: land on top of that piece to build a tower.</p>}
        {mine && counts.betray > 0 && <p className="gq-cardline gq-muted"><Swatch k="bet" /> squares: turn the enemy piece to your side.</p>}
        {mine && climbLines.length > 0 && <p className="gq-cardline">Can&apos;t climb on {climbLines.join("; ")}.</p>}
        {mine && blockedSqs.length > 0 && <p className="gq-cardline">Too tall to capture: the tower of {g.board[blockedSqs[0]].length} (lock). Build a tower under your {PIECES[type].name} first to get as tall.</p>}
        {stuck && <p className="gq-why">This piece can&apos;t move right now. {stuckReason(g, sel.sq)}</p>}
        {waiting && <p className="gq-cardline gq-waitline">Your piece. You can move it after {BOT_NAME[setup.opp]} plays. Rings show where it could go.</p>}
        {!mine && !stuck && !waiting && <p className="gq-cardline gq-muted">{yours ? "Rings show where it could go next turn. You can't move it now." : "Their piece. Rings show where it could go on its next turn."}</p>}
        <div className="gq-infobody">
          <Board board={ex.board} marks={ex.marks} crop={ex.crop} viewerWhite={viewerWhite} size="mini" coords={false} label={`${PIECES[type].name} moves`} />
          <div>
            <p>{PIECES[type].short}</p>
            {tier > 1 && <p className="gq-tiernote"><b>Tower bonus:</b> {tierNote(type, Math.min(3, tier))}</p>}
            {JUMPS[type] && <p className="gq-legend"><Swatch k="move" /> step <Swatch k="jump" /> jump over pieces</p>}
          </div>
        </div>
        {onOpenRules && <button type="button" className="gq-textbtn gq-more" onClick={() => onOpenRules(type, Math.min(3, tier))}>More about the {PIECES[type].name} ›</button>}
      </section>
    );
  })();

  // what is inside a tower, beside it on the board
  const callout = (() => {
    if (!sel || (sel.kind !== "sq" && sel.kind !== "peek")) return null;
    const t = g.board[sel.sq];
    if (t.length < 2) return null;
    const topSide2 = owner(t[t.length - 1]);
    return {
      sq: sel.sq,
      node: (
        <>
          <div className="gq-callhead">Tower · {t.length} high</div>
          {[...t].reverse().map((p, i) => {
            const trapped = i > 0 && owner(p) !== topSide2;
            return (
              <div key={i} className="gq-callrow">
                <span className="gq-tltoken"><Disc piece={p} label={false} /></span>
                <span className="gq-callname">{SIDE_NAME[owner(p)]} {nameOf(p)}</span>
                <span className={`gq-calltag ${trapped ? "gq-trapped" : ""}`}>{i === 0 ? "on top · moves" : trapped ? <><LockGlyph /> trapped</> : "under · waits"}</span>
              </div>
            );
          })}
        </>
      ),
    };
  })();

  const play2 = entries.filter((e) => !e.draft);
  const setupN = entries.length - play2.length;
  const rows: [Entry | undefined, Entry | undefined][] = [];
  for (let i = 0; i < play2.length; i += 2) rows.push([play2[i], play2[i + 1]]);
  const cellOf = (e: Entry | undefined, last: boolean) => e
    ? <span className={`gq-mv ${last ? "gq-mvlast" : ""}`}>{e.type ? <PieceIcon type={e.type} className={`gq-mvicon ${e.side === 0 ? "gq-w" : "gq-b"}`} /> : null}<span className="gq-mvtext">{e.text}</span>{e.sqs && <span className="gq-mvsq">{e.sqs}</span>}{last && <span className="gq-lasttag">last</span>}</span>
    : <span />;
  const lastE = play2[play2.length - 1];
  const lastText = lastE ? `${lastE.text} ${lastE.sqs}` : setupN ? `Setup · ${setupN} placements` : "";

  const statusTitle = (() => {
    if (thinking) return thinking.loading ? `Getting ${BOT_NAME[setup.opp]} ready…` : `${BOT_NAME[setup.opp]} is thinking…`;
    if (result) return endTitle;
    const who = sideName(g.turn);
    if (g.draft) return who === "You" ? (g.placed[g.turn] === 0 ? "Place your Marshal" : "Place your army") : pvp ? `${who}: place your ${g.placed[g.turn] === 0 ? "Marshal" : "army"}` : `${who} is placing`;
    if (danger !== null && humanTurn) return pvp ? `${SIDE_NAME[g.turn]}'s Marshal is attacked` : "Your Marshal is attacked";
    return who === "You" ? "Your turn" : `${who}'s turn`;
  })();
  const dangerText = (() => {
    if (danger === null || !humanTurn || !attackers.length) return null;
    const a = attackers[0], at = g.board[a];
    return `${pvp ? `${SIDE_NAME[g.turn]}'s` : "Your"} Marshal is attacked by the ${nameOf(at[at.length - 1])}${attackers.length > 1 ? ` (and ${attackers.length - 1} more)` : ""}. Move it, block, or capture the attacker.`;
  })();
  const mb = (n: number) => (n / 1048576).toFixed(n > 10485760 ? 0 : 1);
  const doneOk = legal.some((m) => m.k === "done");
  const placedN = g.placed[g.turn];
  const leftN = PIECE_ORDER.reduce((s, k) => s + g.hand[g.turn][k], 0);

  const endCard = showEnd && result ? (
    <div className="gq-end" role="dialog" aria-label="Game over">
      <div className="gq-endcard">
        <span className={`gq-outcome gq-out-${outcome}`} aria-hidden>{outcome === "draw" ? "=" : <IconCrown />}</span>
        {mateCheck && <span className="gq-endkicker">Checkmate</span>}
        <h3>{endTitle}</h3>
        <p>{endReason}</p>
        <div className="gq-endbtns">
          <div className="gq-endmain">
            <button type="button" className="gq-primary" onClick={() => start()}><IconPlay /> Play again</button>
            <button type="button" className="gq-ghost gq-phoneonly-flex" onClick={() => setShowEnd(false)}>See the board</button>
          </div>
          {!pvp && outcome === "loss" && <button type="button" className="gq-ghost" onClick={() => { undo(); setShowEnd(false); }}><IconUndo /> Take back my last move</button>}
          <div className="gq-endrow">
            <button type="button" className="gq-textbtn" onClick={leave}>Change opponent</button>
            <button type="button" className="gq-textbtn gq-desktoponly" onClick={() => setShowEnd(false)}>See the board</button>
            {setup.opp === "classic" && outcome === "loss" && setup.level !== "easy" && (
              <button type="button" className="gq-textbtn" onClick={() => start({ ...setup, level: "easy" })}>Too hard? Try Easy</button>
            )}
          </div>
        </div>
      </div>
    </div>
  ) : null;

  const askCard = askNew ? (
    <div className="gq-end gq-ask" role="dialog" aria-modal="true" aria-label="Start a new game?" onClick={(e) => { if (e.target === e.currentTarget) setAskNew(false); }}>
      <div className="gq-endcard">
        <h3>Start a new game?</h3>
        {humanMoved && !result && <p>This game will end.</p>}
        <div className="gq-endbtns">
          <button type="button" className="gq-primary" autoFocus onClick={() => start()}><IconPlay /> Play again, same settings</button>
          <button type="button" className="gq-ghost" onClick={leave}>Change opponent or rules</button>
          <button type="button" className="gq-textbtn" onClick={() => setAskNew(false)}>Keep playing</button>
        </div>
      </div>
    </div>
  ) : null;

  const placing = sel?.kind === "hand" && canAct;

  return (
    <div className="gq-play" ref={playRef}>
      <div className="gq-boardcol">
        {bar(topSide)}
        <div className="gq-boardstage" ref={stageRef}>
          <Board board={g.board} viewerWhite={viewerWhite} marks={marks} selected={sel && sel.kind !== "hand" && sel.kind !== "handinfo" ? sel.sq : null}
            selectStyle={sel?.kind === "peek" ? "peek" : "sel"} lastMove={lastMove} lastCaptured={lastCaptured} animId={tick + replay}
            lastByOpponent={oppMove} lastArrow={oppMove && !sel && !result} lastBetray={!!lastMove && ((lastMove.k === "m" && lastMove.mode === 3) || (lastMove.k === "d" && !!lastMove.betray))}
            danger={danger} attackers={attackers} checkTag={!result} pill={danger !== null && !result && humanTurn ? (pvp ? `${SIDE_NAME[g.turn]}'s Marshal is under attack` : "Your Marshal is under attack") : null}
            onSquare={onSquare} interactive selectable={selectable} helpers={helpers} ghostPiece={ghostPiece} popover={popover} onClosePopover={() => setPopover(null)}
            nudge={nudge} toast={toast} zoneEdge={zoneEdge} callout={callout} flash={flashSq} placing={placing} onDragStart={onDragStart} onDrop={onDrop}
            overlay={<>
              {endCard}
              {askCard}
              {setupDone && <div className="gq-flash" onClick={() => setSetupDone(false)} role="status"><div><b>Setup done</b><span>White moves first</span></div></div>}
            </>} />
        </div>
        {bar(bottomSide)}
      </div>

      <aside className="gq-side">
        <section className={`gq-panel gq-status ${danger !== null && humanTurn ? "gq-alert" : ""} ${humanTurn && !g.draft ? "gq-myturn" : ""} ${justPlayed ? "gq-justplayed" : ""}`} aria-live="polite">
          {justPlayed && narration ? (
            <div key={`jp${tick}`} className="gq-jp">
              <span className="gq-jpkicker">{sideName(lastUndo!.turn)} just played</span>
              <button type="button" className="gq-jpline" onClick={() => setReplay((r) => r + 1000)} title="Show the move again">
                <span className="gq-jpdisc"><Disc piece={lastUndo!.turn === 0 ? narration.type : -narration.type} label={false} /></span>
                <span>{narration.text} <span className="gq-sqs">({narration.sqs})</span></span>
              </button>
              <div className="gq-jpturn">
                <span className={`gq-sidedot ${g.turn === 0 ? "gq-w" : "gq-b"}`} aria-hidden /><b>{statusTitle}</b>
                <button type="button" className="gq-textbtn gq-replay" onClick={() => setReplay((r) => r + 1000)}>Show the move again</button>
              </div>
            </div>
          ) : (
            <>
              <div className="gq-statusline">
                {!result && <span className={`gq-sidedot gq-big ${g.turn === 0 ? "gq-w" : "gq-b"}`} aria-hidden />}
                <b>{statusTitle}</b>
                <span className="gq-mode">{g.mode === "beginner" ? "Beginner" : "Advanced"}{setup.opp === "classic" ? ` · ${LEVELS[setup.level].label}` : ""}</span>
              </div>
              {!thinking && narration && !result && (
                <button type="button" className="gq-narr" onClick={() => setReplay((r) => r + 1000)} title="Show the last move again">
                  <PieceIcon type={narration.type} className={`gq-mvicon ${lastUndo!.turn === 0 ? "gq-w" : "gq-b"}`} />
                  <span>{narration.text} <span className="gq-sqs">({narration.sqs})</span></span>
                </button>
              )}
            </>
          )}
          {thinking?.loading && (
            <>
              <span className={`gq-progress ${load && load.total ? "" : "gq-indet"}`}><span style={load && load.total ? { width: `${Math.min(100, (100 * load.loaded) / load.total)}%` } : undefined} /></span>
              <small>First time only: downloading its network{load && load.loaded ? ` (${mb(load.loaded)}${load.total ? ` of ${mb(load.total)}` : ""} MB)` : " (about 25 MB)"}. Cached for next time.</small>
              {slowLoad && <button type="button" className="gq-textbtn gq-left" onClick={() => setSetup((s) => ({ ...s, opp: "classic" }))}>Play the Classic bot instead</button>}
            </>
          )}
          {thinking && !thinking.loading && (thinking.total > 0
            ? <span className="gq-progress"><span style={{ width: `${(100 * thinking.done) / thinking.total}%` }} /></span>
            : <span className="gq-progress gq-indet"><span /></span>)}
          {dangerText && !thinking && <small className="gq-alerttext">{dangerText}</small>}
          {note && <small key={note.id} className={`gq-note ${note.warn ? "gq-warn" : ""}`} role="status">{note.text}</small>}
          {botError && (
            <div className="gq-errrow">
              <small className="gq-err">{BOT_NAME[setup.opp]} stopped unexpectedly ({botError}).</small>
              <div className="gq-draftbtns">
                <button type="button" className="gq-ghost gq-sm" onClick={() => { setBotError(null); setTick((t) => t + 1); }}>Try again</button>
                {setup.opp !== "classic" && <button type="button" className="gq-ghost gq-sm" onClick={() => { setBotError(null); setSetup((s) => ({ ...s, opp: "classic" })); }}>Play the Classic bot instead</button>}
              </div>
            </div>
          )}
          {result && (
            <>
              <small>{endReason}</small>
              <div className="gq-draftbtns">
                <button type="button" className="gq-primary gq-sm" onClick={() => start()}><IconPlay /> Play again</button>
                {!showEnd && <button type="button" className="gq-ghost gq-sm" onClick={() => setShowEnd(true)}>Show result</button>}
              </div>
            </>
          )}
          {g.draft && humanTurn && (
            <>
              <div className="gq-draftbtns">
                <button type="button" className={`${placedN >= 8 ? "gq-primary" : "gq-ghost"} gq-sm`} disabled={!doneOk} onClick={() => play({ k: "done" })}><IconCheck /> Done placing</button>
                <button type="button" className="gq-ghost gq-sm" onClick={() => setAutoDraft((a) => (g.turn === 0 ? [true, a[1]] : [a[0], true]))} disabled={autoDraft[g.turn]}><IconSpark /> Place the rest for me</button>
              </div>
              <small className="gq-caption">{doneOk ? `${placedN} placed · ${leftN} in hand. Tip: Soldiers and Samurai in front, Marshal at the back. Pieces you keep can be placed later.` : "Place your Marshal first."}
                {g.done[1 - g.turn] ? ` ${sideName(1 - g.turn)} ${sideName(1 - g.turn) === "You" ? "are" : "is"} ready: keep placing until you press Done placing.` : ""}</small>
            </>
          )}
        </section>

        {hand(topSide)}
        {hand(bottomSide)}
        {info}

        <section className={`gq-panel gq-moves ${movesOpen ? "gq-open" : ""}`}>
          <button type="button" className="gq-movestoggle" onClick={() => setMovesOpen((v) => !v)} aria-expanded={movesOpen}>
            <span>Moves · {play2.length}</span><span className="gq-movelast">{lastText && `last: ${lastText}`}</span><span aria-hidden>{movesOpen ? "▾" : "▸"}</span>
          </button>
          <div className="gq-cardhead gq-moveshead">Moves</div>
          <div className="gq-movelist" ref={listRef}>
            {rows.length > 0 && <div className="gq-mvrow gq-mvhead" aria-hidden><span>#</span><span>{sideName(0)}</span><span>{sideName(1)}</span></div>}
            {setupN > 0 && <div className="gq-setuprow">Setup · {setupN} placement{setupN > 1 ? "s" : ""}</div>}
            {rows.length === 0 && setupN === 0 && <p className="gq-muted gq-small">No moves yet.</p>}
            {rows.map(([a, b], i) => {
              const lastRow = i === rows.length - 1;
              return (
                <div key={i} className={`gq-mvrow ${i % 2 ? "gq-odd" : ""} ${lastRow ? "gq-lastrow" : ""}`}>
                  <span className="gq-mvn">{i + 1}.</span>{cellOf(a, lastRow && !b)}{cellOf(b, lastRow && !!b)}
                </div>
              );
            })}
            {result && <div className="gq-setuprow gq-overrow">Game over · {endTitle}</div>}
          </div>
        </section>

        <div className={`gq-tools ${newGameReq === undefined ? "gq-tools5" : ""}`}>
          {(() => {
            const can = !!g.stack.length && (pvp || g.stack.some((s) => human[s.turn]));
            return <button type="button" className="gq-tool" onClick={undo} disabled={!can} title={can ? "Undo" : "Nothing to undo yet"} aria-label="Undo"><IconUndo /><span>Undo</span></button>;
          })()}
          <button type="button" className="gq-tool" onClick={() => setViewerWhite((v) => !v)} title="Flip board" aria-label="Flip board"><IconFlip /><span>Flip</span></button>
          <div className="gq-settingswrap">
            <button type="button" className={`gq-tool ${showSettings ? "gq-on" : ""}`} onClick={() => setShowSettings((v) => !v)} title="Display" aria-label="Display" aria-expanded={showSettings}><IconGear /><span>Display</span></button>
            {showSettings && (
              <>
                <div className="gq-scrim" onClick={close} aria-hidden />
                <div className="gq-settings" role="dialog" aria-label="Display">
                  <label>Pieces</label>
                  <Seg label="Pieces" value={settings.pieces} onChange={(v) => settings.setPieces(v)} options={[{ v: "symbols", label: "Symbols" }, { v: "kanji", label: "Kanji" }]} />
                  <label>Short names on pieces</label>
                  <Seg label="Short names on pieces" value={settings.labels ? "on" : "off"} onChange={(v) => settings.setLabels(v === "on")} options={[{ v: "on", label: "Show" }, { v: "off", label: "Hide" }]} />
                  <small className="gq-hint">Hidden when the board is small. Tap any piece to see its name.</small>
                  <label>Tips</label>
                  <Seg label="Tips" value={tips ? "on" : "off"} onChange={(v) => setTipsOn(v === "on")} options={[{ v: "on", label: "On" }, { v: "off", label: "Off" }]} />
                  <button type="button" className="gq-ghost gq-settingsclose" onClick={close}>Close</button>
                </div>
              </>
            )}
          </div>
          {onOpenRules && (() => {
            const st = sel && sel.kind !== "hand" && sel.kind !== "handinfo" ? g.board[sel.sq] : null;
            const type = sel?.kind === "hand" || sel?.kind === "handinfo" ? sel.type : st && st.length ? Math.abs(st[st.length - 1]) : undefined;
            return <button type="button" className="gq-tool" onClick={() => onOpenRules(type, st?.length)} title="Rules" aria-label="Rules"><IconHelp /><span>Rules</span></button>;
          })()}
          {newGameReq === undefined && <button type="button" className="gq-tool gq-tool-wide" onClick={() => setAskNew(true)} title="New game" aria-label="New game"><IconPlus /><span>New game</span></button>}
        </div>
      </aside>
    </div>
  );
}
