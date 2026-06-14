const HTML_TAGS = /<[^>]*>/g;
const WHITESPACE = /\s+/g;

function removeControlChars(value: string): string {
  return Array.from(value)
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("");
}

export function sanitizeText(value: unknown, maxLength = 500): string {
  if (typeof value !== "string") return "";
  return removeControlChars(value.normalize("NFKC"))
    .replace(HTML_TAGS, " ")
    .replace(WHITESPACE, " ")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeTextPreservingWhitespace(value: unknown, maxLength = 500): string {
  if (typeof value !== "string") return "";
  return removeControlChars(value.normalize("NFKC"))
    .replace(HTML_TAGS, " ")
    .replace(WHITESPACE, " ")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeTextArray(value: unknown, maxItems = 20, maxLength = 80): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    const clean = sanitizeText(item, maxLength);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= maxItems) break;
  }

  return result;
}

export function sanitizePositiveInteger(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function sanitizeEmail(value: unknown): string {
  const clean = sanitizeText(value, 254).toLowerCase();
  if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return "";
  return clean;
}

export function sanitizeUuid(value: unknown): string {
  const clean = sanitizeText(value, 80).toLowerCase();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(clean)
    ? clean
    : "";
}

export function sanitizeToken(value: unknown, maxLength = 256): string {
  return sanitizeText(value, maxLength).replace(/[^a-zA-Z0-9._:-]/g, "");
}

export function sanitizeCoupon(value: unknown): string {
  return sanitizeText(value, 64).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
}

export function sanitizeHttpUrl(value: unknown): string {
  const clean = sanitizeText(value, 2048);
  if (!clean) return "";

  try {
    const url = new URL(clean);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (url.username || url.password) return "";

    const host = url.hostname.toLowerCase();
    if (
      host === "localhost"
      || host.endsWith(".localhost")
      || host.endsWith(".local")
      || host === "0.0.0.0"
      || host.startsWith("127.")
      || host.startsWith("10.")
      || host.startsWith("192.168.")
      || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
      || host === "::1"
      || host === "[::1]"
    ) {
      return "";
    }

    return url.href;
  } catch {
    return "";
  }
}
