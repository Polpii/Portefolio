import { ARCHER, CANNON, FORT, GENERAL, KANJI, LANCER, LIEUT, MAJOR, MARSHAL, MUSKET, NINJA, RIDER, SAMURAI, SOLDIER, TACT } from "./game";

export interface PieceInfo {
  type: number;
  kanji: string;
  name: string;
  /** reading of the kanji, for the curious */
  reading: string;
  /** one short sentence for a beginner */
  short: string;
}

export const PIECES: Record<number, PieceInfo> = {
  [MARSHAL]: { type: MARSHAL, kanji: KANJI[MARSHAL], name: "Marshal", reading: "sui", short: "Your king. One step in any direction. If it is captured, you lose." },
  [GENERAL]: { type: GENERAL, kanji: KANJI[GENERAL], name: "General", reading: "taishō", short: "Slides any distance straight (up, down, left, right), or one step diagonally." },
  [LIEUT]: { type: LIEUT, kanji: KANJI[LIEUT], name: "Lieutenant", reading: "chūjō", short: "Slides any distance diagonally, or one step straight." },
  [MAJOR]: { type: MAJOR, kanji: KANJI[MAJOR], name: "Major", reading: "shōshō", short: "One step forward, sideways, back, or diagonally forward." },
  [SAMURAI]: { type: SAMURAI, kanji: KANJI[SAMURAI], name: "Samurai", reading: "samurai", short: "One step forward, back, or diagonally forward." },
  [LANCER]: { type: LANCER, kanji: KANJI[LANCER], name: "Lancer", reading: "yari", short: "Up to two steps forward, one diagonally forward, or one back." },
  [RIDER]: { type: RIDER, kanji: KANJI[RIDER], name: "Knight", reading: "kiba", short: "Up to two steps forward or back, or one step sideways." },
  [NINJA]: { type: NINJA, kanji: KANJI[NINJA], name: "Ninja", reading: "shinobi", short: "Up to two steps along any diagonal." },
  [FORT]: { type: FORT, kanji: KANJI[FORT], name: "Fortress", reading: "toride", short: "One step forward, sideways, or diagonally back." },
  [SOLDIER]: { type: SOLDIER, kanji: KANJI[SOLDIER], name: "Soldier", reading: "hyō", short: "One step forward or back." },
  [CANNON]: { type: CANNON, kanji: KANJI[CANNON], name: "Cannon", reading: "ō", short: "Jumps 3 squares forward over pieces. Also one step sideways or back." },
  [ARCHER]: { type: ARCHER, kanji: KANJI[ARCHER], name: "Archer", reading: "yumi", short: "Jumps 2 squares ahead (straight or slanted) over a piece. Also one step back." },
  [MUSKET]: { type: MUSKET, kanji: KANJI[MUSKET], name: "Musketeer", reading: "tsutsu", short: "Jumps 2 squares forward over a piece. Also one step diagonally back." },
  [TACT]: { type: TACT, kanji: KANJI[TACT], name: "Tactician", reading: "bō", short: "One step diagonally forward or back. Can turn enemy pieces to your side (betrayal)." },
};

export const PIECE_ORDER = [MARSHAL, GENERAL, LIEUT, MAJOR, SAMURAI, LANCER, RIDER, NINJA, FORT, SOLDIER, CANNON, ARCHER, MUSKET, TACT];

export const SIDE_NAME = ["White", "Black"] as const;

/** human-readable square name: files a..i from White's left, ranks 1..9 from White's side */
export function sqName(sq: number) {
  return "abcdefghi"[sq % 9] + String(((sq / 9) | 0) + 1);
}
