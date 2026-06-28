import { useEffect } from "react";
import { useAuthStore } from "@/features/auth/authStore";
import { analyticsService } from "@/services/analyticsService";
import { languageService } from "@/services/languageService";

export function AnalyticsBridge() {
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const initialized = useAuthStore((state) => state.initialized);

  useEffect(() => {
    analyticsService.initialize();
  }, []);

  useEffect(() => {
    if (profile) {
      const preferredLanguage = profile.preferences.preferredLanguage ?? "en";
      languageService.setLanguage(preferredLanguage);
      analyticsService.identify(profile.id, {
        language: preferredLanguage,
        user_state: profile.plan,
      });
      return;
    }
    if (initialized && !user) {
      languageService.resetToPublicDefault();
      analyticsService.reset();
    }
  }, [initialized, profile, user]);

  return null;
}
