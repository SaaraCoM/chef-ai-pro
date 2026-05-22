import { z } from "zod";

export const kitchenToolSchema = z.object({
  name: z.string().min(1),
  alternative: z.string().default(""),
});

export type KitchenTool = z.infer<typeof kitchenToolSchema>;