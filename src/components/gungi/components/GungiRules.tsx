"use client";
/**
 * "Learn Gungi in 2 minutes": one idea per step, then a piece reference and the advanced extras.
 * Every diagram is computed by the rules engine, so the pictures cannot drift from the rules the game uses.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { FORT, GENERAL, Game, LANCER, MARSHAL, NINJA, SAMURAI, SOLDIER, TACT, JUMPS } from "../engine/game";
import { PIECE_ORDER, PIECES } from "../engine/pieces";
import { draftMove } from "../ai/classic";
import { Board } from "./Board";
import { Disc } from "./Tower";
import { after, explorer, marksOf, movesFrom, position, sq } from "./diagrams";
import { IconLeft, IconPlay, IconRight } from "./icons";

const crop = (x0: number, x1: number, y0: number, y1: number) => ({ x0, x1, y0, y1 });
const hand1 = (type: number) => { const h = [new Array(15).fill(0), new Array(15).fill(0)]; h[0][type] = 1; return h; };

function Pair({ a, b }: { a: ReactNode; b: ReactNode }) {
  return <div className="gq-pair">{a}<span className="gq-arrow" aria-hidden>→</span>{b}</div>;
}

export function GungiRules({ onPlay }: { onPlay?: () => void }) {
  const [step, setStep] = useState(0);
  const [tier, setTier] = useState(1);

  const D = useMemo(() => {
    const goal = position({ [sq(4, 1)]: [GENERAL], [sq(4, 5)]: [-MARSHAL], [sq(2, 0)]: [MARSHAL] });
    const mv = position({ [sq(2, 2)]: [SAMURAI] });
    const st0 = position({ [sq(2, 1)]: [SOLDIER], [sq(2, 2)]: [FORT] }, { mode: "beginner" });
    const st1 = after(st0, { k: "m", from: sq(2, 1), to: sq(2, 2), mode: 0 });
    const cap0 = position({ [sq(2, 1)]: [FORT, SAMURAI], [sq(2, 2)]: [SOLDIER, -LANCER] });
    const cap1 = after(cap0, { k: "m", from: sq(2, 1), to: sq(2, 2), mode: 1 });
    const dropG = position({ [sq(4, 0)]: [MARSHAL], [sq(2, 2)]: [SOLDIER], [sq(6, 4)]: [SAMURAI], [sq(3, 3)]: [-LANCER], [sq(5, 6)]: [NINJA, -SOLDIER], [sq(4, 8)]: [-MARSHAL] }, { hand: hand1(SOLDIER) });
    const dropMarks = marksOf(dropG.drops(0).filter((m) => m.k === "d" && m.type === SOLDIER).map((m) => [(m as { to: number }).to, "zone"]));
    const mate = position({ [sq(1, 0)]: [MARSHAL], [sq(0, 1)]: [-GENERAL], [sq(1, 1)]: [-GENERAL], [sq(7, 8)]: [-MARSHAL] }, { mode: "beginner" });
    if (mate.moves().length !== 0 || !mate.attacked(0)) throw new Error("mate diagram is not a mate");
    const bet0 = position({ [sq(1, 1)]: [TACT], [sq(2, 2)]: [-SOLDIER] }, { hand: hand1(SOLDIER) });
    const bet1 = after(bet0, { k: "m", from: sq(1, 1), to: sq(2, 2), mode: 3 });
    const dr = new Game("advanced");
    for (let i = 0; i < 60 && dr.draft; i++) dr.push(draftMove(dr));
    return { goal, mv, st0, st1, cap0, cap1, dropG, dropMarks, mate, bet0, bet1, draftEnd: dr.board, beginner: new Game("beginner").board };
  }, []);

  const steps: { title: string; text: ReactNode; fig: ReactNode }[] = [
    {
      title: "Capture the Marshal",
      text: <>Each side has one <b>Marshal</b> (the crown). Capture the other Marshal and you win.</>,
      fig: <Board board={D.goal.board} marks={marksOf(movesFrom(D.goal, sq(4, 1)))} size="mini" coords={false} crop={crop(1, 7, 0, 6)} />,
    },
    {
      title: "Move one piece",
      text: <>On your turn, move one piece. Each kind moves its own way. In the game, tap a piece to see its moves.</>,
      fig: <Board board={D.mv.board} marks={marksOf(movesFrom(D.mv, sq(2, 2)))} size="mini" coords={false} crop={crop(0, 4, 0, 4)} />,
    },
    {
      title: "Stack into towers",
      text: <>Land on a piece to stand on top of it. The higher a piece stands, the <b>farther</b> it moves. The number shows the height.</>,
      fig: <Pair a={<Board board={D.st0.board} marks={marksOf([[sq(2, 1), "from"], [sq(2, 2), "stack"]])} size="mini" coords={false} crop={crop(0, 4, 0, 4)} />}
        b={<Board board={D.st1.board} marks={marksOf(movesFrom(D.st1, sq(2, 2)))} size="mini" coords={false} crop={crop(0, 4, 0, 4)} />} />,
    },
    {
      title: "Capture",
      text: <>Land on an enemy tower that is <b>not taller</b> than your piece. Every enemy piece in it is removed.</>,
      fig: <Pair a={<Board board={D.cap0.board} marks={marksOf([[sq(2, 1), "from"], [sq(2, 2), "capture"]])} size="mini" coords={false} crop={crop(0, 4, 0, 4)} />}
        b={<Board board={D.cap1.board} size="mini" coords={false} crop={crop(0, 4, 0, 4)} />} />,
    },
    {
      title: "Drop from your hand",
      text: <>Instead of moving, you can place a piece from your hand. Only on your side: up to your most advanced piece.</>,
      fig: <Board board={D.dropG.board} marks={D.dropMarks} size="mini" coords={false} />,
    },
    {
      title: "Win",
      text: <>You may never leave your Marshal open. If it is attacked and nothing saves it, you <b>lose</b>.</>,
      fig: <Board board={D.mate.board} danger={D.mate.marshalSq(0)} size="mini" coords={false} crop={crop(0, 4, 0, 4)} />,
    },
    {
      title: "That's it!",
      text: <>Start with the <b>Beginner</b> rules: the army is already set up. The pieces and the Advanced extras are below.</>,
      fig: <Board board={D.beginner} size="mini" coords={false} />,
    },
  ];
  const last = steps.length - 1;
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /INPUT|TEXTAREA/.test(el.tagName)) return;
      if (e.key === "ArrowRight") setStep((s) => Math.min(last, s + 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [last]);
  const S = steps[step];

  return (
    <div className="gq-learn">
      <section className="gq-panel gq-guide" aria-label="Learn Gungi in 2 minutes">
        <div className="gq-guide-fig" key={step}>{S.fig}</div>
        <div className="gq-guide-text">
          <span className="gq-kicker">Learn Gungi in 2 minutes · {step + 1}/{steps.length}</span>
          <h3>{S.title}</h3>
          <p>{S.text}</p>
          <div className="gq-dotsnav" role="tablist" aria-label="Steps">
            {steps.map((s, i) => <button key={i} type="button" role="tab" aria-selected={i === step} aria-label={s.title} className={i === step ? "gq-on" : ""} onClick={() => setStep(i)} />)}
          </div>
          <div className="gq-guide-btns">
            <button type="button" className="gq-ghost" onClick={() => setStep(step - 1)} disabled={step === 0}><IconLeft /> Back</button>
            {step < last
              ? <button type="button" className="gq-primary" onClick={() => setStep(step + 1)}>Next <IconRight /></button>
              : onPlay && <button type="button" className="gq-primary" onClick={onPlay}><IconPlay /> Play</button>}
          </div>
        </div>
      </section>

      <section aria-label="Pieces">
        <div className="gq-sechead">
          <h3>The 14 pieces</h3>
          <div className="gq-seg" role="radiogroup" aria-label="Tier">
            {[1, 2, 3].map((t) => <button key={t} type="button" role="radio" aria-checked={tier === t} className={tier === t ? "gq-on" : ""} onClick={() => setTier(t)}>Tier {t}</button>)}
          </div>
        </div>
        <p className="gq-muted gq-secsub">Moves from the middle of an empty board. Forward is up. {tier > 1 ? `On tier ${tier}, short moves reach ${tier - 1} farther.` : ""}</p>
        <div className="gq-ref">
          {PIECE_ORDER.map((k) => {
            const ex = explorer(k, tier);
            return (
              <article key={k} className="gq-panel gq-refcard">
                <div className="gq-refhead"><span className="gq-reftoken"><Disc piece={k} label={false} /></span><b>{PIECES[k].name}</b>{JUMPS[k] && <span className="gq-tag">jumps</span>}</div>
                <Board board={ex.board} marks={ex.marks} crop={ex.crop} size="mini" coords={false} labels={false} label={`${PIECES[k].name} moves on tier ${tier}`} />
                <p>{PIECES[k].short}</p>
              </article>
            );
          })}
        </div>
      </section>

      <details className="gq-panel gq-adv">
        <summary>Advanced rules</summary>
        <div className="gq-advgrid">
          <div>
            <h4>Set up your own army</h4>
            <p>The board starts empty. Players take turns placing pieces in their own three rows, Marshal first, then press <b>Ready</b>. White moves first.</p>
            <Board board={D.draftEnd} size="mini" coords={false} />
          </div>
          <div>
            <h4>Betrayal</h4>
            <p>When the <b>Tactician</b> stacks on enemy pieces, they can switch to your side. You pay one matching piece from your hand for each.</p>
            <Pair a={<Board board={D.bet0.board} marks={marksOf([[sq(1, 1), "from"], [sq(2, 2), "stack"]])} size="mini" coords={false} crop={crop(0, 4, 0, 4)} />}
              b={<Board board={D.bet1.board} size="mini" coords={false} crop={crop(0, 4, 0, 4)} />} />
          </div>
          <div>
            <h4>Towers of 3</h4>
            <p>Towers can be 3 pieces high, and the Marshal may climb onto towers too. Nothing ever stacks on a Marshal.</p>
          </div>
          <div>
            <h4>Draws</h4>
            <p>The same position four times, only the two Marshals left, or 400 moves.</p>
          </div>
        </div>
      </details>
    </div>
  );
}
