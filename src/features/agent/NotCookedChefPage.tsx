import { useState } from "react";
import { Bot, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { notCookedAgentService, type AgentResponse } from "@/services/notCookedAgentService";
import { Seo } from "@/components/Seo";

export default function NotCookedChefPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AgentResponse | null>(null);

  const ask = async () => {
    if (!query.trim()) {
      toast.error("Escribe una pregunta para NotCooked Chef");
      return;
    }
    setLoading(true);
    try {
      setResponse(await notCookedAgentService.ask(query.trim()));
    } catch {
      toast.error("No se ha podido cargar esta parte de NotCooked. Revisa la configuracion o intentalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Seo title="NotCooked Chef" description="Agente interno de NotCooked con base documental." path="/chef" noIndex />
      <PageHeader title="NotCooked Chef" subtitle="Pregunta sobre recetas, planificacion, batch cooking o listas de compra." />

      <SectionCard title="Consulta" icon={<Bot className="h-5 w-5" />}>
        <div className="space-y-3">
          <Textarea
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ej. Organiza una semana economica usando pollo, arroz y verduras."
            className="min-h-32"
          />
          <Button onClick={ask} disabled={loading} className="gradient-primary text-primary-foreground">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Preguntar
          </Button>
        </div>
      </SectionCard>

      {response && (
        <SectionCard title="Respuesta">
          <div className="whitespace-pre-wrap text-sm leading-6">{response.answer}</div>
          {response.sources.length > 0 && (
            <div className="mt-4 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Basado en:</p>
              <ul className="mt-1 list-disc pl-5">
                {response.sources.map((source, index) => (
                  <li key={`${source.title}-${index}`}>{source.title} · {source.category}</li>
                ))}
              </ul>
            </div>
          )}
        </SectionCard>
      )}
    </div>
  );
}
