# Importación multifuente: arquitectura

## Objetivo y plataformas

Ampliar el modo Importar de NotCooked en web, PWA móvil, iOS y Android para convertir en una receta editable:

- URLs públicas de YouTube, Reels de Instagram y vídeos de Facebook.
- Documentos PDF que contengan una o varias páginas de receta.
- Las fuentes ya existentes: URL web, texto, JSON y foto.

La barra inferior móvil tendrá cinco accesos: Mis recetas, Crear receta, Mi nevera, Importar y Plan semanal.

## Stack y arquitectura general

Se conserva el stack existente: React + TypeScript + React Router en cliente, Supabase para autenticación y cuotas, y una función Vercel autenticada para importar contenido binario o de vídeo. Gemini procesa imágenes y PDF como entrada multimodal; AI Gateway se mantiene como proveedor principal para texto.

Flujo:

1. `ImportRecipePage` valida tipo y tamaño y construye `RecipeImportInput`.
2. `ImportRecipeService` resuelve JSON local sin red.
3. Los PDF y las URLs de vídeo se envían al endpoint Vercel para utilizar un único extractor especializado.
4. El resto conserva Supabase Edge Function con fallback al endpoint Vercel.
5. El backend extrae únicamente contenido público y lo transforma al contrato `Recipe`.
6. El usuario revisa el borrador antes de guardarlo en el repositorio existente.

## Modelo de dominio y contrato

`RecipeImportInput` incorpora:

- `documentDataUrl?: string`: exclusivamente `data:application/pdf;base64,...`.
- `url`, `text`, `imageDataUrl` y `language` se mantienen compatibles.

No se crea una tabla nueva: una receta importada conserva `source = "imported"`, `sourceUrl` cuando procede e `importedAt`. El PDF no se almacena; se procesa de forma transitoria y se descarta.

## Adaptadores de fuente

- YouTube: análisis multimodal de la URL pública con Gemini, reforzado con subtítulos y metadatos públicos cuando existen.
- Instagram: el importador dedicado usa Meta oEmbed con una URL HTTPS de Reel validada. No descarga vídeo ni audio.
- Facebook: metadatos, descripción o caption que la página pública exponga sin autenticación.
- PDF: datos inline enviados a Gemini con `application/pdf`; se exige detectar ingredientes y pasos antes de devolver una receta.

Las publicaciones privadas, eliminadas, protegidas por login o que no expongan suficiente contenido devolverán un error recuperable y pedirán al usuario pegar el texto. No se simula una transcripción cuando la plataforma no la ofrece.

## Navegación y estructura

- Ruta existente: `/import`.
- Barra móvil: cinco destinos de igual anchura; etiquetas compactas y accesibles.
- Pantalla Importar: selector visual de fuentes, zona única para URL/texto y carga de foto/PDF con estado identificado.

## Seguridad, privacidad y límites

- Autenticación y cuota se verifican en servidor antes de llamar al proveedor.
- Solo se aceptan URLs HTTP/HTTPS saneadas y hosts reconocidos como vídeo.
- El PDF se limita a 3 MB para evitar payloads excesivos en funciones serverless.
- Las imágenes conservan el límite existente de 8 MB.
- Los `data:` URL se validan por MIME, base64 y tamaño decodificado.
- El contenido remoto se trunca, usa timeout y nunca se ejecuta como HTML.
- Las claves de Gemini, Supabase y Meta permanecen exclusivamente en servidor.

## Riesgos y decisiones

- Las plataformas sociales cambian su HTML y pueden exigir login. El fallo debe ser explícito y ofrecer texto manual.
- Un vídeo puede no incluir la receta completa en subtítulos/caption. Se exige una salida con ingredientes y pasos y el borrador siempre se revisa.
- El PDF puede contener escaneos o varias recetas. La instrucción solicita la receta principal y marca ambigüedades sin inventar cantidades precisas.
- Se evita duplicar el procesamiento PDF entre Edge y Vercel: el servicio enruta binarios y vídeo directamente al adaptador Vercel.

## Estrategia de pruebas

- Unitarias: clasificación de fuentes, validación de PDF, navegación móvil y contrato del servicio.
- Integración: payload PDF hacia `/api/import-recipe`, errores de MIME/tamaño, receta normalizada.
- Regresión: importación por texto, foto, URL web e Instagram dedicado.
- Calidad final: TypeScript, Vitest, lint, build, revisión básica de accesibilidad y seguridad.
