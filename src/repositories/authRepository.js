import { authService } from "@/services/authService";



export const authRepository = {
  current: () => authService.current(),
  subscribe: (cb) => authService.subscribe(cb),
  login: (email, password, rememberSession = false) => authService.login(email, password, rememberSession),
  register: (
    email,
    password,
    displayName,
    preferences,
    registrationSurvey
  ) => authService.register(email, password, displayName, preferences, registrationSurvey),
  logout: () => authService.logout(),
};
