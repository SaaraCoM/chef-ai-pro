import { useEffect, useState } from "react";
import { Languages, Loader2, Save, User } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PremiumButton } from "@/components/PremiumButton";
import { LoadingView } from "@/components/LoadingView";
import { useAuthStore } from "@/features/auth/authStore";
import { profileService } from "@/services/profileService";
import { emptyPreferences, type UserPreferences } from "@/models/appUser";
import { PreferencesEditor } from "./PreferencesEditor";
import { Seo } from "@/components/Seo";
import { useTranslation } from "@/i18n/LanguageProvider";
import { analyticsService } from "@/services/analyticsService";
import { normalizeAppLanguage, SUPPORTED_LANGUAGES } from "@/models/language";
import { SubscriptionManagement } from "./SubscriptionManagement";
import { Button } from "@/components/ui/button";

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const profileError = useAuthStore((s) => s.profileError);
  const profileLoading = useAuthStore((s) => s.profileLoading);
  const [displayName, setDisplayName] = useState("");
  const [prefs, setPrefs] = useState<UserPreferences>(emptyPreferences());
  const [saving, setSaving] = useState(false);
  const { setLanguage, t, text } = useTranslation();

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName ?? "");
      setPrefs(profile.preferences ?? emptyPreferences());
    }
  }, [profile]);

  if (user && !profile && profileError) return (
    <div role="alert" className="space-y-4">
      <PageHeader title={text("My profile", "Mi perfil")} />
      <p>{text("Your profile could not be loaded. Try again or sign in again.", "No se pudo cargar tu perfil. Reinténtalo o vuelve a iniciar sesión.")}</p>
      <Button disabled={profileLoading} onClick={() => void refreshProfile().catch(() => undefined)}>
        {text("Try again", "Reintentar")}
      </Button>
    </div>
  );
  if (!user || !profile) return <LoadingView label={text("Loading profile...", "Cargando perfil...")} />;

  const onSave = async () => {
    setSaving(true);
    try {
      if (displayName.trim() && displayName !== (profile.displayName ?? "")) {
        await profileService.updateDisplayName(user.uid, displayName.trim());
      }
      await profileService.updatePreferences(user.uid, prefs);
      await refreshProfile();
      toast.success(text("Profile updated", "Perfil actualizado"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : text("Could not save", "No se pudo guardar"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Seo title={text("My profile — NotCooked", "Mi perfil — NotCooked")} description={text("Personalize AI with your cooking preferences, intolerances and available tools.", "Personaliza la IA con tus preferencias de cocina, intolerancias y utensilios disponibles.")} path="/profile" noIndex />
      <PageHeader title={text("My profile", "Mi perfil")} subtitle={text("Personalize AI with your cooking preferences", "Personaliza la IA con tus preferencias de cocina")} />

      <div className="space-y-6">
        <SectionCard title={text("Account details", "Datos de cuenta")} icon={<User className="h-5 w-5" />}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="displayName">{text("Name", "Nombre")}</Label>
              <Input id="displayName" value={displayName} maxLength={60} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profileEmail">Email</Label>
              <Input id="profileEmail" value={profile.email ?? ""} disabled />
            </div>
          </div>
        </SectionCard>

        <SubscriptionManagement
          hasStripeSubscription={Boolean(profile.stripeSubscriptionId)}
          isPremium={profile.plan === "premium" || profile.isCreator}
        />

        <SectionCard title={t("profile.languageTitle")} icon={<Languages className="h-5 w-5" />}>
          <div className="max-w-md space-y-2">
            <Label htmlFor="preferredLanguage">{t("profile.languageLabel")}</Label>
            <select
              id="preferredLanguage"
              value={prefs.preferredLanguage ?? "en"}
              onChange={(event) => {
                const preferredLanguage = normalizeAppLanguage(event.target.value);
                setPrefs((current) => ({ ...current, preferredLanguage }));
                setLanguage(preferredLanguage);
                analyticsService.capture("language_selected", { language: preferredLanguage, source: "profile" });
              }}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {SUPPORTED_LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>{language.nativeName}</option>
              ))}
            </select>
            <p className="text-sm text-muted-foreground">{t("profile.languageDescription")}</p>
          </div>
        </SectionCard>

        <PreferencesEditor value={prefs} onChange={setPrefs} />

        <div className="flex justify-end">
          <PremiumButton onClick={onSave} disabled={saving} size="lg" className="min-w-[180px]">
            {saving ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />{text("Saving...", "Guardando...")}</> : <><Save className="mr-2 h-5 w-5" />{text("Save profile", "Guardar perfil")}</>}
          </PremiumButton>
        </div>
      </div>
    </div>
  );
}
