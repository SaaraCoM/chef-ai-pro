import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { requestImageCommand } from "@/services/stepVisualService";
import { useAuthStore } from "@/features/auth/authStore";

export function IngredientPictogram({ name }: { name: string }) {
  const uid = useAuthStore((state) => state.user?.uid);
  const [failedUrl, setFailedUrl] = useState("");
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["ingredient-pictogram-arasaac-first", uid, name],
    enabled: !!uid,
    queryFn: ({ signal }) => requestImageCommand(name, "pictogram", signal),
    staleTime: 3_600_000, retry: false, refetchOnWindowFocus: false,
  });
  const item = data?.[0];
  if (!uid) return null;
  if (isPending) return <span role="status" className="text-xs text-muted-foreground">Cargando pictograma…</span>;
  if (isError) return <button type="button" onClick={() => void refetch()} className="min-h-11 text-xs underline focus-visible:outline" aria-label={`Reintentar pictograma de ${name}`}>Reintentar pictograma</button>;
  if (!item?.url || failedUrl === item.url) return <span className="text-xs text-muted-foreground">Pictograma no disponible</span>;
  return <figure className="mt-2">
    <img src={item.url} alt={`Pictograma de ${name}`} width={72} height={72} loading="lazy" decoding="async" onError={() => setFailedUrl(item.url)} className="h-[72px] w-[72px] object-contain" />
    <figcaption className="text-xs text-muted-foreground">{item.attribution ? <>
      <a className="underline" href={item.attribution.sourceUrl} target="_blank" rel="noreferrer">{item.attribution.author}</a>
      {item.attribution.licenseUrl && <> · <a className="underline" href={item.attribution.licenseUrl} target="_blank" rel="noreferrer">Licencia</a></>}
    </> : "Pictograma generado con IA"}</figcaption>
  </figure>;
}
