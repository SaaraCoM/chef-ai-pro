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
  profileLoading: false,
  profileError: null,
  isPremium: false,
  hasCompletedOnboarding: false,
  init: () => {
    authRepository.subscribe(async (u) => {
      const changedUser = _optionalChain([get, 'call', _2 => _2(), 'access', _3 => _3.user, 'optionalAccess', _4 => _4.uid]) !== _optionalChain([u, 'optionalAccess', _5 => _5.uid]);
      set({ user: u, initialized: true, ...(changedUser ? { profile: null, profileError: null, profileLoading: false, isPremium: false, hasCompletedOnboarding: false } : {}) });
      if (!u) {
        set({ profile: null, profileLoading: false, profileError: null, isPremium: false, hasCompletedOnboarding: false });
        return;
      }
      // Defer to avoid Supabase deadlock inside the auth state listener.
      setTimeout(async () => {
        if (_optionalChain([get, 'call', _6 => _6(), 'access', _7 => _7.user, 'optionalAccess', _8 => _8.uid]) !== u.uid || get().profileLoading) return;
        await get().refreshProfile().catch(() => undefined);
      }, 0);
    });
  },
  setUser: (u) => set({ user: u }),
  setProfile: (profile) => set({ profile, profileError: null, isPremium: isPremium(profile), hasCompletedOnboarding: hasCompletedOnboarding(profile) }),
  setHasCompletedOnboarding: (value) => set({ hasCompletedOnboarding: value }),
  refreshProfile: async () => {
    const u = get().user;
    if (!u) return;
    set({ profileLoading: true, profileError: null });
    try {
      const profile = await profileService.getOrCreate(u.uid);
      if (_optionalChain([get, 'call', _9 => _9(), 'access', _10 => _10.user, 'optionalAccess', _11 => _11.uid]) !== u.uid) return;
      set({ profile, isPremium: isPremium(profile), hasCompletedOnboarding: hasCompletedOnboarding(profile) });
    } catch (error) {
      if (_optionalChain([get, 'call', _12 => _12(), 'access', _13 => _13.user, 'optionalAccess', _14 => _14.uid]) === u.uid) {
        set({ profileError: "No se pudo cargar tu perfil. Reinténtalo o vuelve a iniciar sesión." });
      }
      throw error;
    } finally {
      if (_optionalChain([get, 'call', _15 => _15(), 'access', _16 => _16.user, 'optionalAccess', _17 => _17.uid]) === u.uid) set({ profileLoading: false });
    }
  },
}));
