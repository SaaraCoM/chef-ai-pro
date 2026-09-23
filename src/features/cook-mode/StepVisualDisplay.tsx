import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { cookModeVisualAdapter } from "@/services/cookModeVisualAdapter";
import { useAuthStore } from "@/features/auth/authStore";
import { cookingVisualCopy } from "@/i18n/cookingVisuals";
import { normalizeAppLanguage } from "@/models/language";
import { isArasaacPictogram, type VisualElement } from "@/models/visualElement";
import type { VisualMode } from "@/models/visualSupport";

interface Props {
  stepText: string; ingredients: string[]; language: string;
  mode: VisualMode; onModeChange: (mode: VisualMode) => void; initialVisuals?: VisualElement[];
  photoContent?: ReactNode;
  stepImageUrl?: string; onVisualsResolved?: (visuals: VisualElement[]) => void;
}
function VisualImage({ item, missing }: { item: VisualElement; missing: string }) {
  const [failed, setFailed] = useState(false);
  return item.url && !failed ? <img src={item.url} alt={item.type === "pictogram" ? "" : item.altText}
    onError={() => setFailed(true)} loading="lazy" decoding="async" width={500} height={320}
    className={item.type === "pictogram" ? "mx-auto h-24 w-24 object-contain" : "aspect-[16/10] w-full rounded-xl object-contain"} />
    : <span className="flex min-h-24 items-center justify-center px-2 text-sm text-stone-600">{missing}</span>;
}
export function StepVisualDisplay({ stepText, ingredients, mode, onModeChange, initialVisuals = [], stepImageUrl, photoContent, onVisualsResolved }: Props) {
  const language = "es";
  const userId = useAuthStore((state) => state.user?.uid);
  const copy = cookingVisualCopy(normalizeAppLanguage(language));
  const aiPhoto: VisualElement | null = stepImageUrl ? {
    id: `ai-step-${stepImageUrl}`,
    url: stepImageUrl,
    altText: stepText,
    type: "photo",
    orderIndex: 0,
  } : null;
  const persistedPictograms = initialVisuals.filter((item) => item.type === "pictogram");
  const hasPersistedModeVisuals = mode === "photos"
    ? Boolean(aiPhoto)
    : persistedPictograms.length > 0 && persistedPictograms.every(isArasaacPictogram);
  const { data = [], isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["step-visuals-arasaac-first", userId, stepText, ingredients, language, mode],
    enabled: !!userId && mode !== "text" && !(mode === "photos" && photoContent) && !hasPersistedModeVisuals,
    queryFn: ({ signal }) => cookModeVisualAdapter.getVisualsForStep(stepText, ingredients, language, mode === "pictograms", signal),
    staleTime: 60 * 60 * 1000, gcTime: 60 * 60 * 1000, retry: 0, refetchOnWindowFocus: false,
  });
  const visuals = hasPersistedModeVisuals
    ? mode === "photos" && aiPhoto
      ? [aiPhoto]
      : initialVisuals.filter((item) => item.type === "pictogram")
    : data;
  useEffect(() => {
    if (mode === "pictograms" && !hasPersistedModeVisuals && data.length > 0
      && JSON.stringify(data) !== JSON.stringify(persistedPictograms)) onVisualsResolved?.(data);
  }, [data, hasPersistedModeVisuals, mode, onVisualsResolved, persistedPictograms]);
  return <section className="my-5 min-w-0 rounded-2xl border border-stone-200 bg-[#fffcf7] p-4" aria-label={copy.title}>
    <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={copy.title}>
      {(["photos", "pictograms", "text"] as const).map((option) => <button key={option} type="button"
        aria-pressed={mode === option} onClick={() => onModeChange(option)}
        className={`min-h-12 rounded-xl border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${mode === option ? "border-[#a63a1c] bg-[#a63a1c] text-white" : "border-stone-300 bg-white text-stone-800"}`}>
        {option === "photos" ? "Foto IA" : copy[option]}
      </button>)}
    </div>
    {mode === "photos" && photoContent ? photoContent : mode !== "text" && <>
      {!userId ? <p role="status">{copy.error}</p> : isPending && !hasPersistedModeVisuals ? <p role="status" className="flex min-h-24 items-center justify-center gap-2 text-sm">
        <Loader2 aria-hidden className="h-5 w-5 animate-spin motion-reduce:animate-none" />{copy.loading}
      </p> : isError ? <div role="status" className="text-sm text-stone-700">
        <p>{copy.error}</p>
        <button type="button" onClick={() => void refetch()} disabled={isFetching} className="mt-2 min-h-12 rounded-lg border border-stone-400 px-4 font-semibold disabled:opacity-50">{copy.retry}</button>
      </div> : !visuals.length ? <p role="status" className="text-sm text-stone-700">{copy.empty}</p> : mode === "pictograms" ? <>
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={copy.symbols}>
          {visuals.map((item, index) => <li key={item.id} className="min-w-0 rounded-xl border border-stone-200 bg-white p-2 text-center">
            <span className="mb-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-stone-100 text-sm" aria-hidden>{index + 1}</span>
            <VisualImage key={item.url} item={item} missing={copy.missing} />
            <span className="mt-2 block break-words text-sm font-semibold text-stone-900">{item.altText}</span>
          </li>)}
        </ol>
        {visuals.some((item) => !item.attribution && item.url) && <p className="mt-3 text-xs text-stone-600">Pictogramas generados con IA.</p>}
        {visuals.filter((item) => item.attribution).map((item) => <p key={item.id} className="mt-2 text-xs leading-5 text-stone-600">
          {item.altText}: <a href={item.attribution!.sourceUrl} target="_blank" rel="noreferrer" className="underline">{item.attribution!.author}</a>
          {item.attribution!.licenseUrl && <> · <a href={item.attribution!.licenseUrl} target="_blank" rel="noreferrer" className="underline">Licencia</a></>}
        </p>)}

      </> : <figure>
        <VisualImage key={visuals[0].url} item={visuals[0]} missing={copy.missing} />
        <figcaption className="mt-2 text-xs leading-5 text-stone-600">Referencia generada con IA{visuals[0].attribution && <> · {copy.credit} <a href={visuals[0].attribution.sourceUrl} target="_blank" rel="noreferrer" className="underline">{visuals[0].attribution.author}</a></>}</figcaption>
      </figure>}
    </>}
  </section>;
}
