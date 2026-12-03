import { createContext, useContext } from "react";
import type { Language, TranslationKey } from "./i18n";
import type { PlayerAccount } from "./types";

export type AppContextValue = {
  user: { id: string; email?: string } | null;
  accounts: PlayerAccount[];
  activeAccount: PlayerAccount | null;
  setActiveAccountId: (id: string) => void;
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
  syncStatus: "connecting" | "connected" | "disconnected";
};
export const AppContext = createContext<AppContextValue | null>(null);
export function useAppContext() {
  const value = useContext(AppContext);
  if (!value) throw new Error("App context is unavailable");
  return value;
}