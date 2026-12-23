"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type PieceStyle = "symbols" | "kanji";
interface Settings { pieces: PieceStyle; labels: boolean; setPieces: (p: PieceStyle) => void; setLabels: (b: boolean) => void }

const Ctx = createContext<Settings>({ pieces: "symbols", labels: true, setPieces: () => {}, setLabels: () => {} });
const KEY = "gungi.settings";

/** piece style (symbols or kanji) and the small names on the pieces; remembered in localStorage */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [pieces, setPieces] = useState<PieceStyle>("symbols");
  const [labels, setLabels] = useState(true);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      if (s.pieces === "kanji" || s.pieces === "symbols") setPieces(s.pieces);
      if (typeof s.labels === "boolean") setLabels(s.labels);
    } catch { /* private mode: defaults */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(KEY, JSON.stringify({ pieces, labels })); } catch { /* ignore */ }
  }, [pieces, labels, loaded]);
  return <Ctx.Provider value={{ pieces, labels, setPieces, setLabels }}>{children}</Ctx.Provider>;
}

export const useSettings = () => useContext(Ctx);
