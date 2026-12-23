"use client";

import { useState } from "react";

/*
 * Mean greedy accuracy over the 14 error cells of the pre-registered study (mean of three runs per cell,
 * then mean over cells), at training steps 0, 50, 100 and 150. Recomputed from the paper's figure data
 * (research_notes/figures/fig_data.json); identical to Figure 1b.
 */
const STEPS = [0, 50, 100, 150];

type Series = { key: string; name: string; values: number[]; color: string; width: number; emphasis: boolean };

const SERIES: Series[] = [
  { key: "dtr", name: "DTR", values: [0.174, 0.972, 0.993, 0.996], color: "#257de0", width: 3, emphasis: true },
  { key: "vote", name: "Majority vote", values: [0.175, 0.032, 0.028, 0.026], color: "#4b5563", width: 2, emphasis: false },
  { key: "train", name: "Label as a training example", values: [0.175, 0.059, 0.069, 0.072], color: "#a3a9b3", width: 1.5, emphasis: false },
  { key: "worked", name: "Label as a worked example", values: [0.237, 0.069, 0.055, 0.052], color: "#a3a9b3", width: 1.5, emphasis: false },
  { key: "random", name: "Eight random labels", values: [0.175, 0.042, 0.044, 0.045], color: "#a3a9b3", width: 1.5, emphasis: false },
];

const W = 720;
const H = 340;
const M = { l: 52, r: 150, t: 18, b: 44 };
const x = (i: number) => M.l + (i / (STEPS.length - 1)) * (W - M.l - M.r);
const y = (v: number) => M.t + (1 - v) * (H - M.t - M.b);
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export default function DtrCurves() {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  return (
    <figure className="mt-6 rounded-3xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600">
          <span className="flex items-center gap-1.5">
            <span className="h-[3px] w-5 rounded-full bg-[#257de0]" /> DTR
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-5 rounded-full bg-[#4b5563]" /> Majority vote
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-5 rounded-full bg-[#a3a9b3]" /> Same label used as supervision (3 ways)
          </span>
        </div>
        <button
          onClick={() => setTable((t) => !t)}
          className="rounded-full border border-gray-200 px-3 py-1 text-xs text-gray-600 transition hover:border-gray-400"
        >
          {table ? "Show chart" : "Show numbers"}
        </button>
      </div>

      {table ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[460px] text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                <th className="py-2 pr-3 font-medium">Method</th>
                {STEPS.map((s) => (
                  <th key={s} className="px-2 py-2 text-right font-medium">
                    Step {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SERIES.map((s) => (
                <tr key={s.key} className="border-b border-gray-50 last:border-0">
                  <td className={`py-1.5 pr-3 ${s.emphasis ? "font-semibold text-gray-950" : "text-gray-700"}`}>{s.name}</td>
                  {s.values.map((v, i) => (
                    <td key={i} className="px-2 py-1.5 text-right font-mono text-xs text-gray-700">
                      {pct(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative mt-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Mean accuracy over training: DTR rises from 17% to 99.6%; the vote and the three supervised uses of the same label fall below 8%">
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}>
                <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="#eef0f3" />
                <text x={M.l - 10} y={y(v) + 4} textAnchor="end" className="fill-gray-400" fontSize="11">
                  {v * 100}%
                </text>
              </g>
            ))}
            {STEPS.map((s, i) => (
              <text key={s} x={x(i)} y={H - M.b + 20} textAnchor="middle" className="fill-gray-400" fontSize="11">
                {s}
              </text>
            ))}
            <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" className="fill-gray-500" fontSize="11">
              training step
            </text>

            {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={M.t} y2={H - M.b} stroke="#d1d5db" strokeDasharray="3 3" /> : null}

            {[...SERIES].reverse().map((s) => (
              <g key={s.key}>
                <polyline
                  points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.width}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {s.emphasis || s.key === "vote"
                  ? s.values.map((v, i) => (
                      <circle key={i} cx={x(i)} cy={y(v)} r={s.emphasis ? 5 : 4} fill={s.color} stroke="#fff" strokeWidth="2" />
                    ))
                  : null}
              </g>
            ))}

            {/* direct labels */}
            <text x={W - M.r + 12} y={y(0.996) + 4} fontSize="13" fontWeight="600" className="fill-gray-900">
              DTR 99.6%
            </text>
            <text x={W - M.r + 12} y={y(0.026) + 14} fontSize="12" className="fill-gray-600">
              Vote 2.6%
            </text>
            <text x={W - M.r + 12} y={y(0.06) - 22} fontSize="11" className="fill-gray-400">
              Label as supervision
            </text>
            <text x={W - M.r + 12} y={y(0.06) - 9} fontSize="11" className="fill-gray-400">
              4.5–7.2%
            </text>

            {/* hover targets */}
            {STEPS.map((s, i) => (
              <rect
                key={s}
                x={x(i) - (W - M.l - M.r) / 6}
                y={M.t}
                width={(W - M.l - M.r) / 3}
                height={H - M.t - M.b}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onTouchStart={() => setHover(i)}
              />
            ))}
          </svg>

          {hover !== null ? (
            <div
              className="pointer-events-none absolute top-2 z-10 w-60 rounded-xl border border-gray-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur"
              style={{ left: `${(x(hover) / W) * 100}%`, transform: hover >= 2 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
            >
              <p className="mb-1.5 font-medium text-gray-900">Step {STEPS[hover]}</p>
              {SERIES.map((s) => (
                <div key={s.key} className="flex items-center justify-between gap-3 py-0.5">
                  <span className="flex items-center gap-1.5 text-gray-600">
                    <span className="h-[2px] w-3 rounded-full" style={{ background: s.color }} />
                    {s.name}
                  </span>
                  <span className="font-mono text-gray-900">{pct(s.values[hover])}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
      <figcaption className="mt-3 text-xs leading-5 text-gray-500">
        Mean accuracy over the 14 cases of the pre-registered study, three runs each. The worked example starts higher
        because its prompt already contains the solved problem.
      </figcaption>
    </figure>
  );
}
