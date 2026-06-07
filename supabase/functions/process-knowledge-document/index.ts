import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

function cleanText(text: string): string {
  return text.replace(/\r/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

function chunkText(text: string): string[] {
  const chunks: string[] = [];
  const clean = cleanText(text);
  const max = 1400;
  let index = 0;
  while (index < clean.length) {
    chunks.push(clean.slice(index, index + max).trim());
    index += max;
  }
  return chunks.filter((chunk) => chunk.length > 0);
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

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: profile } = await admin
      .from("profiles")
      .select("is_creator, role")
      .eq("id", userData.user.id)
      .maybeSingle();
    if (!(profile?.is_creator === true || profile?.role === "admin")) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const rawText = typeof body?.rawText === "string" ? body.rawText : "";
    if (!rawText.trim()) {
      return new Response(JSON.stringify({ error: "Documento subido, pero no se pudo extraer texto" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const chunks = chunkText(rawText);
    const { data: document, error: documentError } = await admin
      .from("knowledge_documents")
      .insert({
        title: String(body?.title || "Documento sin titulo"),
        description: body?.description ? String(body.description) : null,
        category: String(body?.category || "Otros"),
        file_name: body?.fileName ? String(body.fileName) : null,
        file_type: String(body?.fileType || "text/plain"),
        raw_text: cleanText(rawText),
        uploaded_by: userData.user.id,
        active: true,
        chunk_count: chunks.length,
      })
      .select("id")
      .single();
    if (documentError) throw documentError;

    const rows = chunks.map((chunk, index) => ({
      document_id: document.id,
      chunk_index: index,
      content: chunk,
      metadata: { title: body?.title ?? "", category: body?.category ?? "Otros" },
      active: true,
    }));
    if (rows.length > 0) {
      const { error: chunksError } = await admin.from("knowledge_chunks").insert(rows);
      if (chunksError) throw chunksError;
    }

    return new Response(JSON.stringify({ ok: true, chunks: chunks.length }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("process-knowledge-document error", error);
    return new Response(JSON.stringify({ error: "Documento procesado parcialmente" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
