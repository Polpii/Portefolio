"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Step-by-step explainer of Diagnose-Then-Repair on the paper's own example (days between two dates).
 * Every number below comes from the study's task code (px48_tasks.py, days family): the eight candidate
 * procedures are the ones declared for this task, and their answers were computed with that code.
 * Accuracies are the means over the 14 error cells (three runs each) plotted in Figure 1b of the paper.
 */

type Cand = { key: string; name: string };

const CANDS: Cand[] = [
  { key: "true", name: "Correct count" },
  { key: "inclusive", name: "Counts both ends" },
  { key: "all30", name: "Every month has 30 days" },
  { key: "all31", name: "Every month has 31 days" },
  { key: "no_leap", name: "February always has 28 days" },
  { key: "always_leap", name: "February always has 29 days" },
  { key: "full_first", name: "Counts the first month in full" },
  { key: "first_as_day", name: "Counts the first month as its day number" },
];

/* Two problems and the same problems with both dates moved 10 days later. */
const PROBES = [
  {
    q: "Feb 20 → Apr 2, 2025",
    moved: "Mar 2 → Apr 12",
    a: { true: [41, 41], inclusive: [42, 42], all30: [42, 40], all31: [44, 41], no_leap: [41, 41], always_leap: [42, 41], full_first: [61, 43], first_as_day: [53, 14] } as Record<string, [number, number]>,
  },
  {
    q: "Feb 22 → Apr 10, 2024",
    moved: "Mar 3 → Apr 20",
    a: { true: [48, 48], inclusive: [49, 49], all30: [48, 47], all31: [50, 48], no_leap: [47, 48], always_leap: [48, 48], full_first: [70, 51], first_as_day: [63, 23] } as Record<string, [number, number]>,
  },
];

const breaks = (key: string) => PROBES.some((p) => p.a[key][0] !== p.a[key][1]);

const STEPS = [
  { short: "The trap", title: "The model's majority answer is the mistake" },
  { short: "Candidates", title: "List the procedures the model might be following" },
  { short: "Laws", title: "Rules read off the model's own answers rule most of them out" },
  { short: "One label", title: "One labelled problem settles the rest" },
  { short: "Repair", title: "Now every problem gets the right reward" },
];

const STEP_MS = 6500;

