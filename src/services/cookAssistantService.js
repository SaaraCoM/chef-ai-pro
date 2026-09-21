 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";









export class CookAssistantService {
  async askQuestion(query) {
    const { data, error } = await supabase.functions.invoke("notcooked-agent", {
      body: query,
    });
    
    if (error) {
      console.error("Supabase invoke error:", error);
      throw new Error(error.message || "Error al consultar al asistente.");
    }
    
    if (_optionalChain([data, 'optionalAccess', _ => _.error])) {
      console.error("Agent error data:", data);
      throw new Error(data.error);
    }
    
    return _optionalChain([data, 'optionalAccess', _2 => _2.answer]) || "Lo siento, no pude obtener una respuesta.";
  }
}

export const cookAssistantService = new CookAssistantService();
