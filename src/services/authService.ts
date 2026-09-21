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
        data: { display_name: displayName, preferences, registration_survey: registrationSurvey },
      },
    });
    if (error) throwAuthError(error);

    if (!data.session?.access_token || !data.user) {
      throwAuthError({ code: "signup_session_missing", message: "Registration did not return a session." });
    }
    const user = toAppUser(data.user as SbUser);

    return {
      user,
      needsEmailConfirmation: false,
    };
  },

  async logout() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};
