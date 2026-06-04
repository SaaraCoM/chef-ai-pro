import { useEffect, useState } from "react";
import { Loader2, Save, User } from "lucide-react";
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

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const [displayName, setDisplayName] = useState("");
  const [prefs, setPrefs] = useState<UserPreferences>(emptyPreferences());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName ?? "");
      setPrefs(profile.preferences ?? emptyPreferences());
    }
  }, [profile]);

  if (!user || !profile) return <LoadingView label="Cargando perfil..." />;

  const onSave = async () => {
    setSaving(true);
    try {
      if (displayName.trim() && displayName !== (profile.displayName ?? "")) {
        await profileService.updateDisplayName(user.uid, displayName.trim());
      }
      await profileService.updatePreferences(user.uid, prefs);
      await refreshProfile();
      toast.success("Perfil actualizado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Seo title="Mi perfil — ChefIA Pro" description="Personaliza la IA con tus preferencias de cocina, intolerancias y utensilios disponibles." path="/profile" noIndex />
      <PageHeader title="Mi perfil" subtitle="Personaliza la IA con tus preferencias de cocina" />

      <div className="space-y-6">
        <SectionCard title="Datos de cuenta" icon={<User className="h-5 w-5" />}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="displayName">Nombre</Label>
              <Input id="displayName" value={displayName} maxLength={60} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={profile.email ?? ""} disabled />
            </div>
          </div>
        </SectionCard>

        <PreferencesEditor value={prefs} onChange={setPrefs} />

        <div className="flex justify-end">
          <PremiumButton onClick={onSave} disabled={saving} size="lg" className="min-w-[180px]">
            {saving ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Guardando...</> : <><Save className="mr-2 h-5 w-5" />Guardar perfil</>}
          </PremiumButton>
        </div>
      </div>
    </div>
  );
}