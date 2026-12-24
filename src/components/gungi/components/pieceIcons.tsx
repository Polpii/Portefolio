/**
 * Piece pictograms, drawn for this project (simple shapes, 100 x 100 view box, currentColor).
 * Bold silhouettes so they stay readable on a phone-sized board.
 */
import type { ReactElement } from "react";

function star(cx: number, cy: number, R: number, r: number, n: number, rot = -90) {
  const pts: string[] = [];
  for (let i = 0; i < 2 * n; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180, rr = i % 2 ? r : R;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return "M" + pts.join(" L") + " Z";
}
const circle = (cx: number, cy: number, r: number) => `M${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} Z`;
const S = { stroke: "currentColor", fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const ICONS: Record<number, ReactElement> = {
  // 1 Marshal: crown
  1: (
    <g>
      <path d="M17 72 L12 36 L33 52 L50 26 L67 52 L88 36 L83 72 Z" fill="currentColor" />
      <rect x="17" y="76" width="66" height="10" rx="3" fill="currentColor" />
      <circle cx="12" cy="33" r="6" fill="currentColor" /><circle cx="50" cy="22" r="6" fill="currentColor" /><circle cx="88" cy="33" r="6" fill="currentColor" />
    </g>
  ),
  // 2 General: star
  2: <path d={star(50, 54, 42, 17, 5)} fill="currentColor" />,
  // 3 Lieutenant: double chevron (rank stripes)
  3: (
    <g {...S} strokeWidth="13">
      <path d="M20 50 L50 26 L80 50" /><path d="M20 78 L50 54 L80 78" />
    </g>
  ),
  // 4 Major: flag
  4: (
    <g>
      <rect x="22" y="12" width="9" height="78" rx="4" fill="currentColor" />
      <path d="M31 16 C48 10 60 26 84 18 L84 52 C60 60 48 44 31 50 Z" fill="currentColor" />
    </g>
  ),
  // 5 Samurai: katana
  5: (
    <g {...S}>
      <path d="M36 66 Q58 46 84 16" strokeWidth="10" />
      <path d="M24 56 L46 78" strokeWidth="9" />
      <path d="M33 69 L16 86" strokeWidth="12" />
    </g>
  ),
  // 6 Lancer: spear
  6: (
    <g>
      <rect x="45.5" y="38" width="9" height="54" rx="4" fill="currentColor" />
      <path d="M50 6 L67 34 L50 46 L33 34 Z" fill="currentColor" />
      <rect x="36" y="44" width="28" height="7" rx="3" fill="currentColor" />
    </g>
  ),
  // 7 Knight: horse head
  7: (
    <path fill="currentColor" fillRule="evenodd"
      d={"M28 90 L28 70 C28 54 33 44 41 35 L37 14 L50 25 C65 24 79 35 84 52 L87 63 C88 67 85 70 81 69 L71 66 L63 58 C60 62 59 66 60 71 C62 78 68 84 74 90 Z " + circle(60, 40, 4.5)} />
  ),
  // 8 Ninja: shuriken
  8: <path d={star(50, 50, 44, 13, 4, -45) + " " + circle(50, 50, 7)} fill="currentColor" fillRule="evenodd" />,
  // 9 Fortress: castle tower
  9: (
    <path fill="currentColor" fillRule="evenodd"
      d="M18 90 V32 H30 V16 H42 V32 H45 V16 H55 V32 H58 V16 H70 V32 H82 V90 Z M41 90 V70 A9 9 0 0 1 59 70 V90 Z" />
  ),
  // 10 Soldier: pawn
  10: (
    <g fill="currentColor">
      <circle cx="50" cy="27" r="14" />
      <path d="M35 58 C38 46 62 46 65 58 L71 76 H29 Z" />
      <rect x="22" y="78" width="56" height="11" rx="4" />
    </g>
  ),
  // 11 Cannon: barrel on a wheel
  11: (
    <g fill="currentColor">
      <path d="M12 60 L74 30 L82 44 L20 74 Z" />
      <rect x="74" y="27" width="12" height="20" rx="3" transform="rotate(-26 80 37)" />
      <path fillRule="evenodd" d={circle(38, 72, 16) + " " + circle(38, 72, 6)} />
    </g>
  ),
  // 12 Archer: bow and arrow
  12: (
    <g {...S}>
      <path d="M36 10 Q84 50 36 90" strokeWidth="9" />
      <path d="M36 10 L36 90" strokeWidth="3.5" />
      <path d="M12 50 L74 50" strokeWidth="7" />
      <path d="M90 50 L72 39 L72 61 Z" fill="currentColor" strokeWidth="4" />
      <path d="M12 50 L4 42 M12 50 L4 58" strokeWidth="5" />
    </g>
  ),
  // 13 Musketeer: musket
  13: (
    <g fill="currentColor">
      <rect x="30" y="36" width="64" height="10" rx="3" />
      <path d="M6 42 L36 34 L42 52 L34 56 L20 74 L8 68 L18 52 Z" />
      <path d="M44 46 L50 60 L58 60 L54 46 Z" />
      <rect x="84" y="30" width="6" height="8" rx="1.5" />
    </g>
  ),
  // 14 Tactician: scroll
  14: (
    <g fill="currentColor" fillRule="evenodd">
      <path d="M26 24 H74 V76 H26 Z M35 38 H65 V44 H35 Z M35 50 H65 V56 H35 Z M35 62 H56 V68 H35 Z" />
      <rect x="18" y="14" width="64" height="14" rx="7" />
      <rect x="18" y="72" width="64" height="14" rx="7" />
    </g>
  ),
};

/** short labels shown on the pieces when there is room */
export const ABBR: Record<number, string> = {
  1: "MAR", 2: "GEN", 3: "LIEUT", 4: "MAJ", 5: "SAM", 6: "LAN", 7: "KNI", 8: "NIN", 9: "FOR", 10: "SOL", 11: "CAN", 12: "ARC", 13: "MUS", 14: "TAC",
};

export function PieceIcon({ type, className }: { type: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden focusable="false">
      {ICONS[type]}
    </svg>
  );
}
