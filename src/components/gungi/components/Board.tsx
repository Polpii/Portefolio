import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import type { Move } from "../engine/game";
import { sqName } from "../engine/pieces";
import { Disc, Tower, towerLabel } from "./Tower";

/**
 * Board marks.
 * move / drop / jump: a dot (a diamond for a jump) on an empty square
 * capture: vermilion corner wedges, a tint and a "×" badge (a shape, not only a colour)
 * stack: an ink ring around the piece and a "+" badge (the piece climbs on top: on your piece or on an enemy)
 * betray: a "⇄" badge
 * a square with several actions (capture and stack): one pill badge "× +", no ring (tapping it asks which)
 * blocked: an enemy tower too tall to take (dashed ring and a lock, bottom-left)
 * noland: your own piece the selected piece reaches but cannot climb on (dashed ring and a "no" badge)
 * peek: hollow rings, where an inspected piece could go; not clickable
 * zone, from: setup and diagram helpers
 */
export type Mark = "move" | "capture" | "stack" | "drop" | "jump" | "zone" | "blocked" | "noland" | "from" | "betray" | "peek";

export interface PopOption { label: string; sub: string; tone?: "cap" | "stk" | "bet" | "mv"; primary?: boolean; pick: () => void }
export interface Popover { sq: number; from?: number | null; title?: string; options: PopOption[]; ghost?: { piece: number; height: number } | null }

export interface BoardProps {
  board: number[][];
  viewerWhite?: boolean;
  marks?: Map<number, Mark[]>;
  selected?: number | null;
  /** how the selected square is drawn: a piece you will move, or a piece you only look at */
  selectStyle?: "sel" | "peek";
  lastMove?: Move | null;
  /** the last move was the opponent's: a slower slide, a pulse on the square and (with lastArrow) an arrow */
  lastByOpponent?: boolean;
  /** draw an arrow for the last move (from-square to to-square); a placement gets a dashed square instead */
  lastArrow?: boolean;
  /** the enemy pieces removed by the last move (a capture), drawn fading out under the mover */
  lastCaptured?: number[] | null;
  /** the last move turned enemy pieces (a small "⇄" on its square) */
  lastBetray?: boolean;
  animId?: number;
  danger?: number | null;
  /** squares of the pieces attacking the Marshal on `danger` (red rings and arrows) */
  attackers?: number[];
  /** a "CHECK" tag on the Marshal's square */
  checkTag?: boolean;
  /** a pill at the top of the board ("Your Marshal is under attack") */
  pill?: string | null;
  onSquare?: (sq: number) => void;
  interactive?: boolean;
  /** your pieces that can move (pointer cursor, hover lift, drag) */
  selectable?: Set<number>;
  /** Marshal attacked: your pieces that cannot help are dimmed, the ones that can get a dashed ring */
  helpers?: { can: Set<number>; cannot: Set<number> } | null;
  /** a faint copy of the selected piece, shown when the mouse is over an empty target */
  ghostPiece?: number | null;
  popover?: Popover | null;
  onClosePopover?: () => void;
  /** a short shake of the piece on this square (a tap that cannot do anything) */
  nudge?: { sq: number; id: number } | null;
  /** a short message near a square ("Classic bot took your Soldier", "Too tall to take") */
  toast?: { sq: number; text: string; id: number; piece?: number; ms?: number } | null;
  /** a dashed line after this board row (0..8) with a label: the edge of the drop area */
  zoneEdge?: { row: number; side: number; label: string } | null;
  /** a card beside a square (what is inside a tower); never over the square itself */
  callout?: { sq: number; node: ReactNode } | null;
  /** a short flash on a square (a selection dropped on purpose) */
  flash?: { sq: number; id: number } | null;
  /** placing from the hand: the stack marks are drawn lighter, so the empty squares stand out */
  placing?: boolean;
  /** drag a piece: called when a drag starts (more than 8 px) and when it is dropped (null = outside the board) */
  onDragStart?: (sq: number) => void;
  onDrop?: (from: number, to: number | null) => void;
  coords?: boolean;
  crop?: { x0: number; x1: number; y0: number; y1: number };
  size?: "full" | "mini";
  /** small names on the pieces (full boards only by default) */
  labels?: boolean;
  overlay?: ReactNode;
  label?: string;
}

/** display position (row from the top, column from the left) of a square */
export function displayPos(sq: number, viewerWhite: boolean, crop = { x0: 0, x1: 8, y0: 0, y1: 8 }) {
  const x = sq % 9, y = (sq / 9) | 0;
  return viewerWhite ? { r: crop.y1 - y, c: x - crop.x0 } : { r: y - crop.y0, c: crop.x1 - x };
}

