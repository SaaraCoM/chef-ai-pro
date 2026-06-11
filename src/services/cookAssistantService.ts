import { supabase } from "@/integrations/supabase/client";

export interface AgentQuery {
  recipeTitle: string;
  stepText: string;
  question: string;
  contextTools: string[];
  contextIngredients: string[];
}

export class CookAssistantService {
  async askQuestion(query: AgentQuery): Promise<string> {
    const { data, error } = await supabase.functions.invoke("notcooked-agent", {
      body: query,
    });
    
    if (error) {
      console.error("Supabase invoke error:", error);
      throw new Error(error.message || "Error al consultar al asistente.");
    }
    
    if (data?.error) {
      console.error("Agent error data:", data);
      throw new Error(data.error);
    }
    
    return data?.answer || "Lo siento, no pude obtener una respuesta.";
  }
}

export const cookAssistantService = new CookAssistantService();
