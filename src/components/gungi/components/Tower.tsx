import type { CSSProperties } from "react";
import { KANJI } from "../engine/game";
import { PIECES, SIDE_NAME } from "../engine/pieces";

/** One disc. `up` = the owner's forward direction points up on screen. */
export function Disc({ piece, up, style, className = "" }: { piece: number; up: boolean; style?: CSSProperties; className?: string }) {
  const white = piece > 0;
  return (
    <span className={`gq-disc ${white ? "gq-w" : "gq-b"} ${up ? "gq-up" : "gq-down"} ${className}`} style={style}>
      <span className="gq-kanji">{KANJI[Math.abs(piece)]}</span>
    </span>
  );
}

export function towerLabel(t: number[]) {
  if (!t.length) return "empty";
  const top = t[t.length - 1];
  const name = `${SIDE_NAME[top > 0 ? 0 : 1]} ${PIECES[Math.abs(top)].name}`;
  if (t.length === 1) return name;
  const below = t.slice(0, -1).map((q) => `${SIDE_NAME[q > 0 ? 0 : 1]} ${PIECES[Math.abs(q)].name}`).reverse().join(", then ");
  return `${name} on top of a tower of ${t.length} (below: ${below})`;
}

/**
 * A tower: the lower pieces show as rims under the top disc, and a badge gives the height.
 * `viewerWhite` = the board is seen from White's side (White's forward = up).
 */
export function Tower({ tower, viewerWhite = true, badge = true }: { tower: number[]; viewerWhite?: boolean; badge?: boolean }) {
  const n = tower.length;
  if (!n) return null;
  return (
    <span className={`gq-tower gq-h${n}`}>
      {tower.map((q, i) => {
        const off = ((n - 1) / 2 - i) * 9; // % of the cell; positive = lower on screen
        const isTop = i === n - 1;
        return (
          <Disc key={i} piece={q} up={(q > 0) === viewerWhite} className={isTop ? "gq-top" : "gq-under"}
            style={{ transform: `translate(-50%, calc(-50% + ${off}%))`, zIndex: i + 1 }} />
        );
      })}
      {badge && n > 1 && <span className={`gq-badge gq-badge${n}`} aria-hidden>{n}</span>}
    </span>
  );
}
