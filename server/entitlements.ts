export interface PremiumProfileRow {
  plan?: string | null;
  is_creator?: boolean | null;
  subscription_status?: string | null;
  premium_expires_at?: string | null;
}

function hasNotExpired(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return true;
  const time = new Date(expiresAt).getTime();
  return Number.isFinite(time) && time > Date.now();
}

export function hasPremiumEntitlement(profile: PremiumProfileRow | null | undefined): boolean {
  if (!profile) return false;
  if (profile.is_creator === true) return true;
  return profile.plan === "premium"
    && (profile.subscription_status === "active" || profile.subscription_status === "trialing")
    && hasNotExpired(profile.premium_expires_at);
}
