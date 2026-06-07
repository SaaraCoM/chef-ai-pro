import { useEffect, useState } from "react";
import { FileText, Loader2, RefreshCw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useAuthStore } from "@/features/auth/authStore";
import { knowledgeService, type KnowledgeDocument } from "@/services/knowledgeService";
import { Seo } from "@/components/Seo";

const CATEGORIES = [
  "Recetas base",
  "Nutricion",
  "Batch cooking",
  "Cocina economica",
  "Cocina saludable",
  "Cocina para familias",
  "Menus semanales",
  "Tecnicas de cocina",
  "Restricciones alimentarias",
  "Sustituciones de ingredientes",
  "Conservacion de alimentos",
  "Normas de lista de la compra",
  "Otros",
];

export default function KnowledgeBasePage() {
  const isAdmin = useAuthStore((state) => state.profile?.isCreator ?? false);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Recetas base");
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileType, setFileType] = useState("text/plain");

  const load = async () => {
    setLoading(true);
    try {
      setDocuments(await knowledgeService.listDocuments());
    } catch {
      toast.error("No se pudo cargar la base de conocimiento");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin]);

  const readFile = async (file: File) => {
    setFileName(file.name);
    setFileType(file.type || file.name.split(".").pop() || "file");
    if (file.type.includes("text") || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
      setRawText(await file.text());
      return;
    }
    toast.info("Documento subido, pero este navegador no puede extraer texto de PDF/DOCX. Pega el texto manualmente para procesarlo.");
  };

  const save = async () => {
    if (!title.trim() || !rawText.trim()) {
      toast.error("Indica titulo y texto del documento");
      return;
    }
    setSaving(true);
    try {
      await knowledgeService.createDocument({
        title: title.trim(),
        description: description.trim(),
        category,
        fileName: fileName || undefined,
        fileType,
        rawText,
      });
      setTitle("");
      setDescription("");
      setRawText("");
      setFileName("");
      toast.success("Documento procesado correctamente");
      await load();
    } catch {
      toast.error("Documento subido, pero no se pudo procesar");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (document: KnowledgeDocument) => {
    try {
      await knowledgeService.updateDocument(document.id, { active: !document.active });
      await load();
    } catch {
      toast.error("No se pudo actualizar el documento");
    }
  };

  const remove = async (document: KnowledgeDocument) => {
    try {
      await knowledgeService.deleteDocument(document.id);
      await load();
      toast.success("Documento eliminado");
    } catch {
      toast.error("No se pudo eliminar");
    }
  };

  if (!isAdmin) {
    return (
      <SectionCard title="Acceso restringido">
        <p className="text-sm text-muted-foreground">Solo administradores pueden gestionar la base de conocimiento.</p>
      </SectionCard>
    );
  }

  return (
    <div className="space-y-6">
      <Seo title="Base de conocimiento - NotCooked" description="Gestion de documentos internos para NotCooked Chef." path="/admin/knowledge" noIndex />
      <PageHeader title="Base de conocimiento" subtitle="Documentos internos usados como fuente principal del agente." />

      <SectionCard title="Nuevo documento" icon={<FileText className="h-5 w-5" />}>
        <div className="grid gap-4">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Titulo" />
          <Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Descripcion" />
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{CATEGORIES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
          </Select>
          <Input type="file" accept=".txt,.md,.pdf,.docx,text/plain" onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void readFile(file);
          }} />
          <Textarea value={rawText} onChange={(event) => setRawText(event.target.value)} placeholder="Pega aqui el texto del documento" className="min-h-52" />
          <Button onClick={save} disabled={saving} className="gradient-primary text-primary-foreground">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Procesar documento
          </Button>
        </div>
      </SectionCard>

      <SectionCard
        title="Documentos"
        actions={<Button variant="outline" size="sm" onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" /> Actualizar</Button>}
      >
        {loading ? (
          <div className="flex justify-center py-10 text-muted-foreground"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Cargando...</div>
        ) : documents.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay documentos todavia.</p>
        ) : (
          <div className="space-y-3">
            {documents.map((document) => (
              <div key={document.id} className="flex flex-col gap-3 rounded-lg border bg-card/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="font-medium">{document.title}</div>
                  <div className="text-xs text-muted-foreground">{document.category} · {document.chunkCount} fragmentos · {new Date(document.createdAt).toLocaleDateString()}</div>
                  {document.description && <p className="mt-1 text-sm text-muted-foreground">{document.description}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <Switch checked={document.active} onCheckedChange={() => void toggle(document)} />
                  <Button variant="ghost" size="icon" onClick={() => void remove(document)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
