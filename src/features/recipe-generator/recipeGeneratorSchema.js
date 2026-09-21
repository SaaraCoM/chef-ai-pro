
import { recipeRequestSchema } from "@/models/recipeRequest";

/** Classic generator form: keeps all fields optional-friendly; main ingredient is OPTIONAL. */
export const recipeGeneratorSchema = recipeRequestSchema;

// Controlled form fields are already strings, numbers and arrays; preprocessing
// still accepts unknown values at the API boundary.
 