const MARK_TEXT: [Mark, string][] = [
  ["capture", ", capture"], ["betray", ", betrayal possible"], ["stack", ", build a tower here"], ["blocked", ", too tall to take"],
  ["noland", ", cannot climb here"], ["move", ", move here"], ["jump", ", jump here"], ["drop", ", place here"],
];

const TONE_ICON: Record<NonNullable<PopOption["tone"]>, ReactNode> = {
  cap: <span aria-hidden>×</span>,
  stk: <span aria-hidden>+</span>,
  bet: <span aria-hidden>⇄</span>,
  mv: <span aria-hidden>→</span>,
};

/** the badge of a target square: one symbol, or a pill when the square offers several actions */
export function MarkBadge({ cap, stk, bet }: { cap?: boolean; stk?: boolean; bet?: boolean }) {
  const segs: [string, string][] = [];
  if (cap) segs.push(["cap", "×"]);
  if (stk) segs.push(["stk", "+"]);
  if (bet) segs.push(["bet", "⇄"]);
  if (!segs.length) return null;
  if (segs.length === 1) return <span className={`gq-mkbadge gq-mkbadge-${segs[0][0]}`} aria-hidden>{segs[0][1]}</span>;
  return (
    <span className="gq-mkbadge gq-mkbadge-both" aria-hidden>
      {segs.map(([k, s]) => <span key={k} className={`gq-seg-${k}`}>{s}</span>)}
    </span>
  );
}

