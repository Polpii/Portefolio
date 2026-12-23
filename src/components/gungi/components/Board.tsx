import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Move } from "../engine/game";
import { sqName } from "../engine/pieces";
import { Tower, towerLabel } from "./Tower";

export type Mark = "move" | "capture" | "stack" | "drop" | "jump" | "zone" | "blocked" | "from";

export interface PopOption { label: string; sub: string; tone?: "cap" | "stk" | "bet" | "mv"; pick: () => void }

export interface BoardProps {
  board: number[][];
  viewerWhite?: boolean;
  marks?: Map<number, Mark[]>;
  selected?: number | null;
  lastMove?: Move | null;
  animId?: number;
  danger?: number | null;
  onSquare?: (sq: number) => void;
  interactive?: boolean;
  popover?: { sq: number; options: PopOption[] } | null;
  onClosePopover?: () => void;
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

export function Board({
  board, viewerWhite = true, marks, selected = null, lastMove = null, animId = 0, danger = null, onSquare, interactive = false,
  popover = null, onClosePopover, coords = true, crop = { x0: 0, x1: 8, y0: 0, y1: 8 }, size = "full", labels, overlay, label = "Gungi board",
}: BoardProps) {
  const cols = crop.x1 - crop.x0 + 1, rows = crop.y1 - crop.y0 + 1;
  const showLabels = labels ?? size === "full";
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popover) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClosePopover?.(); };
    window.addEventListener("keydown", onKey);
    popRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [popover, onClosePopover]);

  const cells: ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = viewerWhite ? crop.x0 + c : crop.x1 - c;
      const y = viewerWhite ? crop.y1 - r : crop.y0 + r;
      const sq = y * 9 + x;
      const t = board[sq];
      const mk = marks?.get(sq) ?? [];
      const isLastTo = !!lastMove && lastMove.k !== "done" && lastMove.to === sq;
      const isLastFrom = !!lastMove && lastMove.k === "m" && lastMove.from === sq;
      let anim: CSSProperties | undefined;
      let animClass = "";
      if (isLastTo && lastMove) {
        if (lastMove.k === "m") {
          const a = displayPos(lastMove.from, viewerWhite, crop), b = displayPos(sq, viewerWhite, crop);
          anim = { ["--fx" as string]: a.c - b.c, ["--fy" as string]: a.r - b.r } as CSSProperties;
          animClass = "gq-anim-slide";
        } else animClass = "gq-anim-drop";
      }
      const light = (x + y) % 2 === 1;
      const cls = [
        "gq-cell", light ? "gq-light" : "gq-dark",
        selected === sq ? "gq-sel" : "",
        isLastTo || isLastFrom ? "gq-last" : "",
        danger === sq ? "gq-danger" : "",
        ...mk.map((m) => `gq-mk-${m}`),
        interactive ? "gq-click" : "",
      ].join(" ");
      const markText = mk.includes("capture") ? ", capture" : mk.includes("stack") ? ", stack" : mk.includes("move") || mk.includes("drop") ? ", can move here" : "";
      const content = (
        <>
          {t.length > 0 && (
            <span key={isLastTo ? `a${animId}` : "s"} className={`gq-towerwrap ${animClass}`} style={anim}>
              <Tower tower={t} labels={showLabels} />
            </span>
          )}
          {isLastTo && lastMove?.k === "m" && lastMove.mode === 1 && <span key={`b${animId}`} className="gq-burst" aria-hidden />}
          <span className="gq-markdot" aria-hidden />
          {coords && c === 0 && <span className="gq-crank" aria-hidden>{y + 1}</span>}
          {coords && r === rows - 1 && <span className="gq-cfile" aria-hidden>{"abcdefghi"[x]}</span>}
        </>
      );
      const title = t.length ? towerLabel(t) : undefined;
      cells.push(
        interactive ? (
          <button key={sq} type="button" className={cls} onClick={() => onSquare?.(sq)} title={title} aria-label={`${sqName(sq)}: ${towerLabel(t)}${markText}`} data-sq={sq}>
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

  let pop: ReactNode = null;
  if (popover) {
    const p = displayPos(popover.sq, viewerWhite, crop);
    const left = ((p.c + 0.5) / cols) * 100, top = ((p.r + 0.5) / rows) * 100;
    pop = (
      <div className="gq-popwrap" onClick={onClosePopover}>
        <div ref={popRef} className={`gq-pop ${top < 40 ? "gq-pop-below" : "gq-pop-above"}`} style={{ left: `${Math.min(78, Math.max(22, left))}%`, top: `${top}%` }}
          onClick={(e) => e.stopPropagation()} role="menu" aria-label="Choose how to land">
          {popover.options.map((o, i) => (
            <button key={i} type="button" role="menuitem" className={`gq-popbtn gq-tone-${o.tone ?? "mv"}`} onClick={o.pick}>
              <b>{o.label}</b>
              <span>{o.sub}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`gq-boardwrap gq-${size}`} role={interactive ? "grid" : "img"} aria-label={label}
      style={size === "mini" ? { maxWidth: cols * 40 } : undefined}>
      <div className="gq-board" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, aspectRatio: `${cols} / ${rows}`, ["--cols" as string]: cols, ["--rows" as string]: rows } as CSSProperties}>
        {cells}
        {cols === 9 && rows === 9 && [[3, 3], [6, 3], [3, 6], [6, 6]].map(([a, b]) => (
          <span key={`${a}${b}`} className="gq-star" style={{ left: `${(a / 9) * 100}%`, top: `${(b / 9) * 100}%` }} aria-hidden />
        ))}
        {pop}
        {overlay}
      </div>
    </div>
  );
}
