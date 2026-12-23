"use client";
import { useRef, useState } from "react";
import { GungiGame } from "./GungiGame";
import { GungiRules } from "./GungiRules";
import "../gungi.css";

export interface GungiAppProps {
  /** URL prefix of the static files (models/ and ort/), default "/gungi" */
  assetBase?: string;
  /** which tab opens first */
  initialTab?: "play" | "rules";
  className?: string;
}

/** Gungi: play (friend / Meruem / classic bot) and the visual rules, in one card. */
export default function GungiApp({ assetBase = "/gungi", initialTab = "play", className = "" }: GungiAppProps) {
  const [tab, setTab] = useState(initialTab);
  const top = useRef<HTMLDivElement>(null);
  const go = (t: "play" | "rules") => {
    setTab(t);
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  return (
    <div ref={top} className={`gungi gq-app ${className}`}>
      <header className="gq-apphead">
        <div className="gq-brand">
          <span className="gq-hanko" aria-hidden>軍儀</span>
          <div>
            <h2>Gungi</h2>
            <p>The strategy game from Hunter × Hunter, in your browser.</p>
          </div>
        </div>
        <div className="gq-tabs" role="tablist" aria-label="Gungi">
          <button type="button" role="tab" aria-selected={tab === "play"} className={`gq-tab ${tab === "play" ? "gq-on" : ""}`} onClick={() => go("play")}>Play</button>
          <button type="button" role="tab" aria-selected={tab === "rules"} className={`gq-tab ${tab === "rules" ? "gq-on" : ""}`} onClick={() => go("rules")}>Rules</button>
        </div>
      </header>
      <div role="tabpanel" hidden={tab !== "play"}><GungiGame assetBase={assetBase} onOpenRules={() => go("rules")} /></div>
      {tab === "rules" && <div role="tabpanel"><GungiRules onPlay={() => go("play")} /></div>}
    </div>
  );
}