export function Board({
  board, viewerWhite = true, marks, selected = null, selectStyle = "sel", lastMove = null, lastByOpponent = false, lastArrow = false,
  lastCaptured = null, lastBetray = false, animId = 0, danger = null,
  attackers, checkTag = false, pill = null, onSquare, interactive = false, selectable, helpers = null, ghostPiece = null, popover = null, onClosePopover,
  nudge = null, toast = null, zoneEdge = null, callout = null, flash = null, placing = false, onDragStart, onDrop,
  coords = true, crop = { x0: 0, x1: 8, y0: 0, y1: 8 }, size = "full", labels, overlay, label = "Gungi board",
}: BoardProps) {
  const cols = crop.x1 - crop.x0 + 1, rows = crop.y1 - crop.y0 + 1;
  const showLabels = labels ?? size === "full";
  const popRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const attackSet = new Set(attackers ?? []);
  const drag = useRef<{ from: number; x: number; y: number; started: boolean; cell: number } | null>(null);
  const suppressClick = useRef(false);
  const [dragPos, setDragPos] = useState<{ from: number; x: number; y: number; cell: number } | null>(null);

  // the landing menu: Esc, keys 1-9, and any press outside it
  useEffect(() => {
    if (!popover) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClosePopover?.();
      const n = Number(e.key);
      if (n >= 1 && n <= popover.options.length) { e.preventDefault(); popover.options[n - 1].pick(); }
    };
    const onDown = (e: PointerEvent) => {
      if (popRef.current && e.target instanceof Node && popRef.current.contains(e.target)) return;
      onClosePopover?.();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    popRef.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown, true); };
  }, [popover, onClosePopover]);

  // drag a piece: the disc follows the pointer, the drop square comes from the element under it
  const startDrag = (e: RPointerEvent, sq: number) => {
    if (!onDrop || !selectable?.has(sq) || e.button !== 0) return;
    const rect = gridRef.current?.getBoundingClientRect();
    drag.current = { from: sq, x: e.clientX, y: e.clientY, started: false, cell: rect ? rect.width / cols : 48 };
    const move = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      if (!d.started) {
        if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 8) return;
        d.started = true;
        onDragStart?.(d.from);
      }
      setDragPos({ from: d.from, x: ev.clientX, y: ev.clientY, cell: d.cell });
    };
    const end = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      const d = drag.current;
      drag.current = null;
      if (!d?.started) return;
      setDragPos(null);
      suppressClick.current = true;
      setTimeout(() => { suppressClick.current = false; }, 0);
      if (ev.type === "pointercancel") { onDrop(d.from, null); return; }
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-sq]");
      const to = el && gridRef.current?.contains(el) ? Number(el.dataset.sq) : null;
      onDrop(d.from, to);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const cells: ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = viewerWhite ? crop.x0 + c : crop.x1 - c;
      const y = viewerWhite ? crop.y1 - r : crop.y0 + r;
      const sq = y * 9 + x;
      const t = board[sq];
      const mk = marks?.get(sq) ?? [];
      const has = (m: Mark) => mk.includes(m);
      const isLastTo = !!lastMove && lastMove.k !== "done" && lastMove.to === sq;
      const isLastFrom = !!lastMove && lastMove.k === "m" && lastMove.from === sq;
      let anim: CSSProperties | undefined;
      let animClass = "";
      if (isLastTo && lastMove) {
        if (lastMove.k === "m") {
          const a = displayPos(lastMove.from, viewerWhite, crop), b = displayPos(sq, viewerWhite, crop);
          anim = { ["--fx" as string]: a.c - b.c, ["--fy" as string]: a.r - b.r } as CSSProperties;
          animClass = lastByOpponent ? "gq-anim-slide gq-anim-slow" : "gq-anim-slide";
        } else animClass = lastByOpponent ? "gq-anim-drop gq-anim-slow" : "gq-anim-drop";
      }
      const nudged = !!nudge && nudge.sq === sq;
      const cap = has("capture"), stk = has("stack"), bet = has("betray");
      const target = has("move") || has("drop") || has("jump") || cap || stk || bet;
      const ring = (stk || bet) && !cap;
      const cls = [
        "gq-cell", (x + y) % 2 === 1 ? "gq-light" : "gq-dark",
        selected === sq ? (selectStyle === "peek" ? "gq-peeksel" : "gq-sel") : "",
        isLastTo ? "gq-last gq-lastto" : isLastFrom ? "gq-last gq-lastfrom" : "",
        isLastTo && lastArrow && lastMove?.k === "d" ? "gq-lastdrop" : "",
        danger === sq ? "gq-danger" : "",
        attackSet.has(sq) ? "gq-attacker" : "",
        t.length ? "gq-occ" : "",
        target ? "gq-target" : "",
        selectable?.has(sq) ? "gq-selectable" : "",
        helpers?.can.has(sq) ? "gq-canhelp" : helpers?.cannot.has(sq) ? "gq-cantmove" : "",
        popover?.sq === sq ? "gq-poptarget" : "",
        dragPos?.from === sq ? "gq-dragging" : "",
        ...mk.map((m) => `gq-mk-${m}`),
        interactive ? "gq-click" : "",
      ].join(" ");
      const markText = MARK_TEXT.find(([m]) => has(m))?.[1] ?? "";
      const content = (
        <>
          {cap && <span className="gq-capfx" aria-hidden />}
          {isLastTo && <span className="gq-lastbrackets" aria-hidden />}
          {isLastTo && lastMove?.k === "m" && lastMove.mode === 1 && lastCaptured && lastCaptured.length > 0 && (
            <span key={`c${animId}`} className="gq-captured" aria-hidden><Tower tower={lastCaptured} labels={false} /></span>
          )}
          {t.length > 0 && (
            <span key={isLastTo ? `a${animId}` : nudged ? `n${nudge!.id}` : "s"} className={`gq-towerwrap ${animClass} ${nudged ? "gq-nudge" : ""}`} style={anim}>
              <Tower tower={t} labels={showLabels} />
            </span>
          )}
          {!t.length && ghostPiece != null && (has("move") || has("drop") || has("jump")) && (
            <span className="gq-ghostpc" aria-hidden><Disc piece={ghostPiece} label={false} style={{ transform: "translate(-50%, -50%)" }} /></span>
          )}
          {popover?.sq === sq && popover.ghost && (
            <span className="gq-popghost" aria-hidden>
              <Disc piece={popover.ghost.piece} label={false} style={{ transform: "translate(-50%, -50%)" }} />
              <span className="gq-badge">{popover.ghost.height}</span>
            </span>
          )}
          {isLastTo && lastMove?.k === "m" && lastMove.mode === 1 && <span key={`b${animId}`} className="gq-burst" aria-hidden />}
          {isLastTo && lastByOpponent && <span key={`p${animId}`} className="gq-lastpulse" aria-hidden />}
          {isLastTo && lastBetray && <span className="gq-betraytag" aria-hidden>⇄</span>}
          {ring && <span className="gq-mkring" aria-hidden />}
          {(has("blocked") || has("noland")) && <span className="gq-mkring gq-mkring-blocked" aria-hidden />}
          {helpers?.can.has(sq) && <span className="gq-helpring" aria-hidden />}
          <MarkBadge cap={cap} stk={stk} bet={bet} />
          {!cap && !stk && !bet && has("noland") && <span className="gq-mkbadge gq-mkbadge-no" aria-hidden><NoGlyph /></span>}
          {has("blocked") && <span className="gq-mkbadge gq-mkbadge-lock" aria-hidden><LockGlyph /></span>}
          {attackSet.has(sq) && <span className="gq-attring" aria-hidden />}
          {danger === sq && <span className="gq-dangerring" aria-hidden />}
          {danger === sq && checkTag && <span className="gq-checktag" aria-hidden>CHECK</span>}
          {flash?.sq === sq && <span key={`f${flash.id}`} className="gq-sqflash" aria-hidden />}
          <span className="gq-markdot" aria-hidden />
          {coords && c === 0 && <span className="gq-crank" aria-hidden>{y + 1}</span>}
          {coords && r === rows - 1 && <span className="gq-cfile" aria-hidden>{"abcdefghi"[x]}</span>}
        </>
      );
      const title = t.length ? towerLabel(t) : undefined;
      cells.push(
        interactive ? (
          <button key={sq} type="button" className={cls} onClick={() => { if (!suppressClick.current) onSquare?.(sq); }}
            onPointerDown={(e) => startDrag(e, sq)} title={title} aria-label={`${sqName(sq)}: ${towerLabel(t)}${markText}`} data-sq={sq}>
            {content}
          </button>
        ) : (
          <div key={sq} className={cls} data-sq={sq} title={size === "full" ? title : undefined}>
            {content}
          </div>
        ),
      );
    }
  }

  // the landing menu: beside the target square, never over it (on phones a sheet at the bottom of the screen, see the CSS)
  let pop: ReactNode = null;
  if (popover) {
    const p = displayPos(popover.sq, viewerWhite, crop);
    const f = popover.from != null ? displayPos(popover.from, viewerWhite, crop) : null;
    let right = p.c <= (cols - 1) / 2;
    if (f && Math.abs(f.r - p.r) <= 2 && (right ? f.c > p.c : f.c < p.c)) right = !right; // keep the moving piece visible
    if (right && p.c >= cols - 1) right = false;
    if (!right && p.c <= 0) right = true;
    const cy = ((p.r + 0.5) / rows) * 100;
    const cardTop = Math.min(78, Math.max(22, cy));
    const sideX = right ? ((p.c + 1) / cols) * 100 : (p.c / cols) * 100;
    pop = (
      <>
        <span className={`gq-popcaret ${right ? "gq-r" : "gq-l"}`} style={{ left: `${sideX}%`, top: `${cy}%` }} aria-hidden />
        <div ref={popRef} className={`gq-pop ${right ? "gq-pop-r" : "gq-pop-l"}`} style={{ left: `${sideX}%`, top: `${cardTop}%` }}
          role="menu" aria-label={popover.title ?? "Choose how to land"}>
          {popover.title && <div className="gq-poptitle">{popover.title}</div>}
          {popover.options.map((o, i) => (
            <button key={i} type="button" role="menuitem" className={`gq-popbtn gq-tone-${o.tone ?? "mv"} ${o.primary ? "gq-popprimary" : ""}`} onClick={o.pick}>
              <span className="gq-popicon">{TONE_ICON[o.tone ?? "mv"]}</span>
              <span className="gq-poptext"><b>{o.label}</b>{o.sub && <span>{o.sub}</span>}</span>
              <kbd className="gq-popkey" aria-hidden>{i + 1}</kbd>
            </button>
          ))}
          <button type="button" role="menuitem" className="gq-popcancel" onClick={() => onClosePopover?.()}>Cancel</button>
        </div>
      </>
    );
  }

  // a card beside a square (tower contents): on the side with fewer marks, so it hides as few targets as possible
  let calloutEl: ReactNode = null;
  if (callout && !popover) {
    const p = displayPos(callout.sq, viewerWhite, crop);
    const count = (dir: 1 | -1) => {
      let n = 0;
      for (let dc = 1; dc <= 3; dc++) for (let dr = -1; dr <= 2; dr++) {
        const c = p.c + dir * dc, rr = p.r + dr;
        if (c < 0 || c >= cols || rr < 0 || rr >= rows) continue;
        const x = viewerWhite ? crop.x0 + c : crop.x1 - c, y = viewerWhite ? crop.y1 - rr : crop.y0 + rr;
        if ((marks?.get(y * 9 + x) ?? []).length) n++;
      }
      return n;
    };
    // it needs about three squares of room: near an edge it goes to the other side
    let right = count(1) <= count(-1);
    if (p.c > cols - 4) right = false;
    if (p.c < 3) right = true;
    const sideX = right ? ((p.c + 1) / cols) * 100 : (p.c / cols) * 100;
    const top = Math.min(80, Math.max(10, ((p.r + 0.5) / rows) * 100));
    calloutEl = <div className={`gq-callout ${right ? "gq-pop-r" : "gq-pop-l"}`} style={{ left: `${sideX}%`, top: `${top}%` }}>{callout.node}</div>;
  }

  // arrows: from the attackers to the Marshal (red), and the opponent's last move (ink)
  const lines: ReactNode[] = [];
  const arrowLine = (from: number, to: number, key: string, marker: string, cls = "") => {
    const s = displayPos(from, viewerWhite, crop), m = displayPos(to, viewerWhite, crop);
    const x1 = s.c + 0.5, y1 = s.r + 0.5, x2 = m.c + 0.5, y2 = m.r + 0.5;
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const k = 0.44 / d; // start and stop at the edge of the discs
    return <line key={key} className={cls} x1={x1 + (x2 - x1) * k} y1={y1 + (y2 - y1) * k} x2={x2 - (x2 - x1) * k} y2={y2 - (y2 - y1) * k} markerEnd={`url(#${marker})`} />;
  };
  if (danger !== null && attackers && attackers.length) for (const a of attackers) lines.push(arrowLine(a, danger, `a${a}`, "gq-arrowhead"));
  if (lastArrow && lastMove?.k === "m") lines.push(arrowLine(lastMove.from, lastMove.to, `l${animId}`, "gq-lastarrowhead", "gq-lastarrow"));
  const arrows = lines.length ? (
    <svg className="gq-arrows" viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" aria-hidden>
      <defs>
        <marker id="gq-arrowhead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#c8322b" />
        </marker>
        <marker id="gq-lastarrowhead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3" markerHeight="3" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#1d1b18" />
        </marker>
      </defs>
      {lines}
    </svg>
  ) : null;

  // the edge of the drop area
  let edge: ReactNode = null;
  if (zoneEdge) {
    const beyond = zoneEdge.row + (zoneEdge.side === 0 ? 1 : -1);
    if (beyond >= crop.y0 && beyond <= crop.y1) {
      const ra = viewerWhite ? crop.y1 - zoneEdge.row : zoneEdge.row - crop.y0;
      const rb = viewerWhite ? crop.y1 - beyond : beyond - crop.y0;
      const top = (Math.max(ra, rb) / rows) * 100;
      edge = <div className={`gq-zoneedge ${rb < ra ? "gq-up" : "gq-down"}`} style={{ top: `${top}%` }} aria-hidden><span>{zoneEdge.label}</span></div>;
    }
  }

  let toastEl: ReactNode = null;
  if (toast) {
    const p = displayPos(toast.sq, viewerWhite, crop);
    const left = Math.min(78, Math.max(22, ((p.c + 0.5) / cols) * 100));
    const below = p.r < 1; // on the top row the message goes under the square
    toastEl = (
      <div key={toast.id} className={`gq-toast ${below ? "gq-below" : ""}`} role="status"
        style={{ left: `${left}%`, top: `${((below ? p.r + 1 : p.r) / rows) * 100}%`, ["--gq-toast-ms" as string]: `${toast.ms ?? 2200}ms` } as CSSProperties}>
        {toast.piece != null && <span className="gq-toastdisc"><Disc piece={toast.piece} label={false} /></span>}
        {toast.text}
      </div>
    );
  }

  return (
    <div className={`gq-boardwrap gq-${size} ${placing ? "gq-placing" : ""}`} role={interactive ? "grid" : "img"} aria-label={label}
      style={size === "mini" ? { maxWidth: cols * 40 } : undefined}>
      <div ref={gridRef} className="gq-board" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, aspectRatio: `${cols} / ${rows}`, ["--cols" as string]: cols, ["--rows" as string]: rows } as CSSProperties}>
        {cells}
        {cols === 9 && rows === 9 && [[3, 3], [6, 3], [3, 6], [6, 6]].map(([a, b]) => (
          <span key={`${a}${b}`} className="gq-star" style={{ left: `${(a / 9) * 100}%`, top: `${(b / 9) * 100}%` }} aria-hidden />
        ))}
        {edge}
        {arrows}
        {pill && <div className="gq-boardpill" role="alert">{pill}</div>}
        {calloutEl}
        {toastEl}
        {pop}
        {overlay}
      </div>
      {dragPos && (
        <span className="gq-dragpc" aria-hidden style={{ left: dragPos.x, top: dragPos.y, width: dragPos.cell, height: dragPos.cell }}>
          <Tower tower={board[dragPos.from]} labels={false} />
        </span>
      )}
    </div>
  );
}

export function LockGlyph() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden><rect x="3.5" y="7" width="9" height="7" rx="1.5" fill="currentColor" /><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
  );
}
function NoGlyph() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden><circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M4.4 11.6 11.6 4.4" stroke="currentColor" strokeWidth="2" /></svg>
  );
}
