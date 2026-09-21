import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { requestImageCommand } from "@/services/stepVisualService";
import { useAuthStore } from "@/features/auth/authStore";

function AssistantImage({ query, type }: { query: string; type: "pictogram" | "photo" }) {
  const uid = useAuthStore((state) => state.user?.uid);
  const [failed, setFailed] = useState(false);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["assistant-image", uid, query, type], enabled: !!uid,
    queryFn: ({ signal }) => requestImageCommand(query, type, signal),
    retry: false, staleTime: 3_600_000, refetchOnWindowFocus: false,
  });
  if (!uid) return <p>Inicia sesión para ver el apoyo visual.</p>;
  if (isPending) return <p role="status">Cargando apoyo visual…</p>;
  if (isError) return <div role="status"><p>No se pudo cargar la imagen.</p><button type="button" className="min-h-11 underline" onClick={() => void refetch()}>Reintentar</button></div>;
  const item = data?.[0];
  if (!item?.url || failed) return <p>Imagen no disponible: {query}</p>;
  return <figure className="my-3">
    <img src={item.url} alt={query} onError={() => setFailed(true)} loading="lazy" decoding="async" width={500} height={320}
      className={type === "pictogram" ? "h-24 w-24 object-contain" : "max-h-64 max-w-full rounded-xl object-contain"} />
    <figcaption className="text-xs">{query}{item.attribution && <> · {item.attribution.author} · <a className="underline" href={item.attribution.sourceUrl} target="_blank" rel="noreferrer">Fuente</a>{item.attribution.licenseUrl && <> · <a className="underline" href={item.attribution.licenseUrl} target="_blank" rel="noreferrer">Licencia</a></>}</>}</figcaption>
  </figure>;
}

// Render a small Markdown subset. Never execute HTML or model URLs.
export function AssistantAnswer({ answer }: { answer: string }) {
  const nodes: ReactNode[] = [];
  const lines = answer.slice(0, 8000).split("\n");
  let images = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith("[API_IMAGE:")) {
      try {
        const match = line.match(/^\[API_IMAGE:\s*(\{.*\})\]$/);
        const command = JSON.parse(match?.[1] ?? "null");
        if (!command || !["pictogram", "photo"].includes(command.type) || typeof command.query !== "string"
          || !/^[\p{L}\p{N}\s-]{1,80}$/u.test(command.query) || ++images > 4) throw new Error("Invalid command");
        nodes.push(<AssistantImage key={i + line} query={command.query} type={command.type} />);
      } catch { nodes.push(<p key={i}>No se pudo interpretar la referencia visual.</p>); }
    } else if (/^#{1,3} /.test(line)) {
      nodes.push(<h3 key={i} className="mt-3 font-semibold">{line.replace(/^#{1,3} /, "")}</h3>);
    } else if (/^(- |\d+\. )/.test(line)) {
      const ordered = /^\d+\./.test(line);
      const pattern = ordered ? /^\d+\. / : /^- /;
      const items: ReactNode[] = [];
      const start = i;
      while (i < lines.length && pattern.test(lines[i].trim())) {
        items.push(<li key={i}>{lines[i].trim().replace(pattern, "")}</li>); i++;
      }
      i--;
      nodes.push(ordered ? <ol key={start} start={Number(line.match(/^\d+/)?.[0])} className="list-decimal pl-5">{items}</ol> : <ul key={start} className="list-disc pl-5">{items}</ul>);
    } else {
      nodes.push(<p key={i}>{line.replace(/!\[[^\]]*\]\([^)]*\)/g, "Imagen no disponible").replace(/<[^>]*>/g, "")}</p>);
    }
  }
  return <div lang="es" className="space-y-2 break-words">{nodes}</div>;
}
