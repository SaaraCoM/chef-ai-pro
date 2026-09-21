 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }export const SUPPORTED_LANGUAGES = [
  { code: "en", nativeName: "English", promptName: "English" },
  { code: "es", nativeName: "Español", promptName: "Spanish" },
  { code: "de", nativeName: "Deutsch", promptName: "German" },
  { code: "it", nativeName: "Italiano", promptName: "Italian" },
  { code: "fr", nativeName: "Français", promptName: "French" },
  { code: "pt", nativeName: "Português", promptName: "Portuguese" },
] ;

 

const supportedLanguageCodes = new Set(SUPPORTED_LANGUAGES.map((language) => language.code));

export function isAppLanguage(value) {
  return typeof value === "string" && supportedLanguageCodes.has(value);
}

export function normalizeAppLanguage(value) {
  return isAppLanguage(value) ? value : "en";
}

export function getLanguagePromptName(language) {
  return _nullishCoalesce(_optionalChain([SUPPORTED_LANGUAGES, 'access', _ => _.find, 'call', _2 => _2((candidate) => candidate.code === language), 'optionalAccess', _3 => _3.promptName]), () => ( "English"));
}
