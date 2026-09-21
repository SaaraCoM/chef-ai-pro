import { isAppLanguage, normalizeAppLanguage, } from "@/models/language";

;

const STORAGE_KEY = "notcooked-language";

export class LanguageService {
   __init() {this.language = "en"}
    __init2() {this.listeners = new Set()}
   __init3() {this.revision = 0}
  

  constructor() {;LanguageService.prototype.__init.call(this);LanguageService.prototype.__init2.call(this);LanguageService.prototype.__init3.call(this);LanguageService.prototype.__init4.call(this);LanguageService.prototype.__init5.call(this);LanguageService.prototype.__init6.call(this);
    if (typeof window !== "undefined") {
      this.language = normalizeAppLanguage(this.savedLanguage());
    }
    this.applyDocumentLanguage();
  }

  __init4() {this.getLanguage = () => this.language}

  __init5() {this.getServerLanguage = () => "en"}

  __init6() {this.subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }}

  setLanguage(language, persist = true) {
    this.revision += 1;
    if (persist && typeof window !== "undefined") {
      try { window.localStorage.setItem(STORAGE_KEY, language); } catch (e) { /* Storage may be disabled. */ }
    }
    if (this.language === language) return;
    this.language = language;
    this.applyDocumentLanguage();
    this.listeners.forEach((listener) => listener());
  }

  resetToPublicDefault() {
    this.setLanguage("en", false);
  }

   savedLanguage() {
    try { return typeof window === "undefined" ? null : window.localStorage.getItem(STORAGE_KEY); }
    catch (e2) { return null; }
  }

  async initializeVisitorLanguage(canApply) {
    const revision = ++this.revision;
    const saved = this.savedLanguage();
    if (isAppLanguage(saved)) {
      if (canApply()) this.setLanguage(saved, false);
      return;
    }
    this.geoLanguage ??= fetch("/api/context?operation=locale", {
      cache: "no-store", signal: AbortSignal.timeout(2000),
    }).then(async (response) => {
      if (!response.ok) return "en" ;
      const body = await response.json();
      return body && typeof body === "object" && "language" in body && body.language === "es" ? "es" : "en";
    }).catch(() => "en" );
    const detected = await this.geoLanguage;
    // Profile hydration and manual choices invalidate an older geo lookup.
    if (revision === this.revision && canApply()) this.setLanguage(detected, false);
  }

   applyDocumentLanguage() {
    if (typeof document !== "undefined") document.documentElement.lang = this.language;
  }
}

export const languageService = new LanguageService();
