"use client";
import { useCallback, useRef, useState } from "react";
import { GungiGame } from "./GungiGame";
import { GUIDE_STEPS, GungiRules } from "./GungiRules";
import { IconPlus } from "./icons";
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
  const [step, setStep] = useState(0); // the guide step, kept when the Learn tab is left
  const [focus, setFocus] = useState<{ type: number; tier: number; id: number } | null>(null);
  const [inGame, setInGame] = useState(false);
  const [quick, setQuick] = useState(0);
  const [screen, setScreen] = useState<"lobby" | "play">("lobby");
  const [newReq, setNewReq] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const go = (t: "play" | "rules", scroll = true) => {
    setTab(t);
    if (!scroll) return;
    requestAnimationFrame(() => {
      const r = top.current?.getBoundingClientRect();
      if (r && r.top < 0) top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  const openRules = (type?: number, tier?: number) => {
    if (type) { setFocus({ type, tier: tier ?? 1, id: Date.now() }); go("rules", false); }
    else {
      setFocus(null);
      if (step >= GUIDE_STEPS - 1) setStep(0); // the guide from step 1, not the "That's it!" screen
      go("rules");
    }
  };
  // back to the game: the board in view (on phones it lines up under the page header)
  const backToGame = () => {
    setTab("play");
    requestAnimationFrame(() => {
      const el = top.current?.querySelector<HTMLElement>(".gq-play");
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < 0 || window.innerWidth <= 560) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  const onGameState = useCallback((b: boolean) => setInGame(b), []);
  const onScreen = useCallback((s: "lobby" | "play") => setScreen(s), []);
  const askNewGame = () => { setNewReq((n) => n + 1); };
  return (
    <SettingsProvider>
      <div ref={top} className={`gungi gq-app ${className}`}>
        <header className="gq-apphead">
          <div className="gq-brand">
            <span className="gq-seal" aria-hidden>軍</span>
            <div className="gq-brandtext">
              <h2>Gungi</h2>
              <span className="gq-brandsub">the Hunter × Hunter strategy game</span>
            </div>
          </div>
          {screen === "play" && tab === "play" && (
            <button type="button" className="gq-ghost gq-newbtn" onClick={askNewGame}><IconPlus /> New game</button>
          )}
          <div className="gq-tabs" role="tablist" aria-label="Gungi">
            <button type="button" role="tab" aria-selected={tab === "play"} className={tab === "play" ? "gq-on" : ""} onClick={() => go("play")}>
              Play{inGame && tab !== "play" && <span className="gq-tabdot" aria-label="(game in progress)" />}
            </button>
            <button type="button" role="tab" aria-selected={tab === "rules"} className={tab === "rules" ? "gq-on" : ""} onClick={() => go("rules")}>Learn</button>
          </div>
        </header>
        <div role="tabpanel" hidden={tab !== "play"}>
          <GungiGame assetBase={assetBase} onOpenRules={openRules} quickStart={quick} onGameState={onGameState}
            onScreenChange={onScreen} newGameReq={newReq} />
        </div>
        {tab === "rules" && (
          <div role="tabpanel">
            <GungiRules onPlay={() => go("play")} step={step} onStep={setStep} focus={focus}
              onBackToGame={inGame ? backToGame : undefined}
              onPlayBeginner={() => {
                // a game in progress is never thrown away silently: the "Start a new game?" sheet asks first
                if (inGame) { backToGame(); askNewGame(); }
                else { setQuick((q) => q + 1); go("play"); }
              }} />
          </div>
        )}
      </div>
    </SettingsProvider>
  );
}
