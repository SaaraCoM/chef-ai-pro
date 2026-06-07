import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";
import type { Recipe } from "@/models/recipe";

export interface RecipeImportInput {
  url?: string;
  text?: string;
}

export class ImportRecipeService {
  async parse(input: RecipeImportInput): Promise<Recipe> {
    const { data, error } = await supabase.functions.invoke("import-recipe", { body: input });
    if (error) throw new AppError(error.message || "No se pudo importar la receta", "import/request", error);
    if (!data?.recipe) throw new AppError(data?.error || "No se pudo interpretar la receta", "import/empty");
    return data.recipe as Recipe;
  }
}

export const importRecipeService = new ImportRecipeService();
