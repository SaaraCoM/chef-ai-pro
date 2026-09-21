import { isAppLanguage, normalizeAppLanguage, type AppLanguage } from "@/models/language";

export type { AppLanguage } from "@/models/language";

const STORAGE_KEY = "notcooked-language";

export class LanguageService {
  private language: AppLanguage = "en";
  private readonly listeners = new Set<() => void>();
  private revision = 0;
  private geoLanguage: Promise<AppLanguage> | undefined;

  constructor() {
    if (typeof window !== "undefined") {
      this.language = normalizeAppLanguage(this.savedLanguage());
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
    this.revision += 1;
    if (persist && typeof window !== "undefined") {
      try { window.localStorage.setItem(STORAGE_KEY, language); } catch { /* Storage may be disabled. */ }
    }
    if (this.language === language) return;
    this.language = language;
    this.applyDocumentLanguage();
    this.listeners.forEach((listener) => listener());
  }

  resetToPublicDefault(): void {
    this.setLanguage("en", false);
  }

  private savedLanguage(): string | null {
    try { return typeof window === "undefined" ? null : window.localStorage.getItem(STORAGE_KEY); }
    catch { return null; }
  }

  async initializeVisitorLanguage(canApply: () => boolean): Promise<void> {
    const revision = ++this.revision;
    const saved = this.savedLanguage();
    if (isAppLanguage(saved)) {
      if (canApply()) this.setLanguage(saved, false);
      return;
    }
    this.geoLanguage ??= fetch("/api/context?operation=locale", {
      cache: "no-store", signal: AbortSignal.timeout(2000),
    }).then(async (response) => {
      if (!response.ok) return "en" as const;
      const body: unknown = await response.json();
      return body && typeof body === "object" && "language" in body && body.language === "es" ? "es" : "en";
    }).catch(() => "en" as const);
    const detected = await this.geoLanguage;
    // Profile hydration and manual choices invalidate an older geo lookup.
    if (revision === this.revision && canApply()) this.setLanguage(detected, false);
  }

  private applyDocumentLanguage(): void {
    if (typeof document !== "undefined") document.documentElement.lang = this.language;
  }
}

export const languageService = new LanguageService();
