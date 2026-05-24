import { create } from "zustand";
import type { AppUser } from "@/models/appUser";
import { authRepository } from "@/repositories/authRepository";

interface AuthState {
  user: AppUser | null;
  initialized: boolean;
  init: () => void;
  setUser: (u: AppUser | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  initialized: false,
  init: () => {
    authRepository.subscribe((u) => set({ user: u, initialized: true }));
  },
  setUser: (u) => set({ user: u }),
}));