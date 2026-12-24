import { INF, JUMPS, RAYS } from "../engine/game";

/** one line on what standing higher changes for a piece type, in plain words (no "tier") */
export function tierNote(type: number, t: number): string {
  if (t <= 1) return "";
  const short = RAYS[type].some(([, b]) => b !== INF);
  const unlock = (JUMPS[type] ?? []).filter(([, , lo]) => lo === t);
  const bits: string[] = [];
  if (short) bits.push(`each step can go ${t - 1} square${t > 2 ? "s" : ""} farther`);
  if (unlock.length) bits.push(`it unlocks ${unlock.length > 1 ? "longer jumps" : "a longer jump"}`);
  bits.push(`it can capture towers up to ${t} high`);
  return `On a tower of ${t}: ${bits.join(", ")}.`;
}

/** the card's subline: where the piece stands, in plain words */
export function tierLine(type: number, t: number): string {
  if (t <= 1) return "On the ground";
  const short = RAYS[type].some(([, b]) => b !== INF);
  const jump = (JUMPS[type] ?? []).some(([, , lo]) => lo === t) ? " · gets a longer jump" : "";
  return `On a tower of ${t}${short ? `: steps go ${t - 1} farther` : ""} · can capture towers up to ${t} high${jump}`;
}
