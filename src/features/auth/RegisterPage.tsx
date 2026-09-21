import { publicCopy } from "@/i18n/publicCopy";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { INTOLERANCE_OPTIONS } from "@/features/profile/preferenceOptions";
import { defaultRegistrationSurvey, RegistrationSurveyNormalizer, type RegistrationSurvey } from "@/models/registrationSurvey";
import { registrationSurveyService } from "@/services/registrationSurveyService";
import { useAuthStore } from "@/features/auth/authStore";
import { analyticsService } from "@/services/analyticsService";
import { normalizeAppLanguage, SUPPORTED_LANGUAGES } from "@/models/language";
import { useTranslation } from "@/i18n/LanguageProvider";
import { localizeDomainLabel } from "@/i18n/domainLabels";
import { VisualPreferences } from "@/components/VisualPreferences";

const schema = z.object({
  displayName: z.string().min(2, "Use at least 2 characters"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Use at least 6 characters"),
  cookingLevel: z.enum(["nivel_cero", "principiante", "intermedio"]),
  studentMode: z.boolean(),
  functionalDiversity: z.boolean(),
  visualSupport: z.enum(["auto", "pictograms", "photos", "text"]),
  weeklyBudgetEuros: z.number().min(5).max(250),
  dietPresets: z.array(z.string()),
  intolerances: z.array(z.string()),
  tools: z.array(z.string()),
  preferredLanguage: z.enum(["en", "es", "de", "it", "fr", "pt"]),
  mainGoal: z.enum(["ahorrar", "comer_mejor", "aprender", "ganar_tiempo"]),
  cookingFrequency: z.enum(["casi_nunca", "varias_veces_semana", "cada_dia"]),
  planningStyle: z.enum(["improviso", "planifico_basico", "batch_cooking"]),
  householdSize: z.number().min(1).max(8),
  maxCookingTime: z.enum(["menos_15", "15_30", "30_45", "mas_45"]),
});

type Form = z.infer<typeof schema>;

const STEPS = ["Your kitchen", "Preferences", "Quick survey", "Account"] as const;
const LAST_STEP_INDEX = STEPS.length - 1;

const MAIN_GOAL_OPTIONS: Array<{ id: RegistrationSurvey["mainGoal"]; label: string; description: string }> = [
  { id: "ahorrar", label: "Save money", description: "Prioritize affordable recipes and efficient shopping." },
  { id: "comer_mejor", label: "Eat better", description: "Build a balanced week without making cooking harder." },
  { id: "aprender", label: "Learn to cook", description: "Get clearer explanations and basic techniques." },
  { id: "ganar_tiempo", label: "Save time", description: "Use quick recipes, AI planning and fewer decisions." },
];

const COOKING_FREQUENCY_OPTIONS: Array<{ id: RegistrationSurvey["cookingFrequency"]; label: string }> = [
  { id: "casi_nunca", label: "Almost never" },
  { id: "varias_veces_semana", label: "Several times a week" },
  { id: "cada_dia", label: "Every day" },
];

const PLANNING_STYLE_OPTIONS: Array<{ id: RegistrationSurvey["planningStyle"]; label: string }> = [
  { id: "improviso", label: "I improvise" },
  { id: "planifico_basico", label: "I do basic planning" },
];

const COOKING_TIME_OPTIONS: Array<{ id: RegistrationSurvey["maxCookingTime"]; label: string }> = [
  { id: "menos_15", label: "Under 15 min" },
  { id: "15_30", label: "15-30 min" },
  { id: "30_45", label: "30-45 min" },
  { id: "mas_45", label: "Over 45 min" },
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
    title: "Student or complete beginner",
    description: "Affordable recipes, highly guided steps and few tools.",
    studentMode: true,
    weeklyBudgetEuros: 25,
    tools: ["Microondas", "Sartén", "Olla", "Cuchillo", "Tabla de cortar", "Bol"],
  },
  {
    id: "principiante",
    title: "I am learning",
    description: "Clear guidance, room for error and basic techniques.",
    studentMode: false,
    weeklyBudgetEuros: 35,
    tools: ["Sartén", "Olla", "Horno", "Cuchillo", "Tabla de cortar", "Bol"],
  },
  {
    id: "intermedio",
    title: "I can cook",
    description: "Less basic explanation and more focus on technique and execution.",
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
  const [showAccountErrors, setShowAccountErrors] = useState(false);
  const submitLockedRef = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const fromLocation = (location.state as { from?: { pathname: string; search?: string } } | null)?.from;
  const from = fromLocation ? `${fromLocation.pathname}${fromLocation.search ?? ""}` : "/app";
  const { language, setLanguage, t, text } = useTranslation();
  const localize = (value: string) => publicCopy(value, language);

  const form = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      ...preferencesForCookingLevel("nivel_cero"),
      ...defaultRegistrationSurvey(),
      preferredLanguage: language,
      functionalDiversity: false,
      visualSupport: "auto",
    },
  });

  const selectedLevel = form.watch("cookingLevel");
  const functionalDiversity = form.watch("functionalDiversity");
  const visualSupport = form.watch("visualSupport");
  useEffect(() => {
    if (!form.getFieldState("preferredLanguage").isDirty) form.setValue("preferredLanguage", language);
  }, [form, language]);
  const selectedDiet = form.watch("dietPresets");
  const selectedIntolerances = form.watch("intolerances");
  const selectedTools = form.watch("tools");
  const selectedMainGoal = form.watch("mainGoal");
  const selectedCookingFrequency = form.watch("cookingFrequency");
  const selectedPlanningStyle = form.watch("planningStyle");
  const selectedMaxCookingTime = form.watch("maxCookingTime");
  const selectedOption = useMemo(
    () => PROFILE_PRESETS.find((option) => option.id === selectedLevel),
    [selectedLevel]
  );

  useEffect(() => {
    analyticsService.capture("signup_started", { user_state: "anonymous" });
  }, []);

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
    preferredLanguage: data.preferredLanguage,
    functionalDiversity: data.functionalDiversity,
    visualSupport: data.visualSupport,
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
      analyticsService.capture("signup_completed", {
        language: data.preferredLanguage,
        user_state: "registered",
      });

      if (!result.user) {
        throw new Error("No se pudo iniciar sesión automáticamente tras el registro.");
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
    onSuccess: () => {
      submitLockedRef.current = false;
      toast.success(text("Account created. Your kitchen is now personalized.", "Cuenta creada. Tu cocina ya está personalizada."));
      navigate(from, { replace: true });
    },
    onError: (e) => {
      submitLockedRef.current = false;
      if ((e as { code?: string }).code === "signup_session_missing") {
        toast.error(text("Your account could not start a session. Contact support before trying to register again.", "Tu cuenta no ha podido iniciar sesión. Contacta con soporte antes de volver a registrarte."));
        return;
      }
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
      <Seo title={localize("Create your NotCooked account")} description={localize("Choose your language and cooking preferences to personalize recipes and guided cooking.")} path="/register" noIndex />

      <section className="hidden min-h-[calc(100vh-4rem)] flex-col justify-between border-y border-border/80 bg-card/82 p-8 shadow-soft backdrop-blur lg:flex lg:border">
        <Link to="/" className="flex items-center gap-3 font-extrabold">
          <AppLogo className="h-11 w-11" />
          {APP_NAME}
        </Link>

        <div className="max-w-xl">
          <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-foreground text-background">
            <Sparkles className="h-7 w-7" />
          </div>
          <h1 className="mb-4 text-5xl leading-tight">An app that adapts to how you cook</h1>
          <p className="max-w-lg text-lg leading-8 text-muted-foreground">
            Beginners get affordable, highly guided recipes. Experienced cooks get a more direct, technique-focused cooking mode.
          </p>
        </div>

        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
          <div className="border-y border-primary/20 bg-primary/5 py-4 sm:border sm:p-4">
            <GraduationCap className="mb-3 h-5 w-5 text-primary" />
            <p className="font-bold">Your cooking profile</p>
            <p className="mt-1 text-sm text-muted-foreground">Set your level, budget, dietary needs and tools during signup.</p>
          </div>
          <div className="border-y border-accent/20 bg-accent/10 py-4 sm:border sm:p-4">
            <ChefHat className="mb-3 h-5 w-5 text-accent" />
            <p className="font-bold">{localize("Adaptive cooking mode")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{localize("More guidance to start, more precision when you already cook.")}</p>
          </div>
        </div>
      </section>

      <section className="flex min-h-[calc(100vh-4rem)] items-center justify-center lg:min-h-0">
        <div className="w-full max-w-md">
          <div className="mb-7 flex flex-col items-center gap-3 text-center lg:hidden">
            <AppLogo className="h-14 w-14" />
            <h2 className="text-3xl">{localize("Create account")}</h2>
            <p className="text-muted-foreground">{localize("Personalize your kitchen in four short steps")}</p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="surface-panel space-y-5 rounded-2xl p-6 sm:p-8">
            <div className="hidden text-center lg:block">
              <AppLogo className="mx-auto mb-4 h-14 w-14" />
              <h2 className="text-3xl">{localize("Create account")}</h2>
              <p className="mt-2 text-muted-foreground">{localize("Personalize your experience")}</p>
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
              {text("Step", "Paso")} {step + 1} {text("of", "de")} {STEPS.length}: {localize(STEPS[step])}
            </p>

            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <p className="font-bold">{localize("Which profile feels most like you?")}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{localize("This shapes your recipes and guided cooking experience.")}</p>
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
                          <span className="block font-bold">{localize(preset.title)}</span>
                          <span className="mt-1 block text-sm text-muted-foreground">{localize(preset.description)}</span>
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                {selectedOption && (
                  <div className="rounded-xl border border-border bg-secondary/60 p-3 text-sm text-muted-foreground">
                    {text("Active profile", "Perfil activo")}: <span className="font-semibold text-foreground">{localize(selectedOption.title)}</span>. {localize(selectedOption.description)}
                  </div>
                )}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <VisualPreferences value={{ functionalDiversity, visualSupport }} onChange={(next) => {
                  form.setValue("functionalDiversity", next.functionalDiversity === true, { shouldDirty: true });
                  form.setValue("visualSupport", next.visualSupport ?? "auto", { shouldDirty: true });
                }} />
                <div className="space-y-2">
                  <Label htmlFor="weeklyBudget" className="flex items-center gap-2">
                    <WalletCards className="h-4 w-4 text-primary" />{localize("Approximate weekly budget")}</Label>
                  <Input
                    id="weeklyBudget"
                    type="number"
                    min={5}
                    max={250}
                    {...form.register("weeklyBudgetEuros", { valueAsNumber: true })}
                  />
                  {form.formState.errors.weeklyBudgetEuros && (
                    <p className="text-sm text-destructive">{localize("Enter a budget between 5 and 250 euros.")}</p>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold">{localize("Dietary preferences")}</p>
                  <div className="flex flex-wrap gap-2">
                    {DIETARY_PRESETS.slice(0, 10).map((diet) => (
                      <Chip
                        key={diet}
                        active={selectedDiet.includes(diet)}
                        onClick={() => form.setValue("dietPresets", toggle(selectedDiet, diet), { shouldDirty: true })}
                      >
                        {localizeDomainLabel(diet, language)}
                      </Chip>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold">{localize("Intolerances or allergies")}</p>
                  <div className="flex flex-wrap gap-2">
                    {INTOLERANCE_OPTIONS.slice(0, 8).map((item) => (
                      <Chip
                        key={item}
                        active={selectedIntolerances.includes(item)}
                        onClick={() => form.setValue("intolerances", toggle(selectedIntolerances, item), { shouldDirty: true })}
                      >
                        {localizeDomainLabel(item, language)}
                      </Chip>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <Utensils className="h-4 w-4 text-primary" />{localize("Available kitchen tools")}</p>
                  <div className="flex flex-wrap gap-2">
                    {COMMON_TOOLS.map((tool) => (
                      <Chip
                        key={tool}
                        active={selectedTools.includes(tool)}
                        onClick={() => form.setValue("tools", toggle(selectedTools, tool), { shouldDirty: true })}
                      >
                        {localizeDomainLabel(tool, language)}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <p className="font-bold">{localize("Quick setup survey")}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{localize("These answers help NotCooked understand how you plan and cook.")}</p>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold">{localize("Main goal")}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {MAIN_GOAL_OPTIONS.map((option) => (
                      <SurveyChoice
                        key={option.id}
                        active={selectedMainGoal === option.id}
                        title={localize(option.label)}
                        description={localize(option.description)}
                        onClick={() => form.setValue("mainGoal", option.id, { shouldDirty: true })}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-sm font-semibold">{localize("Cooking frequency")}</p>
                    <div className="space-y-2">
                      {COOKING_FREQUENCY_OPTIONS.map((option) => (
                        <SurveyChoice
                          key={option.id}
                          active={selectedCookingFrequency === option.id}
                          title={localize(option.label)}
                          onClick={() => form.setValue("cookingFrequency", option.id, { shouldDirty: true })}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-sm font-semibold">{localize("How you usually plan")}</p>
                    <div className="space-y-2">
                      {PLANNING_STYLE_OPTIONS.map((option) => (
                        <SurveyChoice
                          key={option.id}
                          active={selectedPlanningStyle === option.id}
                          title={localize(option.label)}
                          onClick={() => form.setValue("planningStyle", option.id, { shouldDirty: true })}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="householdSize" className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />{localize("People you cook for")}</Label>
                    <Input
                      id="householdSize"
                      type="number"
                      min={1}
                      max={8}
                      {...form.register("householdSize", { valueAsNumber: true })}
                    />
                    {form.formState.errors.householdSize && (
                      <p className="text-sm text-destructive">{localize("Enter a number between 1 and 8.")}</p>
                    )}
                  </div>

                  <div>
                    <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                      <Clock3 className="h-4 w-4 text-primary" />{localize("Usual maximum cooking time")}</p>
                    <div className="grid gap-2">
                      {COOKING_TIME_OPTIONS.map((option) => (
                        <SurveyChoice
                          key={option.id}
                          active={selectedMaxCookingTime === option.id}
                          title={localize(option.label)}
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
                  <Label htmlFor="preferredLanguage">{t("register.languageQuestion")}</Label>
                  <select
                    id="preferredLanguage"
                    required
                    value={form.watch("preferredLanguage")}
                    onChange={(event) => {
                      const language = normalizeAppLanguage(event.target.value);
                      form.setValue("preferredLanguage", language, { shouldDirty: true });
                      setLanguage(language);
                      analyticsService.capture("language_selected", { language, source: "signup" });
                    }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    {SUPPORTED_LANGUAGES.map((language) => (
                      <option key={language.code} value={language.code}>{language.nativeName}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="displayName">{localize("Name")}</Label>
                  <Input id="displayName" {...form.register("displayName")} />
                  {form.formState.errors.displayName && showAccountErrors ? (
                    <p className="text-sm text-destructive">{localize(form.formState.errors.displayName.message)}</p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
                  {form.formState.errors.email && showAccountErrors ? (
                    <p className="text-sm text-destructive">{localize(form.formState.errors.email.message)}</p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">{localize("Password")}</Label>
                  <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
                  {form.formState.errors.password && showAccountErrors ? (
                    <p className="text-sm text-destructive">{localize(form.formState.errors.password.message)}</p>
                  ) : null}
                </div>
              </div>
            )}

            <div className="flex gap-3">
              {step > 0 && (
                <Button type="button" variant="outline" onClick={goBack} disabled={loading} className="h-11 flex-1">{localize("Back")}</Button>
              )}
              {step < LAST_STEP_INDEX ? (
                <Button type="button" onClick={goNext} className="h-11 flex-1 bg-primary font-bold text-primary-foreground shadow-elegant hover:bg-primary/90">{localize("Continue")}</Button>
              ) : (
                <Button
                  type="submit"
                  disabled={loading}
                  onClick={() => setShowAccountErrors(true)}
                  className="h-11 flex-1 bg-primary font-bold text-primary-foreground shadow-elegant hover:bg-primary/90"
                >
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {localize("Create account")}
                </Button>
              )}
            </div>

            <p className="text-center text-sm text-muted-foreground">{localize("Already have an account?")}<Link to="/login" state={{ from: { pathname: from } }} className="font-semibold text-primary hover:underline">{localize("Sign in")}</Link>
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
