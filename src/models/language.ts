export const SUPPORTED_LANGUAGES = [
  { code: "en", nativeName: "English", promptName: "English" },
  { code: "es", nativeName: "Español", promptName: "Spanish" },
  { code: "de", nativeName: "Deutsch", promptName: "German" },
  { code: "it", nativeName: "Italiano", promptName: "Italian" },
  { code: "fr", nativeName: "Français", promptName: "French" },
  { code: "pt", nativeName: "Português", promptName: "Portuguese" },
] as const;

export type AppLanguage = typeof SUPPORTED_LANGUAGES[number]["code"];

const supportedLanguageCodes = new Set<string>(SUPPORTED_LANGUAGES.map((language) => language.code));

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === "string" && supportedLanguageCodes.has(value);
}

export function normalizeAppLanguage(value: unknown): AppLanguage {
  return isAppLanguage(value) ? value : "en";
}

export function getLanguagePromptName(language: AppLanguage): string {
  return SUPPORTED_LANGUAGES.find((candidate) => candidate.code === language)?.promptName ?? "English";
}
