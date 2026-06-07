import { supabase } from "@/integrations/supabase/client";
import { AppError } from "@/core/errors";

export interface AgentResponse {
  answer: string;
  sources: Array<{ title: string; category: string }>;
}

export class NotCookedAgentService {
  async ask(query: string): Promise<AgentResponse> {
    const { data, error } = await supabase.functions.invoke("notcooked-agent", { body: { query } });
    if (error) throw new AppError(error.message || "No se pudo consultar el agente", "agent/request", error);
    if (!data?.answer) throw new AppError(data?.error || "Respuesta vacia del agente", "agent/empty");
    return {
      answer: data.answer,
      sources: Array.isArray(data.sources) ? data.sources : [],
    };
  }
}

export const notCookedAgentService = new NotCookedAgentService();
