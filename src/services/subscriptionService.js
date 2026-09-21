 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";







async function manageStripeSubscription(action) {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = _optionalChain([sessionData, 'access', _ => _.session, 'optionalAccess', _2 => _2.access_token]);
  if (!accessToken) throw new Error("Tu sesion ha caducado. Vuelve a iniciar sesion.");

  const response = await fetch("/api/manage-subscription", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(_optionalChain([data, 'optionalAccess', _3 => _3.error]) || "No se pudo gestionar la suscripcion.");
  }

  return {
    cancelAtPeriodEnd: _optionalChain([data, 'optionalAccess', _4 => _4.cancelAtPeriodEnd]) === true,
    currentPeriodEnd: typeof _optionalChain([data, 'optionalAccess', _5 => _5.currentPeriodEnd]) === "string" ? data.currentPeriodEnd : null,
    status: typeof _optionalChain([data, 'optionalAccess', _6 => _6.status]) === "string" ? data.status : "unknown",
  };
}

export const subscriptionService = {
  getManagementStatus() {
    return manageStripeSubscription("status");
  },

  cancelAtPeriodEnd() {
    return manageStripeSubscription("cancel");
  },

  /**
   * Applies a coupon code. Validation happens server-side in the apply-coupon
   * edge function; the client never sees the list of valid codes.
   */
  async applyCoupon(code) {
    const trimmed = code.trim();
    if (!trimmed) throw new Error("Introduce un código.");
    const { data, error } = await supabase.functions.invoke("apply-coupon", {
      body: { code: trimmed },
    });
    if (error) {
      const msg = _optionalChain([(data ), 'optionalAccess', _7 => _7.error]) || error.message || "Cupón no válido";
      throw new Error(msg);
    }
    if (!data || (data ).ok !== true) {
      throw new Error(_optionalChain([(data ), 'optionalAccess', _8 => _8.error]) || "Cupón no válido");
    }
  },
};
