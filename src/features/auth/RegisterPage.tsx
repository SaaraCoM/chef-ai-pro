import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, ChefHat, Clock3, GraduationCap, Loader2, Sparkles, Users, Utensils, WalletCards } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { authRepository } from "@/repositories/authRepository";
import { friendlyAuthError } from "@/core/errors";
import { APP_NAME, COMMON_TOOLS, DIETARY_PRESETS } from "@/core/constants";
import { Seo } from "@/components/Seo";
import { cn } from "@/lib/utils";
import { profileService } from "@/services/profileService";
import { preferencesForCookingLevel, type UserPreferences } from "@/models/appUser";
import { COOKING_LEVEL_OPTIONS, INTOLERANCE_OPTIONS } from "@/features/profile/preferenceOptions";
import { defaultRegistrationSurvey, RegistrationSurveyNormalizer, type RegistrationSurvey } from "@/models/registrationSurvey";
import { registrationSurveyService } from "@/services/registrationSurveyService";
import { useAuthStore } from "@/features/auth/authStore";

const schema = z.object({
  displayName: z.string().min(2, "Mínimo 2 caracteres"),
  email: z.string().email("Email no válido"),
  password: z.string().min(6, "Mínimo 6 caracteres"),
  cookingLevel: z.enum(["nivel_cero", "principiante", "intermedio"]),
  studentMode: z.boolean(),
  weeklyBudgetEuros: z.number().min(5).max(250),
  dietPresets: z.array(z.string()),
  intolerances: z.array(z.string()),
  tools: z.array(z.string()),
  mainGoal: z.enum(["ahorrar", "comer_mejor", "aprender", "ganar_tiempo"]),
  cookingFrequency: z.enum(["casi_nunca", "varias_veces_semana", "cada_dia"]),
  planningStyle: z.enum(["improviso", "planifico_basico", "batch_cooking"]),
  householdSize: z.number().min(1).max(8),
  maxCookingTime: z.enum(["menos_15", "15_30", "30_45", "mas_45"]),
});

type Form = z.infer<typeof schema>;

const STEPS = ["Tu cocina", "Preferencias", "Encuesta", "Cuenta"] as const;
const LAST_STEP_INDEX = STEPS.length - 1;

const MAIN_GOAL_OPTIONS: Array<{ id: RegistrationSurvey["mainGoal"]; label: string; description: string }> = [
  { id: "ahorrar", label: "Ahorrar dinero", description: "Priorizar recetas económicas y compra eficiente." },
  { id: "comer_mejor", label: "Comer mejor", description: "Mejor equilibrio semanal sin complicar la cocina." },
  { id: "aprender", label: "Aprender a cocinar", description: "Más explicaciones y técnicas básicas paso a paso." },
  { id: "ganar_tiempo", label: "Ganar tiempo", description: "Recetas rápidas, batch cooking y menos decisiones." },
];

const COOKING_FREQUENCY_OPTIONS: Array<{ id: RegistrationSurvey["cookingFrequency"]; label: string }> = [
  { id: "casi_nunca", label: "Casi nunca" },
  { id: "varias_veces_semana", label: "Varias veces por semana" },
  { id: "cada_dia", label: "Cada día" },
];

const PLANNING_STYLE_OPTIONS: Array<{ id: RegistrationSurvey["planningStyle"]; label: string }> = [
  { id: "improviso", label: "Improviso" },
  { id: "planifico_basico", label: "Planifico lo justo" },
  { id: "batch_cooking", label: "Batch cooking" },
];

const COOKING_TIME_OPTIONS: Array<{ id: RegistrationSurvey["maxCookingTime"]; label: string }> = [
  { id: "menos_15", label: "Menos de 15 min" },
  { id: "15_30", label: "15-30 min" },
  { id: "30_45", label: "30-45 min" },
  { id: "mas_45", label: "Más de 45 min" },
];

