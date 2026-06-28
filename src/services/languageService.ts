import { normalizeAppLanguage, type AppLanguage } from "@/models/language";

export type { AppLanguage } from "@/models/language";

const STORAGE_KEY = "notcooked-language";

export class LanguageService {
  private language: AppLanguage = "en";
  private readonly listeners = new Set<() => void>();

  constructor() {
    if (typeof window !== "undefined") {
      this.language = normalizeAppLanguage(window.localStorage.getItem(STORAGE_KEY));
    }
    this.applyDocumentLanguage();
  }

  getLanguage = (): AppLanguage => this.language;

  getServerLanguage = (): AppLanguage => "en";

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  setLanguage(language: AppLanguage, persist = true): void {
    if (this.language === language) return;
    this.language = language;
    if (persist && typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, language);
    }
    this.applyDocumentLanguage();
    this.listeners.forEach((listener) => listener());
  }

  resetToPublicDefault(): void {
    this.setLanguage("en", false);
  }

  private applyDocumentLanguage(): void {
    if (typeof document !== "undefined") document.documentElement.lang = this.language;
  }
}

export const languageService = new LanguageService();
