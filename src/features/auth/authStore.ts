import { create } from "zustand";
import type { AppUser, UserProfile } from "@/models/appUser";
import { authRepository } from "@/repositories/authRepository";
import { profileService } from "@/services/profileService";
import { isPremium } from "@/models/appUser";

function hasCompletedOnboarding(profile: UserProfile | null): boolean {
  if (!profile?.preferences || typeof profile.preferences !== "object") return false;
  return (profile.preferences as { appTutorialCompleted?: unknown }).appTutorialCompleted === true;
}

interface AuthState {
  user: AppUser | null;
  profile: UserProfile | null;
  initialized: boolean;
  isPremium: boolean;
  hasCompletedOnboarding: boolean;
  init: () => void;
  setUser: (u: AppUser | null) => void;
  setProfile: (profile: UserProfile | null) => void;
  setHasCompletedOnboarding: (value: boolean) => void;
  refreshProfile: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  initialized: false,
  isPremium: false,
  hasCompletedOnboarding: false,
  init: () => {
    authRepository.subscribe(async (u) => {
      const changedUser = get().user?.uid !== u?.uid;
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
            if (get().user?.uid !== u.uid) return;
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
