"use client";
import { useRef, useState } from "react";
import { GungiGame } from "./GungiGame";
import { GungiRules } from "./GungiRules";
import { PieceIcon } from "./pieceIcons";
import { SettingsProvider } from "./settings";
import "../gungi.css";

export interface GungiAppProps {
  /** URL prefix of the static files (models/ and ort/), default "/gungi" */
  assetBase?: string;
  /** which tab opens first ("rules" = the Learn tab) */
  initialTab?: "play" | "rules";
  className?: string;
}

/** Gungi: play (friend / Meruem / classic bot) and learn the rules, in one card. */
export default function GungiApp({ assetBase = "/gungi", initialTab = "play", className = "" }: GungiAppProps) {
  const [tab, setTab] = useState(initialTab);
  const top = useRef<HTMLDivElement>(null);
  const go = (t: "play" | "rules") => {
    setTab(t);
    requestAnimationFrame(() => {
      const r = top.current?.getBoundingClientRect();
      if (r && r.top < 0) top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  return (
    <SettingsProvider>
      <div ref={top} className={`gungi gq-app ${className}`}>
        <header className="gq-apphead">
          <div className="gq-brand">
            <span className="gq-logo" aria-hidden><PieceIcon type={1} /></span>
            <h2>Gungi</h2>
            <span className="gq-brandsub">the Hunter × Hunter strategy game</span>
          </div>
          <div className="gq-tabs" role="tablist" aria-label="Gungi">
            <button type="button" role="tab" aria-selected={tab === "play"} className={tab === "play" ? "gq-on" : ""} onClick={() => go("play")}>Play</button>
            <button type="button" role="tab" aria-selected={tab === "rules"} className={tab === "rules" ? "gq-on" : ""} onClick={() => go("rules")}>Learn</button>
          </div>
        </header>
        <div role="tabpanel" hidden={tab !== "play"}><GungiGame assetBase={assetBase} onOpenRules={() => go("rules")} /></div>
        {tab === "rules" && <div role="tabpanel"><GungiRules onPlay={() => go("play")} /></div>}
      </div>
    </SettingsProvider>
  );
}
