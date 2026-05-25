import { profileService } from "@/services/profileService";

export const FREE_COUPON = "CHEFFGRATIS";

export function isFreeCoupon(code: string): boolean {
  return code.trim().toUpperCase() === FREE_COUPON;
}

export const subscriptionService = {
  /** Applies the internal free-activation coupon. Returns the updated profile. */
  async applyFreeCoupon(uid: string) {
    return profileService.activatePremiumFree(uid);
  },
};