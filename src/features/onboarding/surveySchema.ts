import { z } from "zod";

export const surveySchema = z.object({
  role: z.enum(["student", "home_cook", "professional", "other"], {
    message: "Selecciona un rol valido.",
  }),
  goals: z.array(z.enum(["save_time", "eat_better", "learn", "save_money"])).min(1, {
    message: "Selecciona al menos un objetivo.",
  }),
  experienceLevel: z.enum(["beginner", "intermediate", "advanced"], {
    message: "Selecciona tu nivel de experiencia.",
  }),
  discoverySources: z.array(z.enum(["google", "social_media", "friend", "app_store", "other"])).min(1, {
    message: "Selecciona al menos una fuente.",
  }),
});

export type SurveyFormData = z.infer<typeof surveySchema>;

