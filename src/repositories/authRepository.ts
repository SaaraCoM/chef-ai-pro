import { authService } from "@/services/authService";
import type { AppUser, UserPreferences } from "@/models/appUser";
import type { RegistrationSurvey } from "@/models/registrationSurvey";

export const authRepository = {
  current: () => authService.current(),
  subscribe: (cb: (u: AppUser | null) => void) => authService.subscribe(cb),
  login: (email: string, password: string, rememberSession = false) => authService.login(email, password, rememberSession),
  register: (
    email: string,
    password: string,
    displayName: string,
    preferences?: UserPreferences,
    registrationSurvey?: RegistrationSurvey
  ) => authService.register(email, password, displayName, preferences, registrationSurvey),
  logout: () => authService.logout(),
};