const PROFILE_PRESETS: Array<{
  id: UserPreferences["cookingLevel"];
  title: string;
  description: string;
  studentMode: boolean;
  weeklyBudgetEuros: number;
  tools: string[];
}> = [
  {
    id: "nivel_cero",
    title: "Estudiante o nivel cero",
    description: "Recetas baratas, pasos muy explicados y pocos utensilios.",
    studentMode: true,
    weeklyBudgetEuros: 25,
    tools: ["Microondas", "Sartén", "Olla", "Cuchillo", "Tabla de cortar", "Bol"],
  },
  {
    id: "principiante",
    title: "Estoy aprendiendo",
    description: "Guía clara, margen de error y técnicas básicas.",
    studentMode: false,
    weeklyBudgetEuros: 35,
    tools: ["Sartén", "Olla", "Horno", "Cuchillo", "Tabla de cortar", "Bol"],
  },
  {
    id: "intermedio",
    title: "Sé cocinar",
    description: "Menos explicación básica y más foco en técnica y ejecución.",
    studentMode: false,
    weeklyBudgetEuros: 45,
    tools: ["Sartén", "Olla", "Horno", "Batidora", "Cuchillo", "Tabla de cortar", "Báscula"],
  },
];

function toggle(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "motion-chip rounded-full border px-4 py-2 text-sm font-semibold",
        active ? "border-primary bg-primary text-primary-foreground shadow-elegant" : "border-border bg-card hover:border-primary/50"
      )}
    >
      {children}
    </button>
  );
}

function SurveyChoice({
  active,
  onClick,
  title,
  description,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-xl border p-3 text-left transition-colors",
        active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50"
      )}
    >
      <span className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border",
            active ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40"
          )}
        >
          {active ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
        </span>
        <span>
          <span className="block text-sm font-bold">{title}</span>
          {description ? <span className="mt-1 block text-sm text-muted-foreground">{description}</span> : null}
        </span>
      </span>
    </button>
  );
}

