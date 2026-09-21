 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";


import { setRememberSession } from "@/integrations/supabase/client";









function toAppUser(u) {
  if (!u) return null;
  const displayName = _nullishCoalesce((_optionalChain([u, 'access', _ => _.user_metadata, 'optionalAccess', _2 => _2.display_name]) ), () => ( null));
  return { uid: u.id, email: _nullishCoalesce(u.email, () => ( null)), displayName };
}

function throwAuthError(error) {
  const authError = new Error(error.message) ;
  authError.code = _nullishCoalesce(error.code, () => ( error.message));
  authError.status = error.status;
  throw authError;
}

export const authService = {
  async current() {
    const { data } = await supabase.auth.getUser();
    return toAppUser(data.user );
  },

  subscribe(cb) {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      cb(toAppUser(_optionalChain([session, 'optionalAccess', _3 => _3.user]) ));
    });
    supabase.auth.getSession().then(({ data }) => cb(toAppUser(_optionalChain([data, 'access', _4 => _4.session, 'optionalAccess', _5 => _5.user]) )));
    return () => sub.subscription.unsubscribe();
  },

  async login(email, password, rememberSession = false) {
    setRememberSession(rememberSession);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throwAuthError(error);
    return toAppUser(data.user );
  },

  async register(
    email,
    password,
    displayName,
    preferences,
    registrationSurvey
  ) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName, preferences, registration_survey: registrationSurvey },
      },
    });
    if (error) throwAuthError(error);

    if (!_optionalChain([data, 'access', _6 => _6.session, 'optionalAccess', _7 => _7.access_token]) || !data.user) {
      throwAuthError({ code: "signup_session_missing", message: "Registration did not return a session." });
    }
    const user = toAppUser(data.user );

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
