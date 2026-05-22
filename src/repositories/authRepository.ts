import { authService } from "@/services/authService";
import type { AppUser } from "@/models/appUser";

export const authRepository = {
  current: () => authService.current(),
  subscribe: (cb: (u: AppUser | null) => void) => authService.subscribe(cb),
  login: (email: string, password: string) => authService.login(email, password),
  register: (email: string, password: string, displayName: string) =>
    authService.register(email, password, displayName),
  logout: () => authService.logout(),
};