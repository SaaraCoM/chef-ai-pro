import { useEffect, useState } from "react";
import { Bot, Loader2, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuthStore } from "@/features/auth/authStore";
import { knowledgeService, type AgentInstructions } from "@/services/knowledgeService";
import { Seo } from "@/components/Seo";

const DEFAULT_PROMPT = `Eres NotCooked Chef, el chef inteligente interno de NotCooked.
Tu objetivo es ayudar al usuario a cocinar mejor, ahorrar tiempo, reducir desperdicio y planificar comidas.
Debes priorizar siempre la informacion de los documentos internos de NotCooked.
Si los documentos internos contienen reglas, recomendaciones, recetas base, menus, restricciones o criterios nutricionales, debes seguirlos.
No contradigas los documentos internos salvo que haya un riesgo alimentario evidente.
Si no tienes informacion suficiente en los documentos, puedes usar conocimiento general culinario.
Debes dar respuestas practicas, claras y accionables.
No inventes informacion documental.
No recomiendes ingredientes prohibidos por el usuario.
No des consejos medicos ni sustituyas consejo profesional nutricional o sanitario.`;

function defaultInstructions(): AgentInstructions {
  return {
    name: "NotCooked Chef",
    systemPrompt: DEFAULT_PROMPT,
    tone: "Claro, practico y cercano",
    maxChunks: 5,
    temperature: 0.5,
    active: true,
  };
}

export default function AgentAdminPage() {
  const isAdmin = useAuthStore((state) => state.profile?.isCreator ?? false);
  const [instructions, setInstructions] = useState<AgentInstructions>(defaultInstructions());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    void (async () => {
      setLoading(true);
      try {
        const current = await knowledgeService.getInstructions();
        if (current) setInstructions(current);
      } catch {
        toast.error("No se pudo cargar el agente");
      } finally {
        setLoading(false);
      }
    })();
  }, [isAdmin]);

  const save = async () => {
    setSaving(true);
    try {
      await knowledgeService.saveInstructions(instructions);
      toast.success("Instrucciones del agente guardadas");
    } catch {
      toast.error("No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  if (!isAdmin) {
    return (
      <SectionCard title="Acceso restringido">
        <p className="text-sm text-muted-foreground">Solo administradores pueden editar el agente interno.</p>
      </SectionCard>
    );
  }

  return (
    <div className="space-y-6">
      <Seo title="Agente interno - NotCooked" description="Configuracion de NotCooked Chef." path="/admin/agent" noIndex />
      <PageHeader title="Agente interno" subtitle="Configura instrucciones, tono y uso de documentos de NotCooked Chef." />

      <SectionCard title="NotCooked Chef" icon={<Bot className="h-5 w-5" />}>
        {loading ? (
          <div className="flex justify-center py-10 text-muted-foreground"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Cargando...</div>
        ) : (
          <div className="space-y-4">
            <Input value={instructions.name} onChange={(event) => setInstructions({ ...instructions, name: event.target.value })} placeholder="Nombre del agente" />
            <Input value={instructions.tone} onChange={(event) => setInstructions({ ...instructions, tone: event.target.value })} placeholder="Tono de respuesta" />
            <Textarea
              value={instructions.systemPrompt}
              onChange={(event) => setInstructions({ ...instructions, systemPrompt: event.target.value })}
              className="min-h-72"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input type="number" min={1} max={12} value={instructions.maxChunks} onChange={(event) => setInstructions({ ...instructions, maxChunks: Number(event.target.value) || 5 })} />
              <Input type="number" min={0} max={1} step={0.1} value={instructions.temperature} onChange={(event) => setInstructions({ ...instructions, temperature: Number(event.target.value) })} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={save} disabled={saving} className="gradient-primary text-primary-foreground">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Guardar
              </Button>
              <Button variant="outline" onClick={() => setInstructions(defaultInstructions())}>
                <RotateCcw className="mr-2 h-4 w-4" /> Restaurar instrucciones por defecto
              </Button>
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
