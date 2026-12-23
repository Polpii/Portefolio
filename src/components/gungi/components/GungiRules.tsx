"use client";
/**
 * The visual rules. Every diagram is computed by the rules engine (moves, captures, drops, the mate example),
 * so the pictures cannot drift from the rules the game uses.
 */
import { useMemo, useState, type ReactNode } from "react";
import {
  FORT, GENERAL, Game, JUMPS, LANCER, MARSHAL, SAMURAI, SOLDIER, TACT, NINJA, RIDER, type ModeName, type Move,
} from "../engine/game";
import { PIECE_ORDER, PIECES } from "../engine/pieces";
import { draftMove } from "../ai/classic";
import { Board, type Mark } from "./Board";
import { Disc } from "./Tower";

const sq = (x: number, y: number) => y * 9 + x;
const empty = () => Array.from({ length: 81 }, () => [] as number[]);
const noHand = () => [new Array(15).fill(0), new Array(15).fill(0)];

function position(towers: Record<number, number[]>, opts: { mode?: ModeName; turn?: number; hand?: number[][] } = {}) {
  const b = empty();
  for (const [k, t] of Object.entries(towers)) b[+k] = t.slice();
  return Game.fromState({ mode: opts.mode ?? "advanced", board: b, hand: opts.hand ?? noHand(), turn: opts.turn ?? 0 });
}

function marksOf(list: [number, Mark][]) {
  const m = new Map<number, Mark[]>();
  for (const [s, k] of list) m.set(s, [...(m.get(s) ?? []), k]);
  return m;
}

/** moves of piece p (White) standing on a tower of height t in the middle of an empty board */
function explorer(p: number, t: number) {
  const g = position({ [sq(4, 4)]: [...new Array(t - 1).fill(FORT), p] });
  const jumpSq = new Set((JUMPS[p] ?? []).filter(([, , lo]) => t >= lo).map(([dx, dy]) => sq(4 + dx, 4 + dy)));
  const marks: [number, Mark][] = [[sq(4, 4), "from"]];
  for (const m of g.pseudo(0)) if (m.k === "m" && m.from === sq(4, 4)) marks.push([m.to, jumpSq.has(m.to) ? "jump" : "move"]);
  return { board: g.board, marks: marksOf(marks) };
}

function after(g: Game, m: Move) {
  const h = g.copy();
  if (!h.treeMoves().some((x) => JSON.stringify(x) === JSON.stringify(m))) throw new Error("diagram move is not legal: " + JSON.stringify(m));
  h.push(m);
  return h;
}

function Fig({ children, caption }: { children: ReactNode; caption?: ReactNode }) {
  return <figure className="gq-fig" style={{ margin: 0 }}>{children}{caption && <figcaption>{caption}</figcaption>}</figure>;
}

function Pair({ before, afterB, labels = ["Before", "After"], caption }: { before: ReactNode; afterB: ReactNode; labels?: [string, string]; caption?: ReactNode }) {
  return (
    <Fig caption={caption}>
      <div className="gq-pair">
        <div><div className="gq-pair-label">{labels[0]}</div>{before}</div>
        <div className="gq-arrow" aria-hidden>→</div>
        <div><div className="gq-pair-label">{labels[1]}</div>{afterB}</div>
      </div>
    </Fig>
  );
}