export default function DtrDemo() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    const id = window.setTimeout(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS);
    return () => window.clearTimeout(id);
  }, [step, playing, visible]);

  const go = (i: number) => {
    setStep(i);
    setPlaying(false);
  };

  return (
    <figure
      ref={ref}
      className="overflow-hidden rounded-3xl border border-gray-200 bg-gradient-to-br from-[#fbf8f1] via-white to-[#eef4fd] shadow-sm"
    >
      {/* step tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-gray-200/80 bg-white/70 px-3 py-2.5 backdrop-blur sm:px-5">
        {STEPS.map((s, i) => (
          <button
            key={s.short}
            onClick={() => go(i)}
            className={`relative flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
              i === step ? "bg-gray-950 text-white" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            }`}
            aria-current={i === step ? "step" : undefined}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                i === step ? "bg-white/20" : i < step ? "bg-[#257de0]/15 text-[#1c62b3]" : "bg-gray-100"
              }`}
            >
              {i + 1}
            </span>
            {s.short}
            {i === step && playing && visible ? (
              <span className="absolute inset-x-3 -bottom-[3px] h-[2px] overflow-hidden rounded-full bg-white/0">
                <span
                  key={step}
                  className="block h-full origin-left bg-[#257de0]"
                  style={{ animation: `dtrbar ${STEP_MS}ms linear forwards` }}
                />
              </span>
            ) : null}
          </button>
        ))}
        <button
          onClick={() => setPlaying((p) => !p)}
          className="ml-auto shrink-0 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-600 transition hover:border-gray-400"
        >
          {playing ? "Pause" : "Play"}
        </button>
      </div>

      <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8">
        <h3 className="text-lg font-semibold tracking-tight text-gray-950 sm:text-xl">
          <span className="mr-2 text-[#257de0]">{step + 1}.</span>
          {STEPS[step].title}
        </h3>

        <div key={step} className="mt-5 min-h-[330px] animate-[dtrfade_450ms_ease-out]">
          {step === 0 && <StepTrap />}
          {step === 1 && <StepCandidates />}
          {step === 2 && <StepLaws />}
          {step === 3 && <StepLabel />}
          {step === 4 && <StepRepair />}
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 border-t border-gray-200/70 pt-4">
          <button
            onClick={() => go((step + STEPS.length - 1) % STEPS.length)}
            className="rounded-full px-3 py-1.5 text-sm text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
          >
            ← Back
          </button>
          <p className="hidden text-center text-xs text-gray-400 sm:block">
            The task and its eight candidate procedures come from the study. Answers computed with its code.
          </p>
          <button
            onClick={() => go((step + 1) % STEPS.length)}
            className="rounded-full bg-gray-950 px-4 py-1.5 text-sm text-white transition hover:bg-gray-700"
          >
            {step === STEPS.length - 1 ? "Start again" : "Next →"}
          </button>
        </div>
      </div>
      <style>{`
        @keyframes dtrbar { from { transform: scaleX(0) } to { transform: scaleX(1) } }
        @keyframes dtrfade { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
        @keyframes dtrgrow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
        @media (prefers-reduced-motion: reduce) { .dtr-anim { animation: none !important } }
      `}</style>
    </figure>
  );
}

/* ---------- step 1 ---------- */

function DayStrip({ both }: { both: boolean }) {
  const days = [3, 4, 5, 6, 7, 8, 9, 10];
  return (
    <div className="flex items-end gap-1 sm:gap-1.5">
      {days.map((d, i) => {
        const counted = both ? true : i > 0;
        return (
          <div key={d} className="flex flex-col items-center gap-1">
            <div
              className={`flex h-11 w-9 flex-col items-center justify-center rounded-lg border text-sm font-semibold sm:h-12 sm:w-11 ${
                counted
                  ? both
                    ? "border-red-300 bg-red-50 text-red-700"
                    : "border-[#257de0]/40 bg-[#257de0]/10 text-[#1c62b3]"
                  : "border-gray-200 bg-white text-gray-300"
              }`}
            >
              <span className="text-[9px] font-medium uppercase tracking-wide opacity-60">Mar</span>
              {d}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StepTrap() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Question</p>
          <p className="mt-1 text-base font-medium text-gray-900">How many days are there from March 3 to March 10?</p>
        </div>
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-xs text-gray-500">
              The model counts both ends: <span className="font-semibold text-red-700">8</span>
            </p>
            <DayStrip both />
          </div>
          <div>
            <p className="mb-1.5 text-xs text-gray-500">
              The right count: <span className="font-semibold text-[#1c62b3]">7</span>
            </p>
            <DayStrip both={false} />
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-center gap-3">
        <p className="text-sm leading-6 text-gray-600">
          It makes the same slip on every interval, so <strong>8 is also its most common answer</strong>.
          Label-free training rewards the model for agreeing with itself: the majority vote, its confidence, or its
          own checks.
        </p>
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4">
          <p className="text-sm font-medium text-red-800">Reward from the vote: 8</p>
          <p className="mt-1 text-sm leading-6 text-red-700/90">
            Every round pushes the model further into its mistake. In the study, the vote stayed wrong on all 14
            cases like this.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- step 2 ---------- */

function StepCandidates() {
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm leading-6 text-gray-600">
        DTR keeps a list of ways the model could be computing its answers, right or wrong. Here are the eight declared
        for this task. In a second version of the method, the model writes these programs itself from its own
        reasoning.
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {CANDS.map((c, i) => (
          <div
            key={c.key}
            className="dtr-anim flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5 shadow-sm"
            style={{ animation: `dtrfade 400ms ease-out ${i * 70}ms both` }}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gray-100 font-mono text-[11px] text-gray-500">
              {String.fromCharCode(65 + i)}
            </span>
            <span className="text-sm leading-5 text-gray-800">{c.name}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-400">
        One of them is the truth, but nothing in the model&apos;s answers says which. That is what the next two steps
        find out.
      </p>
    </div>
  );
}

/* ---------- step 3 ---------- */

function StepLaws() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-[#257de0]/10 px-3 py-1 text-xs font-semibold text-[#1c62b3]">Law</span>
        <p className="text-sm text-gray-700">
          Move both dates 10 days later: <strong>the count must not change.</strong>
        </p>
      </div>
      <p className="max-w-3xl text-xs leading-5 text-gray-500">
        The edit, moving both dates, is given for this task. What it does to the count is read off the
        model&apos;s own answers, on the many problems where the model is right. Each method below answers two
        problems, then the same problems moved by 10 days.
      </p>
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-xs sm:min-w-[520px] sm:text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
              <th className="px-2 py-2 font-medium sm:px-3">Method</th>
              {PROBES.map((p) => (
                <th key={p.q} className="px-2 py-2 font-medium sm:px-3">
                  {p.q}
                  <span className="block font-normal text-gray-400">then {p.moved}</span>
                </th>
              ))}
              <th className="hidden px-3 py-2 font-medium sm:table-cell">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {CANDS.map((c, i) => {
              const out = breaks(c.key);
              return (
                <tr
                  key={c.key}
                  className="dtr-anim border-b border-gray-50 last:border-0"
                  style={{ animation: `dtrfade 350ms ease-out ${i * 60}ms both` }}
                >
                  <td className={`px-2 py-1.5 sm:px-3 ${out ? "text-gray-400 line-through decoration-red-300" : "font-medium text-gray-900"}`}>
                    {c.name}
                  </td>
                  {PROBES.map((p) => {
                    const [a, b] = p.a[c.key];
                    const same = a === b;
                    return (
                      <td key={p.q} className="whitespace-nowrap px-2 py-1.5 font-mono text-xs sm:px-3">
                        <span className={same ? "text-gray-700" : "text-gray-400"}>{a}</span>
                        <span className="mx-1 text-gray-300">→</span>
                        <span className={same ? "text-gray-700" : "font-semibold text-red-600"}>{b}</span>
                      </td>
                    );
                  })}
                  <td className="hidden px-3 py-1.5 text-xs sm:table-cell">
                    {out ? (
                      <span className="text-red-600">breaks the law</span>
                    ) : (
                      <span className="font-medium text-[#1c62b3]">still possible</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-5 text-gray-500">
        Eight methods become two. &ldquo;Counts both ends&rdquo; survives: it is off by exactly one everywhere, so moving
        the dates never exposes it. The model&apos;s own answers cannot tell these two apart.
      </p>
    </div>
  );
}

/* ---------- step 4 ---------- */

function StepLabel() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-3">
        <p className="text-sm leading-6 text-gray-600">
          DTR asks for the answer to <strong>one</strong> problem, chosen where the two remaining methods disagree.
        </p>
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-semibold text-amber-950">1 label</span>
            <span className="text-sm text-amber-900">From March 3 to March 10 is 7 days.</span>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-xl border border-[#257de0]/40 bg-[#257de0]/5 px-4 py-2.5">
            <span className="text-sm font-medium text-gray-900">Correct count</span>
            <span className="font-mono text-sm text-[#1c62b3]">says 7 ✓ kept</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-2.5">
            <span className="text-sm text-gray-400 line-through decoration-red-300">Counts both ends</span>
            <span className="font-mono text-sm text-red-600">says 8 ✗ out</span>
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">The key idea</p>
        <p className="text-sm leading-6 text-gray-700">
          Given as a training example, this label teaches <strong>one problem</strong>, against thousands of votes for
          the mistake.
        </p>
        <p className="text-sm leading-6 text-gray-700">
          Used to pick the method, it fixes the reward on <strong>every problem</strong>, because the method can grade
          any answer.
        </p>
      </div>
    </div>
  );
}

/* ---------- step 5 ---------- */

function Bar({ label, from, to, color, note }: { label: string; from: number; to: number; color: string; note: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-gray-900">{label}</span>
        <span className="shrink-0 whitespace-nowrap font-mono text-sm text-gray-700">
          {(from * 100).toFixed(1)}% <span className="text-gray-300">→</span>{" "}
          <span className="font-semibold">{(to * 100).toFixed(1)}%</span>
        </span>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full bg-gray-100">
        <div
          className="dtr-anim absolute inset-y-0 left-0 origin-left rounded-full"
          style={{ width: `${Math.max(to, 0.012) * 100}%`, background: color, animation: "dtrgrow 1.2s cubic-bezier(.2,.7,.2,1) 200ms both" }}
        />
        <div className="absolute inset-y-0 w-[2px] bg-gray-500/60" style={{ left: `${from * 100}%` }} title="before training" />
      </div>
      <p className="text-xs text-gray-500">{note}</p>
    </div>
  );
}

function StepRepair() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <div className="space-y-3">
        <p className="text-sm leading-6 text-gray-600">
          Training goes on as before, with one change: the vote no longer counts answers that only a rejected method
          explains. The reward on every problem now comes from the identified method. The model still does the
          answering and learns from that reward; the method grades its answers, it does not replace it.
        </p>
        <div className="rounded-2xl border border-[#257de0]/30 bg-[#257de0]/5 p-4">
          <p className="text-sm font-medium text-[#174f91]">Reward on the March question: 7</p>
          <p className="mt-1 text-sm leading-6 text-gray-600">One label, instead of one label per problem.</p>
        </div>
        <p className="text-xs leading-5 text-gray-500">
          To be fair to simpler fixes: here the mistake is always +1, and shifting the vote by the gap the label
          reveals works just as well. DTR&apos;s lead shows on mistakes that change from problem to problem, like the
          date and letter-counting errors further down the page.
        </p>
      </div>
      <div className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
          Mean accuracy on the 14 cases, before and after 150 training steps
        </p>
        <Bar label="DTR" from={0.174} to={0.996} color="#257de0" note="Past 97% on average by step 50; above 97% on every one of the 14 cases at the end." />
        <Bar label="Majority vote" from={0.175} to={0.026} color="#6b7280" note="Locks in on all 14 cases." />
        <Bar
          label="Same label, used as a training example"
          from={0.175}
          to={0.072}
          color="#b8bec8"
          note="Stays below 10% on 13 of the 14 cases."
        />
      </div>
    </div>
  );
}
