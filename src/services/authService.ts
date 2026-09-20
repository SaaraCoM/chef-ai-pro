import { supabase } from "@/integrations/supabase/client";
import type { AppUser, UserPreferences } from "@/models/appUser";
import type { RegistrationSurvey } from "@/models/registrationSurvey";
import { setRememberSession } from "@/integrations/supabase/client";

type SbUser = { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null | undefined;
type SupabaseAuthError = Error & { code?: string; status?: number };

export interface RegisterResult {
  user: AppUser | null;
  needsEmailConfirmation: boolean;
}

function toAppUser(u: SbUser): AppUser | null {
  if (!u) return null;
  const displayName = (u.user_metadata?.display_name as string | undefined) ?? null;
  return { uid: u.id, email: u.email ?? null, displayName };
}

function throwAuthError(error: { message: string; code?: string; status?: number }): never {
  const authError = new Error(error.message) as SupabaseAuthError;
  authError.code = error.code ?? error.message;
  authError.status = error.status;
  throw authError;
}

export const authService = {
  async current(): Promise<AppUser | null> {
    const { data } = await supabase.auth.getUser();
    return toAppUser(data.user as SbUser);
  },

  subscribe(cb: (u: AppUser | null) => void) {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      cb(toAppUser(session?.user as SbUser));
    });
    supabase.auth.getSession().then(({ data }) => cb(toAppUser(data.session?.user as SbUser)));
    return () => sub.subscription.unsubscribe();
  },

  async login(email: string, password: string, rememberSession = false): Promise<AppUser> {
    setRememberSession(rememberSession);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throwAuthError(error);
    return toAppUser(data.user as SbUser)!;
  },

  async register(
    email: string,
    password: string,
    displayName: string,
    preferences?: UserPreferences,
    registrationSurvey?: RegistrationSurvey
  ): Promise<RegisterResult> {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/confirm-email`,
        data: { display_name: displayName, preferences, registration_survey: registrationSurvey },
      },
    });
    if (error) throwAuthError(error);

    let user = toAppUser(data.user as SbUser);
    let sessionToken = data.session?.access_token ?? null;
    const sessionToken = data.session?.access_token ?? null;

    // Si la sesión no vino directamente en signUp, intentamos inicio de sesión transparente
    // Si la sesión no vino directamente en signUp, realizamos inicio de sesión transparente con NotCooked Supabase
    if (!sessionToken && user) {
      try {
        const loginResult = await supabase.auth.signInWithPassword({ email, password });
        if (loginResult.data.session) {
          sessionToken = loginResult.data.session.access_token;
        if (loginResult.data.user) {
        if (loginResult.data?.user) {
          user = toAppUser(loginResult.data.user as SbUser);
        }
      } catch {
      } catch (_loginError) {
        // En caso de que la sesión ya esté activa mediante listener
        // La sesión puede haberse emitido por el listener reactivo
      }
    }

    return {
      user: toAppUser(data.user as SbUser),
      needsEmailConfirmation: !data.session?.access_token,
      user,
      needsEmailConfirmation: false,
    };
  },

  async logout() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};