/** side view of towers of height 1, 2 and 3 */
function Elevation() {
  const coin = (x: number, y: number, white: boolean, label?: string, key?: string) => (
    <g key={key}>
      <ellipse cx={x} cy={y + 7} rx={26} ry={8} fill={white ? "#cdb88e" : "#0b0908"} />
      <rect x={x - 26} y={y} width={52} height={7} fill={white ? "#e9dcbd" : "#2a2420"} />
      <ellipse cx={x} cy={y} rx={26} ry={8} fill={white ? "#fbf5e6" : "#3a322c"} stroke={white ? "#b39a6b" : "#000"} strokeWidth={1.5} />
      {label && <text x={x} y={y + 5} textAnchor="middle" fontSize={13} fontWeight={700} fill={white ? "#1c1410" : "#f6ecd8"} style={{ fontFamily: "var(--gq-serif)" }}>{label}</text>}
    </g>
  );
  const stacks: [number, boolean, string][][] = [
    [[0, true, "兵"]],
    [[0, true, ""], [1, true, "侍"]],
    [[0, false, ""], [1, true, ""], [2, true, "大"]],
  ];
  return (
    <div className="gq-elev">
      {stacks.map((s, i) => (
        <svg key={i} width={74} height={110} viewBox="-37 -10 74 110" role="img" aria-label={`A tower of ${s.length}`}>
          {s.map(([lvl, w, l], j) => coin(0, 70 - lvl * 15, w, j === s.length - 1 ? l : undefined, String(j)))}
          <text x={0} y={98} textAnchor="middle" fontSize={12} fontWeight={700} fill="#44403c">Tier {s.length}</text>
        </svg>
      ))}
    </div>
  );
}

const SECTIONS = [
  ["goal", "Goal"], ["board", "Board"], ["pieces", "Pieces"], ["towers", "Towers"], ["capture", "Capturing"],
  ["drops", "Your hand"], ["betrayal", "Betrayal"], ["winning", "Winning"], ["modes", "Beginner vs Advanced"],
] as const;

