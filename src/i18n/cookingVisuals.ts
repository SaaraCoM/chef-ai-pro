import type { AppLanguage } from "@/models/language";

const en = {
  title: "Visual support", auto: "From my profile", pictograms: "Pictograms", photos: "Photos", text: "Text",
  diversity: "I have a disability and prefer pictogram support",
  preferenceHint: "Optional. You can change the presentation at any time while cooking.",
  loading: "Loading visual support…", empty: "No visual reference found. Follow the written instruction.",
  error: "Visual support is unavailable. You can continue with the written instruction.", retry: "Try again",
  reference: "Illustrative photo", credit: "Photo by", symbols: "Pictograms", missing: "Image unavailable",
  profileLoading: "Loading your visual preferences…",
};
type Copy = { [K in keyof typeof en]: string };
const copies: Record<AppLanguage, Copy> = {
  en,
  es: { title: "Apoyo visual", auto: "Según mi perfil", pictograms: "Pictogramas", photos: "Fotos", text: "Texto", diversity: "Tengo diversidad funcional y prefiero apoyo con pictogramas", preferenceHint: "Opcional. Puedes cambiar la presentación en cualquier momento al cocinar.", loading: "Cargando apoyo visual…", empty: "No se encontró una referencia visual. Sigue la instrucción escrita.", error: "El apoyo visual no está disponible. Puedes continuar con la instrucción escrita.", retry: "Reintentar", reference: "Fotografía orientativa", credit: "Foto de", symbols: "Pictogramas", missing: "Imagen no disponible", profileLoading: "Cargando tus preferencias visuales…" },
  de: { title: "Visuelle Hilfe", auto: "Aus meinem Profil", pictograms: "Piktogramme", photos: "Fotos", text: "Text", diversity: "Ich habe eine Behinderung und bevorzuge Piktogramme", preferenceHint: "Optional. Du kannst die Darstellung beim Kochen jederzeit ändern.", loading: "Visuelle Hilfe wird geladen…", empty: "Kein Bild gefunden. Folge der schriftlichen Anleitung.", error: "Visuelle Hilfe ist nicht verfügbar. Du kannst mit dem Text fortfahren.", retry: "Erneut versuchen", reference: "Beispielfoto", credit: "Foto von", symbols: "Piktogramme", missing: "Bild nicht verfügbar", profileLoading: "Deine Einstellungen werden geladen…" },
  fr: { title: "Aide visuelle", auto: "Selon mon profil", pictograms: "Pictogrammes", photos: "Photos", text: "Texte", diversity: "Je suis en situation de handicap et préfère les pictogrammes", preferenceHint: "Facultatif. Tu peux changer la présentation pendant la cuisine.", loading: "Chargement de l’aide visuelle…", empty: "Aucune image trouvée. Suis les instructions écrites.", error: "L’aide visuelle est indisponible. Tu peux continuer avec le texte.", retry: "Réessayer", reference: "Photo illustrative", credit: "Photo de", symbols: "Pictogrammes", missing: "Image indisponible", profileLoading: "Chargement de tes préférences…" },
  it: { title: "Supporto visivo", auto: "Dal mio profilo", pictograms: "Pittogrammi", photos: "Foto", text: "Testo", diversity: "Ho una disabilità e preferisco il supporto dei pittogrammi", preferenceHint: "Facoltativo. Puoi cambiare la presentazione mentre cucini.", loading: "Caricamento del supporto visivo…", empty: "Nessuna immagine trovata. Segui le istruzioni scritte.", error: "Supporto visivo non disponibile. Puoi continuare con il testo.", retry: "Riprova", reference: "Foto illustrativa", credit: "Foto di", symbols: "Pittogrammi", missing: "Immagine non disponibile", profileLoading: "Caricamento delle preferenze…" },
  pt: { title: "Apoio visual", auto: "Segundo o meu perfil", pictograms: "Pictogramas", photos: "Fotos", text: "Texto", diversity: "Tenho uma deficiência e prefiro apoio com pictogramas", preferenceHint: "Opcional. Podes mudar a apresentação enquanto cozinhas.", loading: "A carregar apoio visual…", empty: "Nenhuma imagem encontrada. Segue a instrução escrita.", error: "O apoio visual não está disponível. Podes continuar com o texto.", retry: "Tentar novamente", reference: "Fotografia ilustrativa", credit: "Foto de", symbols: "Pictogramas", missing: "Imagem indisponível", profileLoading: "A carregar as tuas preferências…" },
};
export const cookingVisualCopy = (language: AppLanguage): Copy => copies[language];
