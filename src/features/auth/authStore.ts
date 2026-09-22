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
  profileLoading: boolean;
  profileError: string | null;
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
  profileLoading: false,
  profileError: null,
  isPremium: false,
  hasCompletedOnboarding: false,
  init: () => {
    authRepository.subscribe(async (u) => {
      const changedUser = get().user?.uid !== u?.uid;
      set({ user: u, initialized: true, ...(changedUser ? { profile: null, profileError: null, profileLoading: false, isPremium: false, hasCompletedOnboarding: false } : {}) });
      if (!u) {
        set({ profile: null, profileLoading: false, profileError: null, isPremium: false, hasCompletedOnboarding: false });
        return;
      }
      // Defer to avoid Supabase deadlock inside the auth state listener.
      setTimeout(async () => {
        if (get().user?.uid !== u.uid || get().profileLoading) return;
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
      if (get().user?.uid !== u.uid) return;
      set({ profile, isPremium: isPremium(profile), hasCompletedOnboarding: hasCompletedOnboarding(profile) });
    } catch (error) {
      if (get().user?.uid === u.uid) {
        set({ profileError: "No se pudo cargar tu perfil. Reinténtalo o vuelve a iniciar sesión." });
      }
      throw error;
    } finally {
      if (get().user?.uid === u.uid) set({ profileLoading: false });
    }
  },
}));