export default function RegisterPage() {
  const [step, setStep] = useState(0);
  const submitLockedRef = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || "/app";

  const form = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      ...preferencesForCookingLevel("nivel_cero"),
      ...defaultRegistrationSurvey(),
    },
  });

  const selectedLevel = form.watch("cookingLevel");
  const selectedDiet = form.watch("dietPresets");
  const selectedIntolerances = form.watch("intolerances");
  const selectedTools = form.watch("tools");
  const selectedMainGoal = form.watch("mainGoal");
  const selectedCookingFrequency = form.watch("cookingFrequency");
  const selectedPlanningStyle = form.watch("planningStyle");
  const selectedMaxCookingTime = form.watch("maxCookingTime");
  const selectedOption = useMemo(
    () => COOKING_LEVEL_OPTIONS.find((option) => option.id === selectedLevel),
    [selectedLevel]
  );

  const applyPreset = (preset: (typeof PROFILE_PRESETS)[number]) => {
    form.setValue("cookingLevel", preset.id, { shouldDirty: true });
    form.setValue("studentMode", preset.studentMode, { shouldDirty: true });
    form.setValue("weeklyBudgetEuros", preset.weeklyBudgetEuros, { shouldDirty: true });
    form.setValue("tools", preset.tools, { shouldDirty: true });
  };

  const goNext = async () => {
    if (step === LAST_STEP_INDEX) return;
    if (step === 0) {
      const ok = await form.trigger(["cookingLevel", "studentMode"]);
      if (!ok) return;
    }
    if (step === 1) {
      const ok = await form.trigger(["weeklyBudgetEuros", "dietPresets", "intolerances", "tools"]);
      if (!ok) return;
    }
    if (step === 2) {
      const ok = await form.trigger(["mainGoal", "cookingFrequency", "planningStyle", "householdSize", "maxCookingTime"]);
      if (!ok) return;
    }
    setStep((current) => current + 1);
  };

  const goBack = () => setStep((current) => Math.max(0, current - 1));

  const preferencesFrom = (data: Form): UserPreferences => ({
    tools: data.tools,
    intolerances: data.intolerances,
    dietPresets: data.dietPresets,
    cookingLevel: data.cookingLevel,
    weeklyBudgetEuros: data.weeklyBudgetEuros,
    studentMode: data.studentMode,
  });

  const surveyFrom = (data: Form): RegistrationSurvey =>
    RegistrationSurveyNormalizer.normalize({
      mainGoal: data.mainGoal,
      cookingFrequency: data.cookingFrequency,
      planningStyle: data.planningStyle,
      householdSize: data.householdSize,
      maxCookingTime: data.maxCookingTime,
    });

  const registerMutation = useMutation({
    mutationFn: async (data: Form) => {
      const preferences = preferencesFrom(data);
      const survey = surveyFrom(data);
      const result = await authRepository.register(data.email, data.password, data.displayName, preferences, survey);

      if (result.needsEmailConfirmation || !result.user) {
        sessionStorage.setItem("notcooked-pending-email", data.email);
        navigate("/confirm-email", { replace: true, state: { email: data.email } });
        return "pending_confirmation" as const;
      }

      const user = result.user;
      useAuthStore.getState().setUser(user);
      const [profileResult, surveyResult] = await Promise.allSettled([
        profileService.saveInitialPreferences(user.uid, user.email, data.displayName, preferences),
        registrationSurveyService.save({
          userId: user.uid,
          email: user.email,
          displayName: data.displayName,
          preferences,
          survey,
        }),
      ]);

      if (surveyResult.status === "rejected") {
        console.error("No se pudo guardar la encuesta de registro", surveyResult.reason);
      }

      const profile = profileResult.status === "fulfilled" ? profileResult.value : null;
      if (profileResult.status === "rejected") {
        console.error("No se pudo guardar el perfil inicial tras el registro", profileResult.reason);
      }

      useAuthStore.getState().setProfile(profile);
      if (!profile) await useAuthStore.getState().refreshProfile();
      return "ready" as const;
    },
    onSuccess: (status) => {
      submitLockedRef.current = false;
      if (status === "pending_confirmation") return;
      toast.success("Cuenta creada. Tu cocina ya está personalizada.");
      navigate(from, { replace: true });
    },
    onError: (e) => {
      submitLockedRef.current = false;
      toast.error(friendlyAuthError((e as { code?: string; message?: string })?.code ?? (e as Error)?.message));
    },
  });

  const loading = registerMutation.isPending;
  const onSubmit = (data: Form) => {
    if (submitLockedRef.current) return;
    submitLockedRef.current = true;
    registerMutation.mutate(data);
  };

  return (
    <main className="workbench grid min-h-screen px-4 py-8 lg:grid-cols-[minmax(0,1fr)_540px] lg:p-8">
      <Seo title="Crear cuenta - NotCooked" description="Crea tu cuenta en NotCooked y personaliza recetas, modo cocina y listas de compra." path="/register" />

      <section className="hidden min-h-[calc(100vh-4rem)] flex-col justify-between border-y border-border/80 bg-card/82 p-8 shadow-soft backdrop-blur lg:flex lg:border">
        <Link to="/" className="flex items-center gap-3 font-extrabold">
          <AppLogo className="h-11 w-11" />
          {APP_NAME}
        </Link>

        <div className="max-w-xl">
          <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-foreground text-background">
            <Sparkles className="h-7 w-7" />
          </div>
          <h1 className="mb-4 text-5xl leading-tight">Tu app cambia según cómo cocinas</h1>
          <p className="max-w-lg text-lg leading-8 text-muted-foreground">
            Un estudiante recibe recetas baratas y muy guiadas. Una persona con experiencia ve un modo cocina más técnico, directo y centrado en ejecución.
          </p>
        </div>

        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
          <div className="border-y border-primary/20 bg-primary/5 py-4 sm:border sm:p-4">
            <GraduationCap className="mb-3 h-5 w-5 text-primary" />
            <p className="font-bold">Perfil inicial</p>
            <p className="mt-1 text-sm text-muted-foreground">Nivel, presupuesto, restricciones y utensilios desde el registro.</p>
          </div>
          <div className="border-y border-accent/20 bg-accent/10 py-4 sm:border sm:p-4">
            <ChefHat className="mb-3 h-5 w-5 text-accent" />
            <p className="font-bold">Modo cocina adaptado</p>
            <p className="mt-1 text-sm text-muted-foreground">Más guía para empezar, más precisión si ya sabes cocinar.</p>
          </div>
        </div>
      </section>

      <section className="flex min-h-[calc(100vh-4rem)] items-center justify-center lg:min-h-0">
        <div className="w-full max-w-md">
          <div className="mb-7 flex flex-col items-center gap-3 text-center lg:hidden">
            <AppLogo className="h-14 w-14" />
            <h1 className="text-3xl">Crear cuenta</h1>
            <p className="text-muted-foreground">Personaliza tu cocina en 3 pasos</p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="surface-panel space-y-5 rounded-2xl p-6 sm:p-8">
            <div className="hidden text-center lg:block">
              <AppLogo className="mx-auto mb-4 h-14 w-14" />
              <h2 className="text-3xl">Crear cuenta</h2>
              <p className="mt-2 text-muted-foreground">Personaliza tu experiencia</p>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {STEPS.map((label, index) => (
                <div
                  key={label}
                  className={cn("h-2 rounded-full", index <= step ? "bg-primary" : "bg-border")}
                  aria-current={index === step ? "step" : undefined}
                  aria-label={`${label}: paso ${index + 1} de ${STEPS.length}`}
                />
              ))}
            </div>
            <p className="text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Paso {step + 1} de {STEPS.length}: {STEPS[step]}
            </p>

            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <p className="font-bold">¿Qué perfil se parece más a ti?</p>
                  <p className="mt-1 text-sm text-muted-foreground">Esto decide cómo se comportan las recetas y el modo cocina.</p>
                </div>
                <div className="space-y-3">
                  {PROFILE_PRESETS.map((preset) => (
                    <button
                      type="button"
                      key={preset.id}
                      onClick={() => applyPreset(preset)}
                      className={cn(
                        "w-full rounded-xl border p-4 text-left transition-colors",
                        selectedLevel === preset.id ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50"
                      )}
                    >
                      <span className="flex items-start gap-3">
                        <span className={cn("mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border", selectedLevel === preset.id ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40")}>
                          {selectedLevel === preset.id ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                        </span>
                        <span>
                          <span className="block font-bold">{preset.title}</span>
                          <span className="mt-1 block text-sm text-muted-foreground">{preset.description}</span>
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                {selectedOption && (
                  <div className="rounded-xl border border-border bg-secondary/60 p-3 text-sm text-muted-foreground">
                    Perfil activo: <span className="font-semibold text-foreground">{selectedOption.label}</span>. {selectedOption.description}
                  </div>
                )}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="weeklyBudget" className="flex items-center gap-2">
                    <WalletCards className="h-4 w-4 text-primary" />
                    Presupuesto semanal aproximado
                  </Label>
                  <Input
                    id="weeklyBudget"
                    type="number"
                    min={5}
                    max={250}
                    {...form.register("weeklyBudgetEuros", { valueAsNumber: true })}
                  />
                  {form.formState.errors.weeklyBudgetEuros && (
                    <p className="text-sm text-destructive">Introduce un presupuesto entre 5 y 250 euros.</p>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold">Preferencias alimenticias</p>
                  <div className="flex flex-wrap gap-2">
                    {DIETARY_PRESETS.slice(0, 10).map((diet) => (
                      <Chip
                        key={diet}
                        active={selectedDiet.includes(diet)}
                        onClick={() => form.setValue("dietPresets", toggle(selectedDiet, diet), { shouldDirty: true })}
                      >
                        {diet}
                      </Chip>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold">Intolerancias o alergias</p>
                  <div className="flex flex-wrap gap-2">
                    {INTOLERANCE_OPTIONS.slice(0, 8).map((item) => (
                      <Chip
                        key={item}
                        active={selectedIntolerances.includes(item)}
                        onClick={() => form.setValue("intolerances", toggle(selectedIntolerances, item), { shouldDirty: true })}
                      >
                        {item}
                      </Chip>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <Utensils className="h-4 w-4 text-primary" />
                    Utensilios disponibles
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {COMMON_TOOLS.map((tool) => (
                      <Chip
                        key={tool}
                        active={selectedTools.includes(tool)}
                        onClick={() => form.setValue("tools", toggle(selectedTools, tool), { shouldDirty: true })}
                      >
                        {tool}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <p className="font-bold">Encuesta inicial</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Estas respuestas se guardan como una tabla exportable a Excel para entender mejor cada perfil.
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold">Objetivo principal</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {MAIN_GOAL_OPTIONS.map((option) => (
                      <SurveyChoice
                        key={option.id}
                        active={selectedMainGoal === option.id}
                        title={option.label}
                        description={option.description}
                        onClick={() => form.setValue("mainGoal", option.id, { shouldDirty: true })}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-sm font-semibold">Frecuencia de cocina</p>
                    <div className="space-y-2">
                      {COOKING_FREQUENCY_OPTIONS.map((option) => (
                        <SurveyChoice
                          key={option.id}
                          active={selectedCookingFrequency === option.id}
                          title={option.label}
                          onClick={() => form.setValue("cookingFrequency", option.id, { shouldDirty: true })}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-sm font-semibold">Cómo sueles organizarte</p>
                    <div className="space-y-2">
                      {PLANNING_STYLE_OPTIONS.map((option) => (
                        <SurveyChoice
                          key={option.id}
                          active={selectedPlanningStyle === option.id}
                          title={option.label}
                          onClick={() => form.setValue("planningStyle", option.id, { shouldDirty: true })}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="householdSize" className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      Personas para las que cocinas
                    </Label>
                    <Input
                      id="householdSize"
                      type="number"
                      min={1}
                      max={8}
                      {...form.register("householdSize", { valueAsNumber: true })}
                    />
                    {form.formState.errors.householdSize && (
                      <p className="text-sm text-destructive">Introduce un número de personas entre 1 y 8.</p>
                    )}
                  </div>

                  <div>
                    <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                      <Clock3 className="h-4 w-4 text-primary" />
                      Tiempo máximo habitual
                    </p>
                    <div className="grid gap-2">
                      {COOKING_TIME_OPTIONS.map((option) => (
                        <SurveyChoice
                          key={option.id}
                          active={selectedMaxCookingTime === option.id}
                          title={option.label}
                          onClick={() => form.setValue("maxCookingTime", option.id, { shouldDirty: true })}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="displayName">Nombre</Label>
                  <Input id="displayName" {...form.register("displayName")} />
                  {form.formState.errors.displayName && <p className="text-sm text-destructive">{form.formState.errors.displayName.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
                  {form.formState.errors.email && <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Contraseña</Label>
                  <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
                  {form.formState.errors.password && <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>}
                </div>
              </div>
            )}

            <div className="flex gap-3">
              {step > 0 && (
                <Button type="button" variant="outline" onClick={goBack} disabled={loading} className="h-11 flex-1">
                  Atrás
                </Button>
              )}
              {step < LAST_STEP_INDEX ? (
                <Button type="button" onClick={goNext} className="h-11 flex-1 bg-primary font-bold text-primary-foreground shadow-elegant hover:bg-primary/90">
                  Continuar
                </Button>
              ) : (
                <Button type="submit" disabled={loading} className="h-11 flex-1 bg-primary font-bold text-primary-foreground shadow-elegant hover:bg-primary/90">
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Crear cuenta
                </Button>
              )}
            </div>

            <p className="text-center text-sm text-muted-foreground">
              ¿Ya tienes cuenta? <Link to="/login" state={{ from: { pathname: from } }} className="font-semibold text-primary hover:underline">Entrar</Link>
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
