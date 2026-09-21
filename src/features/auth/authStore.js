 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { create } from "zustand";

import { authRepository } from "@/repositories/authRepository";
import { profileService } from "@/services/profileService";
import { isPremium } from "@/models/appUser";

function hasCompletedOnboarding(profile) {
  if (!_optionalChain([profile, 'optionalAccess', _ => _.preferences]) || typeof profile.preferences !== "object") return false;
  return (profile.preferences ).appTutorialCompleted === true;
}














export const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  initialized: false,
  isPremium: false,
  hasCompletedOnboarding: false,
  init: () => {
    authRepository.subscribe(async (u) => {
      const changedUser = _optionalChain([get, 'call', _2 => _2(), 'access', _3 => _3.user, 'optionalAccess', _4 => _4.uid]) !== _optionalChain([u, 'optionalAccess', _5 => _5.uid]);
      set({ user: u, initialized: true, ...(changedUser ? { profile: null, isPremium: false, hasCompletedOnboarding: false } : {}) });
      if (!u) {
        set({ profile: null, isPremium: false, hasCompletedOnboarding: false });
        return;
      }
      // defer to avoid Supabase deadlock inside auth state listener
      setTimeout(async () => {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            const profile = await profileService.get(u.uid);
            if (_optionalChain([get, 'call', _6 => _6(), 'access', _7 => _7.user, 'optionalAccess', _8 => _8.uid]) !== u.uid) return;
            if (profile) {
              set({ profile, isPremium: isPremium(profile), hasCompletedOnboarding: hasCompletedOnboarding(profile) });
              return;
            }
          } catch (e) {
            if (attempt === 2) console.error("Failed to load profile", e);
          }
          await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
        }
        console.error("Profile row was not available after authentication", { uid: u.uid });
      }, 0);
    });
  },
  setUser: (u) => set({ user: u }),
  setProfile: (profile) => set({ profile, isPremium: isPremium(profile), hasCompletedOnboarding: hasCompletedOnboarding(profile) }),
  setHasCompletedOnboarding: (value) => set({ hasCompletedOnboarding: value }),
  refreshProfile: async () => {
    const u = get().user;
    if (!u) return;
    const profile = await profileService.get(u.uid);
    set({ profile, isPremium: isPremium(profile), hasCompletedOnboarding: hasCompletedOnboarding(profile) });
  },
}));
