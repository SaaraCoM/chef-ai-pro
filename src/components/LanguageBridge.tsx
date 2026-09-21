import { useEffect } from "react";
import { useAuthStore } from "@/features/auth/authStore";
import { languageService } from "@/services/languageService";

export function LanguageBridge() {
  const { user, profile, initialized } = useAuthStore();
  useEffect(() => {
    let active = true;
    if (user && profile?.id === user.uid) {
      languageService.setLanguage(profile.preferences.preferredLanguage ?? "en", false);
    } else if (initialized && !user) {
      void languageService.initializeVisitorLanguage(() => active && !useAuthStore.getState().user);
    }
    return () => { active = false; };
  }, [user, profile, initialized]);
  return null;
}
