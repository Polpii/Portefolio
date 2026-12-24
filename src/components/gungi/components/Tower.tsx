import type { CSSProperties } from "react";
import { KANJI } from "../engine/game";
import { PIECES, SIDE_NAME } from "../engine/pieces";
import { ABBR, PieceIcon } from "./pieceIcons";
import { useSettings } from "./settings";

/** one piece token: symbol (or kanji), with its short name when there is room */
export function Disc({ piece, style, className = "", label = true }: { piece: number; style?: CSSProperties; className?: string; label?: boolean }) {
  const { pieces, labels } = useSettings();
  const t = Math.abs(piece);
  const lab = label && labels;
  return (
    <span className={`gq-disc ${piece > 0 ? "gq-w" : "gq-b"} ${lab ? "gq-labelled" : ""} ${className}`} style={style}>
      {pieces === "kanji" ? <span className="gq-kanji">{KANJI[t]}</span> : <PieceIcon type={t} className="gq-icon" />}
      {lab && <span className={`gq-abbr ${ABBR[t].length > 3 ? "gq-abbr-long" : ""}`}>{ABBR[t]}</span>}
    </span>
  );
}

export function pieceName(q: number) {
  return `${SIDE_NAME[q > 0 ? 0 : 1]} ${PIECES[Math.abs(q)].name}`;
}

export function towerLabel(t: number[]) {
  if (!t.length) return "empty";
  const top = t[t.length - 1];
  if (t.length === 1) return pieceName(top);
  const below = t.slice(0, -1).map(pieceName).reverse().join(", then ");
  return `${pieceName(top)}, on a tower of ${t.length} (below: ${below})`;
}

/** a tower: the lower pieces peek out under the top piece; a badge gives the height */
export function Tower({ tower, labels = true }: { tower: number[]; labels?: boolean }) {
  const n = tower.length;
  if (!n) return null;
  return (
    <span className={`gq-tower gq-h${n}`}>
      {tower.map((q, i) => {
        const off = ((n - 1) / 2 - i) * 24; // % of the token; positive = lower on screen: a physical stack
        const top = i === n - 1;
        const same = !top && q > 0 === tower[n - 1] > 0; // same colour as the top piece: a darker rim, so the layer reads as a band
        return (
          <Disc key={i} piece={q} label={top && labels} className={top ? "gq-top" : `gq-under ${same ? "gq-same" : ""}`}
            style={{ transform: `translate(-50%, calc(-50% + ${off}%))`, zIndex: i + 1 }} />
        );
      })}
      {n > 1 && <span className={`gq-badge gq-badge${n}`} aria-hidden>{n}</span>}
    </span>
  );
}
