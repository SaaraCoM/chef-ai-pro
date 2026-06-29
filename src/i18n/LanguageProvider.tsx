import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { languageService, type AppLanguage } from "@/services/languageService";
import { translations, type TranslationKey } from "./translations";

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
  t: (key: TranslationKey) => string;
  text: (english: string, spanish: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(
    languageService.subscribe,
    languageService.getLanguage,
    languageService.getServerLanguage,
  );

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: (nextLanguage) => languageService.setLanguage(nextLanguage),
    t: (key) => translations[language][key],
    text: (english, spanish) => language === "es" ? spanish : english,
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTranslation(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useTranslation must be used inside LanguageProvider");
  return context;
}
