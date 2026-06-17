import { create } from "zustand";
import type { AppUser, UserProfile } from "@/models/appUser";
import { authRepository } from "@/repositories/authRepository";
import { profileService } from "@/services/profileService";
import { isPremium } from "@/models/appUser";

interface AuthState {
  user: AppUser | null;
  profile: UserProfile | null;
  initialized: boolean;
  isPremium: boolean;
  init: () => void;
  setUser: (u: AppUser | null) => void;
  setProfile: (profile: UserProfile | null) => void;
  refreshProfile: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  initialized: false,
  isPremium: false,
  init: () => {
    authRepository.subscribe(async (u) => {
      set({ user: u, initialized: true });
      if (!u) {
        set({ profile: null, isPremium: false });
        return;
      }
      // defer to avoid Supabase deadlock inside auth state listener
      setTimeout(async () => {
        try {
          const profile = await profileService.get(u.uid);
          set({ profile, isPremium: isPremium(profile) });
        } catch (e) {
          console.error("Failed to load profile", e);
        }
      }, 0);
    });
  },
  setUser: (u) => set({ user: u }),
  setProfile: (profile) => set({ profile, isPremium: isPremium(profile) }),
  refreshProfile: async () => {
    const u = get().user;
    if (!u) return;
    const profile = await profileService.get(u.uid);
    set({ profile, isPremium: isPremium(profile) });
  },
}));
