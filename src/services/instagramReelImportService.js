 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";
import { instagramImportPreviewSchema, } from "@/models/instagramImport";


export const instagramReelImportService = {
  async preview(url, language) {
    const { data } = await supabase.auth.getSession();
    const accessToken = _optionalChain([data, 'access', _ => _.session, 'optionalAccess', _2 => _2.access_token]);
    if (!accessToken) throw new AppError("Tu sesión ha caducado.", "auth/session-missing");

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 58000);
    try {
      const response = await fetch("/api/import-instagram-reel", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ url, language }),
        signal: controller.signal,
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new AppError(_optionalChain([body, 'optionalAccess', _3 => _3.error, 'optionalAccess', _4 => _4.message]) || "No se pudo importar el Reel.", _optionalChain([body, 'optionalAccess', _5 => _5.error, 'optionalAccess', _6 => _6.code]) || `http/${response.status}`);
      }
      return instagramImportPreviewSchema.parse(body);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw new AppError("Instagram ha tardado demasiado en responder.", "instagram/timeout");
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  },
};