export function GungiRules({ onPlay }: { onPlay?: () => void }) {
  const [piece, setPiece] = useState(SAMURAI);
  const [tier, setTier] = useState(1);
  const ex = useMemo(() => explorer(piece, tier), [piece, tier]);

  const D = useMemo(() => {
    // goal: a General can take the enemy Marshal
    const goal = position({ [sq(4, 1)]: [GENERAL], [sq(4, 5)]: [-MARSHAL], [sq(1, 0)]: [MARSHAL] });
    const goalMarks: [number, Mark][] = [[sq(4, 1), "from"]];
    for (const m of goal.pseudo(0)) if (m.k === "m" && m.from === sq(4, 1)) goalMarks.push([m.to, m.mode === 1 ? "capture" : "move"]);
    // towers: a Soldier climbs on its own Fortress, then reaches farther
    const st0 = position({ [sq(4, 2)]: [SOLDIER], [sq(4, 3)]: [FORT] }, { mode: "beginner" });
    const st1 = after(st0, { k: "m", from: sq(4, 2), to: sq(4, 3), mode: 0 });
    const st1Marks: [number, Mark][] = [[sq(4, 3), "from"]];
    for (const m of st1.pseudo(0)) if (m.k === "m" && m.from === sq(4, 3)) st1Marks.push([m.to, "move"]);
    // capture: a Samurai on tier 2 takes a tower whose top is Black; the White Soldier inside stays
    const cap0 = position({ [sq(4, 3)]: [FORT, SAMURAI], [sq(4, 4)]: [SOLDIER, -LANCER] });
    const cap1 = after(cap0, { k: "m", from: sq(4, 3), to: sq(4, 4), mode: 1 });
    // too tall
    const tall = position({ [sq(4, 3)]: [SAMURAI], [sq(4, 4)]: [-SOLDIER, -LANCER], [sq(3, 4)]: [-SOLDIER] });
    const tallMarks: [number, Mark][] = [[sq(4, 3), "from"]];
    for (const m of tall.pseudo(0)) if (m.k === "m" && m.from === sq(4, 3)) tallMarks.push([m.to, m.mode === 1 ? "capture" : m.mode === 2 ? "stack" : "move"]);
    if (!tallMarks.some(([s]) => s === sq(4, 4))) tallMarks.push([sq(4, 4), "blocked"]);
    // drops: legal drop squares for a Soldier in hand
    const dropG = position({ [sq(4, 0)]: [MARSHAL], [sq(2, 2)]: [SOLDIER], [sq(6, 4)]: [SAMURAI], [sq(3, 3)]: [-LANCER], [sq(5, 6)]: [NINJA, -SOLDIER], [sq(4, 8)]: [-MARSHAL], [sq(1, 1)]: [FORT] },
      { hand: [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0], new Array(15).fill(0)] });
    const dropMarks: [number, Mark][] = dropG.drops(0).filter((m) => m.k === "d" && m.type === SOLDIER).map((m) => [(m as { to: number }).to, "zone"]);
    // betrayal
    const bet0 = position({ [sq(3, 3)]: [TACT], [sq(4, 4)]: [-SOLDIER] }, { hand: [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0], new Array(15).fill(0)] });
    const bet1 = after(bet0, { k: "m", from: sq(3, 3), to: sq(4, 4), mode: 3 });
    // mate (beginner): the Marshal is attacked and has no safe move
    const mate = position({ [sq(1, 0)]: [MARSHAL], [sq(0, 1)]: [-GENERAL], [sq(1, 1)]: [-GENERAL], [sq(7, 8)]: [-MARSHAL] }, { mode: "beginner" });
    const mateOk = mate.moves().length === 0 && mate.attacked(0);
    // draft snapshots
    const dr = new Game("advanced");
    const snaps: number[][][] = [];
    for (let i = 0; i < 40 && dr.draft; i++) {
      if (i === 2 || i === 12) snaps.push(dr.board.map((t) => t.slice()));
      dr.push(draftMove(dr));
    }
    snaps.push(dr.board.map((t) => t.slice()));
    return { goal, goalMarks: marksOf(goalMarks), st0, st1, st1Marks: marksOf(st1Marks), cap0, cap1, tall, tallMarks: marksOf(tallMarks), dropG, dropMarks: marksOf(dropMarks), bet0, bet1, mate, mateOk, snaps, beginner: new Game("beginner") };
  }, []);

  const P = PIECES[piece];
  const hasJump = !!JUMPS[piece];
  const crop = (x0: number, x1: number, y0: number, y1: number) => ({ x0, x1, y0, y1 });

  return (
    <div className="gq-rules">
      <div>
        <p className="gq-rules-intro">
          Gungi is the board game Meruem plays against Komugi in <em>Hunter × Hunter</em>. It feels like chess, with two twists:
          pieces can <strong>stack into towers</strong>, and you can <strong>drop new pieces</strong> onto the board.
          Here is everything you need, one picture at a time.
        </p>
        <nav className="gq-toc" aria-label="Rules sections" style={{ marginTop: 12 }}>
          {SECTIONS.map(([id, t]) => <a key={id} href={`#gq-${id}`}>{t}</a>)}
        </nav>
      </div>

      <section className="gq-sec" id="gq-goal">
        <div>
          <h3><span className="gq-num">1</span>The goal: capture the Marshal</h3>
          <p>Each player has one <strong>Marshal</strong> (帥). It is like the king in chess.</p>
          <p><strong>Capture the enemy Marshal and you win.</strong> That is the only way to win.</p>
          <p>White (the light pieces) always moves first. Players take turns, one action per turn.</p>
          <div className="gq-callout">In the picture, White's General (大) can slide straight up and land on Black's Marshal. Game over!</div>
        </div>
        <Fig caption="Red ring = a capture. Teal dots = squares the General can reach.">
          <Board board={D.goal.board} marks={D.goalMarks} size="mini" coords={false} crop={crop(1, 7, 0, 6)} label="A General can capture the Marshal" />
          <div className="gq-legend"><span><i className="gq-lg gq-lg-move" />can move</span><span><i className="gq-lg gq-lg-cap" />can capture</span></div>
        </Fig>
      </section>

      <section className="gq-sec" id="gq-board">
        <div>
          <h3><span className="gq-num">2</span>The board and the armies</h3>
          <p>The board has <strong>9 × 9 squares</strong>. Your <strong>home</strong> is the three rows nearest to you.</p>
          <p>Each army has up to <strong>25 pieces</strong> of 14 kinds. Some start on the board, the others wait <strong>in your hand</strong> (next to the board) until you drop them.</p>
          <p>Every piece shows a kanji (a Japanese character). Its <strong>name</strong> and moves are below. A small notch on each disc points to its owner's <strong>forward</strong> direction.</p>
          <div className="gq-callout">In the Beginner rules, the game starts from this ready-made position, with 7 more pieces in each hand.</div>
        </div>
        <Fig caption="The Beginner starting position. White at the bottom, Black at the top.">
          <Board board={D.beginner.board} size="mini" coords={false} label="Beginner starting position" />
        </Fig>
      </section>

      <section className="gq-sec gq-sec-wide" id="gq-pieces">
        <div>
          <h3><span className="gq-num">3</span>How each piece moves</h3>
          <p>Tap a piece to see where it can go from the middle of an empty board. "Forward" means up the screen for White (towards the enemy).</p>
          <p>Pieces cannot pass through other pieces, except the <strong>jumpers</strong> (Cannon, Archer, Musketeer), shown with purple diamonds.</p>
        </div>
        <div className="gq-pieces" role="radiogroup" aria-label="Pieces">
          {PIECE_ORDER.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={piece === k} className={`gq-pcard ${piece === k ? "gq-on" : ""}`} onClick={() => setPiece(k)}>
              <Disc piece={k} up />
              <span>{PIECES[k].name}</span>
            </button>
          ))}
        </div>
        <div className="gq-explorer">
          <div>
            <h4><span className="gq-kj">{P.kanji}</span>{P.name}</h4>
            <p style={{ marginTop: 6 }}>{P.short}</p>
            <div className="gq-tiers" role="radiogroup" aria-label="Tier">
              {[1, 2, 3].map((t) => (
                <button key={t} type="button" role="radio" aria-checked={tier === t} className={`gq-tierbtn ${tier === t ? "gq-on" : ""}`} onClick={() => setTier(t)}>Tier {t}</button>
              ))}
            </div>
            <p>
              {tier === 1 ? "On its own (tier 1), this is its basic move." : `Standing on top of a tower of ${tier} (tier ${tier}), every short step reaches ${tier - 1} square${tier > 2 ? "s" : ""} farther. "Any distance" moves stay the same.`}
              {hasJump && tier > 1 ? " Its jump also gets longer." : ""}
              {tier === 3 ? " (Towers of 3 exist only in the Advanced rules.)" : ""}
            </p>
            {hasJump && <p className="gq-callout">A jumper flies over the squares in between, but only over towers that are <strong>not taller</strong> than its own tier.</p>}
          </div>
          <Fig caption={`${P.name} on tier ${tier}`}>
            <Board board={ex.board} marks={ex.marks} size="mini" coords={false} label={`${P.name} moves on tier ${tier}`} />
            <div className="gq-legend"><span><i className="gq-lg gq-lg-move" />step or slide</span>{hasJump && <span><i className="gq-lg gq-lg-jump" />jump</span>}</div>
          </Fig>
        </div>
      </section>

      <section className="gq-sec" id="gq-towers">
        <div>
          <h3><span className="gq-num">4</span>Towers: stacking pieces</h3>
          <p>Instead of moving to an empty square, a piece can <strong>land on top of another piece</strong> (yours or the enemy's). Together they form a <strong>tower</strong>.</p>
          <ul>
            <li>A piece's <strong>tier</strong> is its height: 1 on the board, 2 on top of one piece, 3 on top of two.</li>
            <li>Only the <strong>top piece</strong> of a tower can move. It moves farther the higher it stands (see the tier buttons above).</li>
            <li>You can climb onto a tower only if it is <strong>not taller</strong> than your piece's own tier.</li>
            <li>Maximum height: <strong>2</strong> in Beginner, <strong>3</strong> in Advanced. Nothing may ever stack on a <strong>Marshal</strong>.</li>
          </ul>
          <div className="gq-callout">On the board, the number on a tower is its height.</div>
        </div>
        <div className="gq-figs">
          <Fig caption="Side view: towers of 1, 2 and 3 pieces. The top piece is the one that moves."><Elevation /></Fig>
          <Pair before={<Board board={D.st0.board} marks={marksOf([[sq(4, 2), "from"], [sq(4, 3), "stack"]])} size="mini" coords={false} crop={crop(2, 6, 1, 6)} />}
            afterB={<Board board={D.st1.board} marks={D.st1Marks} size="mini" coords={false} crop={crop(2, 6, 1, 6)} />}
            caption="The Soldier (兵) climbs onto its own Fortress (砦). Now on tier 2, it can move 2 squares instead of 1." />
        </div>
      </section>

      <section className="gq-sec" id="gq-capture">
        <div>
          <h3><span className="gq-num">5</span>Capturing</h3>
          <p>Land on a tower whose <strong>top piece is an enemy</strong> to capture it.</p>
          <ul>
            <li>The tower must be <strong>no taller</strong> than your piece's tier.</li>
            <li><strong>Every enemy piece</strong> in that tower is removed from the game. Your own pieces inside it stay, and your piece goes on top.</li>
            <li>Captured pieces are gone for good: they do <strong>not</strong> go to your hand.</li>
            <li>You may also <strong>stack</strong> on the enemy instead of capturing: the enemy piece stays, trapped under yours.</li>
          </ul>
        </div>
        <div className="gq-figs">
          <Pair before={<Board board={D.cap0.board} marks={marksOf([[sq(4, 3), "from"], [sq(4, 4), "capture"]])} size="mini" coords={false} crop={crop(2, 6, 2, 6)} />}
            afterB={<Board board={D.cap1.board} size="mini" coords={false} crop={crop(2, 6, 2, 6)} lastMove={{ k: "m", from: sq(4, 3), to: sq(4, 4), mode: 1 }} />}
            caption="The Samurai on tier 2 captures a tower of 2: Black's Lancer is removed, White's Soldier inside is freed." />
          <Fig caption="Too tall: a tier-1 Samurai cannot touch a tower of 2 (grey), but it can capture or stack on a single piece.">
            <Board board={D.tall.board} marks={D.tallMarks} size="mini" coords={false} crop={crop(2, 6, 2, 6)} />
            <div className="gq-legend"><span><i className="gq-lg gq-lg-cap" />capture</span><span><i className="gq-lg gq-lg-stk" />stack</span><span><i className="gq-lg gq-lg-blk" />out of reach</span></div>
          </Fig>
        </div>
      </section>

      <section className="gq-sec" id="gq-drops">
        <div>
          <h3><span className="gq-num">6</span>Your hand: dropping new pieces</h3>
          <p>On your turn you can <strong>drop</strong> a piece from your hand instead of moving. A drop is your whole turn.</p>
          <ul>
            <li>Drop on an <strong>empty square</strong>, or on top of <strong>your own</strong> tower if it is not full.</li>
            <li>Never on an enemy piece, and never on your Marshal.</li>
            <li>Only as far as your <strong>most advanced piece</strong>: from your back row up to the row of your farthest top piece. (A piece trapped under an enemy does not count.)</li>
          </ul>
        </div>
        <Fig caption="Green squares: where White can drop a Soldier. White's farthest top piece is the Samurai on row 5, so rows 6 to 9 are closed. White's Ninja on row 7 does not count: it is trapped under a Black Soldier.">
          <Board board={D.dropG.board} marks={D.dropMarks} size="mini" coords={false} label="Drop zone" />
        </Fig>
      </section>

      <section className="gq-sec" id="gq-betrayal">
        <div>
          <h3><span className="gq-num">7</span>The Tactician's betrayal</h3>
          <p>When the <strong>Tactician</strong> (謀) stacks onto a tower that holds enemy pieces, it may make them <strong>change sides</strong>.</p>
          <ul>
            <li>It is <strong>all or nothing</strong>: every enemy piece in the tower switches.</li>
            <li>You pay for each one with the <strong>same kind of piece from your hand</strong>. No matching piece, no betrayal.</li>
            <li>It also works when you drop the Tactician onto your own tower with an enemy piece inside.</li>
          </ul>
          <p>Betrayal only exists in the Advanced rules (the Beginner set has no Tactician).</p>
        </div>
        <Pair before={<Board board={D.bet0.board} marks={marksOf([[sq(3, 3), "from"], [sq(4, 4), "stack"]])} size="mini" coords={false} crop={crop(2, 6, 2, 6)} />}
          afterB={<Board board={D.bet1.board} size="mini" coords={false} crop={crop(2, 6, 2, 6)} />}
          caption="White has a Soldier in hand. The Tactician stacks on Black's Soldier and betrays it: it becomes White's, and White's hand Soldier is spent." />
      </section>

      <section className="gq-sec" id="gq-winning">
        <div>
          <h3><span className="gq-num">8</span>Winning, losing, and draws</h3>
          <ul>
            <li><strong>Win</strong> by capturing the enemy Marshal.</li>
            <li>You may never make a move that leaves your own Marshal open to capture. This board only shows safe moves.</li>
            <li>If your Marshal is attacked and you have <strong>no safe move</strong>, you <strong>lose</strong>. (There is no stalemate in Gungi: no safe move at all also loses.)</li>
            <li><strong>Draw</strong> if the same position happens 4 times, if only the two Marshals are left, or after 400 moves.</li>
          </ul>
        </div>
        <Fig caption={D.mateOk ? "Beginner rules: White's Marshal (bottom left) is attacked by two Generals and every escape is covered. White has no safe move and loses." : ""}>
          <Board board={D.mate.board} danger={D.mate.marshalSq(0)} size="mini" coords={false} crop={crop(0, 4, 0, 4)} />
        </Fig>
      </section>

      <section className="gq-sec gq-sec-wide" id="gq-modes">
        <div>
          <h3><span className="gq-num">9</span>Beginner vs Advanced</h3>
          <p>Start with <strong>Beginner</strong>. When you know the pieces, try <strong>Advanced</strong>: you design your own starting army.</p>
        </div>
        <table className="gq-table">
          <thead><tr><th></th><th>Beginner</th><th>Advanced</th></tr></thead>
          <tbody>
            <tr><td>Start</td><td>Ready-made position</td><td>Each player places their own army (the setup phase)</td></tr>
            <tr><td>Pieces</td><td>22 each: 15 on the board, 7 in hand. No Cannon, Musketeer or Tactician.</td><td>All 25 pieces, all 14 kinds</td></tr>
            <tr><td>Tallest tower</td><td>2</td><td>3</td></tr>
            <tr><td>Marshal stacking</td><td>The Marshal may not climb onto towers</td><td>The Marshal may climb (but nothing goes on top of it)</td></tr>
            <tr><td>Betrayal</td><td>No (no Tactician)</td><td>Yes</td></tr>
          </tbody>
        </table>
        <div className="gq-steps">
          {[
            ["1. Marshal first", "White places first. Each player's first piece must be the Marshal, somewhere in their own three rows."],
            ["2. Take turns placing", "Place one piece per turn in your three home rows. You may stack (up to 3), but never on a Marshal."],
            ["3. Press Ready", "Stop whenever you like; leftover pieces stay in hand for drops. The setup ends when Black is ready, then White moves first."],
          ].map(([t, s], i) => (
            <div key={t} className="gq-stepcard">
              <Board board={D.snaps[i]} size="mini" coords={false} />
              <b>{t}</b>
              <p>{s}</p>
            </div>
          ))}
        </div>
        {onPlay && <div><button type="button" className="gq-primary" onClick={onPlay}>Ready? Play a game</button></div>}
      </section>
    </div>
  );
}
