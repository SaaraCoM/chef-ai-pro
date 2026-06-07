import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const DEFAULT_PROMPT = `Eres NotCooked Chef, el chef inteligente interno de NotCooked.
Prioriza restricciones criticas del usuario, documentos internos de NotCooked, historial del usuario y finalmente conocimiento general.
No inventes informacion documental. Si los documentos no contienen suficiente informacion, completa con conocimiento general sin atribuirlo a documentos.
Da respuestas practicas, claras y accionables. No des consejos medicos.`;

function normalize(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function score(query: string, content: string): number {
  const words = normalize(query).split(/\W+/).filter((word) => word.length > 3);
  const haystack = normalize(content);
  let total = 0;
  for (const word of words) {
    if (haystack.includes(word)) total += 1;
  }
  return total;
}

type KnowledgeDocumentRef = {
  title?: string;
  category?: string;
};

type ChunkRow = {
  id: string;
  content: string;
  metadata?: Record<string, unknown>;
  knowledge_documents?: KnowledgeDocumentRef | KnowledgeDocumentRef[] | null;
};

type ScoredChunk = ChunkRow & {
  score: number;
};

function getDocument(chunk: ChunkRow): KnowledgeDocumentRef {
  if (Array.isArray(chunk.knowledge_documents)) return chunk.knowledge_documents[0] ?? {};
  return chunk.knowledge_documents ?? {};
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query) {
      return new Response(JSON.stringify({ error: "Consulta vacia" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const [{ data: instructions }, { data: profile }, { data: chunks }] = await Promise.all([
      admin.from("agent_instructions").select("*").eq("active", true).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      admin.from("profiles").select("preferences").eq("id", userData.user.id).maybeSingle(),
      admin
        .from("knowledge_chunks")
        .select("id, content, metadata, knowledge_documents(title, category)")
        .eq("active", true)
        .limit(80),
    ]);

    const maxChunks = Number(instructions?.max_chunks ?? 5);
    const chunkRows = ((chunks ?? []) as ChunkRow[]).filter((chunk) => typeof chunk.content === "string");
    const selected = chunkRows
      .map((chunk): ScoredChunk => ({ ...chunk, score: score(query, chunk.content) }))
      .filter((chunk) => chunk.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxChunks);

    const context = selected.map((chunk, index: number) => {
      const document = getDocument(chunk);
      return `[${index + 1}] ${document?.title ?? "Documento interno"} (${document?.category ?? "Otros"}): ${chunk.content}`;
    }).join("\n\n");

    const prompt = `SYSTEM:
${instructions?.system_prompt ?? DEFAULT_PROMPT}

CONTEXT:
${context || "No hay fragmentos documentales relevantes disponibles."}

USER PROFILE:
${JSON.stringify(profile?.preferences ?? {})}

USER REQUEST:
${query}

TASK:
Genera una respuesta util siguiendo la jerarquia de fuentes. Si usas conocimiento general, no lo atribuyas a documentos internos.`;

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Gemini no configurado" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ai = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: Number(instructions?.temperature ?? 0.5) },
      }),
    });
    if (!ai.ok) {
      console.error("notcooked-agent gemini error", ai.status, await ai.text());
      return new Response(JSON.stringify({ error: "Error del proveedor de IA" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await ai.json();
    const answer = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("") ?? "";
    const sources = selected.map((chunk) => {
      const document = getDocument(chunk);
      return { title: document?.title ?? "Documento interno", category: document?.category ?? "Otros" };
    });

    await admin.from("agent_logs").insert({
      user_id: userData.user.id,
      query,
      retrieved_chunks: selected.map((chunk) => chunk.id),
      response: answer,
      source_used: sources,
    });

    return new Response(JSON.stringify({ answer, sources }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("notcooked-agent error", error);
    return new Response(JSON.stringify({ error: "Fallo al recuperar contexto documental" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
