import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Move } from "../engine/game";
import { sqName } from "../engine/pieces";
import { Tower, towerLabel } from "./Tower";

export type Mark = "move" | "capture" | "stack" | "drop" | "jump" | "zone" | "blocked" | "from" | "path";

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
  /** rows (0..8 in board coordinates) or columns to show, for cropped diagrams */
  crop?: { x0: number; x1: number; y0: number; y1: number };
  size?: "full" | "mini";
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
  popover = null, onClosePopover, coords = true, crop = { x0: 0, x1: 8, y0: 0, y1: 8 }, size = "full", overlay, label = "Gungi board",
}: BoardProps) {
  const cols = crop.x1 - crop.x0 + 1, rows = crop.y1 - crop.y0 + 1;
  const cells: ReactNode[] = [];
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popover) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClosePopover?.(); };
    window.addEventListener("keydown", onKey);
    popRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [popover, onClosePopover]);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = viewerWhite ? crop.x0 + c : crop.x1 - c;
      const y = viewerWhite ? crop.y1 - r : crop.y0 + r;
      const sq = y * 9 + x;
      const t = board[sq];
      const mk = marks?.get(sq) ?? [];
      const isLastTo = lastMove && lastMove.k !== "done" && lastMove.to === sq;
      const isLastFrom = lastMove && lastMove.k === "m" && lastMove.from === sq;
      let anim: CSSProperties | undefined;
      let animClass = "";
      if (isLastTo && lastMove) {
        if (lastMove.k === "m") {
          const a = displayPos(lastMove.from, viewerWhite, crop), b = displayPos(sq, viewerWhite, crop);
          anim = { ["--fx" as string]: a.c - b.c, ["--fy" as string]: a.r - b.r } as CSSProperties;
          animClass = "gq-anim-slide";
        } else animClass = "gq-anim-drop";
      }
      const cls = [
        "gq-cell",
        (x + y) % 2 ? "gq-alt" : "",
        selected === sq ? "gq-sel" : "",
        isLastTo || isLastFrom ? "gq-last" : "",
        danger === sq ? "gq-danger" : "",
        ...mk.map((m) => `gq-mk-${m}`),
        interactive ? "gq-click" : "",
        y <= 2 ? "gq-homeW" : y >= 6 ? "gq-homeB" : "",
      ].join(" ");
      const markText = mk.includes("capture") ? ", capture possible" : mk.includes("stack") ? ", stack possible" : mk.includes("move") || mk.includes("drop") ? ", legal target" : "";
      const content = (
        <>
          {t.length > 0 && (
            <span key={isLastTo ? `a${animId}` : "s"} className={`gq-towerwrap ${animClass}`} style={anim}>
              <Tower tower={t} viewerWhite={viewerWhite} />
            </span>
          )}
          {isLastTo && lastMove?.k === "m" && lastMove.mode === 1 && <span key={`b${animId}`} className="gq-burst" aria-hidden />}
          <span className="gq-markdot" aria-hidden />
        </>
      );
      cells.push(
        interactive ? (
          <button key={sq} type="button" className={cls} onClick={() => onSquare?.(sq)} aria-label={`${sqName(sq)}: ${towerLabel(t)}${markText}`} data-sq={sq}>
            {content}
          </button>
        ) : (
          <div key={sq} className={cls} data-sq={sq} aria-hidden>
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
        <div ref={popRef} className={`gq-pop ${top < 40 ? "gq-pop-below" : "gq-pop-above"}`} style={{ left: `${Math.min(80, Math.max(20, left))}%`, top: `${top}%` }}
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

  const files = Array.from({ length: cols }, (_, c) => "abcdefghi"[viewerWhite ? crop.x0 + c : crop.x1 - c]);
  const ranks = Array.from({ length: rows }, (_, r) => String((viewerWhite ? crop.y1 - r : crop.y0 + r) + 1));
  return (
    <div className={`gq-boardwrap gq-${size} ${coords && size === "full" ? "gq-hascoords" : ""}`} role={interactive ? "grid" : "img"} aria-label={label}
      style={size === "mini" ? { maxWidth: cols * 46 + 12 } : undefined}>
      <div className="gq-boardframe">
        <div className="gq-board" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, aspectRatio: `${cols} / ${rows}` }}>
          {cells}
          {pop}
          {overlay}
        </div>
        {coords && size === "full" && (
          <>
            <div className="gq-files" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} aria-hidden>{files.map((f) => <span key={f}>{f}</span>)}</div>
            <div className="gq-ranks" style={{ gridTemplateRows: `repeat(${rows}, 1fr)` }} aria-hidden>{ranks.map((f) => <span key={f}>{f}</span>)}</div>
          </>
        )}
      </div>
    </div>
  );
}
