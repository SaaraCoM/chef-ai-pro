import { supabase } from "@/integrations/supabase/client";

type LooseQuery = {
  select: (columns?: string) => LooseQuery;
  eq: (column: string, value: unknown) => LooseQuery;
  order: (column: string, options?: { ascending?: boolean }) => LooseQuery;
  limit: (count: number) => LooseQuery;
  insert: (payload: unknown) => LooseQuery;
  update: (payload: unknown) => LooseQuery;
  delete: () => LooseQuery;
  maybeSingle: () => Promise<{ data: unknown; error: Error | null }>;
};

const sb = supabase as unknown as { from: (table: string) => LooseQuery };

export interface KnowledgeDocument {
  id: string;
  title: string;
  description: string | null;
  category: string;
  fileName: string | null;
  fileType: string;
  rawText: string | null;
  active: boolean;
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgentInstructions {
  id?: string;
  name: string;
  systemPrompt: string;
  tone: string;
  maxChunks: number;
  temperature: number;
  active: boolean;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function rowToDocument(row: Record<string, unknown>): KnowledgeDocument {
  return {
    id: asString(row.id),
    title: asString(row.title),
    description: asString(row.description) || null,
    category: asString(row.category),
    fileName: asString(row.file_name) || null,
    fileType: asString(row.file_type),
    rawText: asString(row.raw_text) || null,
    active: row.active === true,
    chunkCount: Number(row.chunk_count ?? 0),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function rowToInstructions(row: Record<string, unknown>): AgentInstructions {
  return {
    id: asString(row.id),
    name: asString(row.name),
    systemPrompt: asString(row.system_prompt),
    tone: asString(row.tone),
    maxChunks: Number(row.max_chunks ?? 5),
    temperature: Number(row.temperature),
    active: row.active === true,
  };
}

export class KnowledgeService {
  async listDocuments(): Promise<KnowledgeDocument[]> {
    const { data, error } = await sb
      .from("knowledge_documents")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (Array.isArray(data) ? data : []).map((row) => rowToDocument(row as Record<string, unknown>));
  }

  async createDocument(input: {
    title: string;
    description?: string;
    category: string;
    fileName?: string;
    fileType: string;
    rawText: string;
  }): Promise<void> {
    const { error } = await supabase.functions.invoke("process-knowledge-document", { body: input });
    if (error) throw error;
  }

  async updateDocument(id: string, patch: Partial<Pick<KnowledgeDocument, "active" | "title" | "description" | "category">>): Promise<void> {
    const { error } = await sb
      .from("knowledge_documents")
      .update({
        active: patch.active,
        title: patch.title,
        description: patch.description,
        category: patch.category,
      })
      .eq("id", id);
    if (error) throw error;
  }

  async deleteDocument(id: string): Promise<void> {
    const { error } = await sb.from("knowledge_documents").delete().eq("id", id);
    if (error) throw error;
  }

  async getInstructions(): Promise<AgentInstructions | null> {
    const { data, error } = await sb
      .from("agent_instructions")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToInstructions(data as Record<string, unknown>) : null;
  }

  async saveInstructions(input: AgentInstructions): Promise<void> {
    if (input.id) {
      const { error } = await sb
        .from("agent_instructions")
        .update({
          name: input.name,
          system_prompt: input.systemPrompt,
          tone: input.tone,
          max_chunks: input.maxChunks,
          temperature: input.temperature,
          active: input.active,
        })
        .eq("id", input.id);
      if (error) throw error;
      return;
    }
    const { error } = await sb.from("agent_instructions").insert({
      name: input.name,
      system_prompt: input.systemPrompt,
      tone: input.tone,
      max_chunks: input.maxChunks,
      temperature: input.temperature,
      active: input.active,
    });
    if (error) throw error;
  }
}

export const knowledgeService = new KnowledgeService();
