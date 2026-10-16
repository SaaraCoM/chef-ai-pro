# Medios de recetas: arquitectura y diseño

## 1. Arquitectura

Objetivo: fotografías más fieles a la receta y una explicación visual adicional al modo cocinar. Plataforma: web React/Vite/TypeScript existente, API Vercel y Supabase Auth/Storage. Se conserva el dominio Recipe/RecipeStep, las rutas y las políticas de almacenamiento actuales.

Imagen: cambiar las fotografías de portada y pasos a `bfl/flux-2-pro`, con `bfl/flux-2-flex` como respaldo. Ambos figuran con `availableToFreeTier=true` en el directorio consultado. Mantener `bfl/flux-2-klein-4b` para pictogramas de respaldo; ARASAAC sigue siendo prioritario. Free Tier consume créditos: no es generación ilimitada ni precio cero.

Separar el constructor puro de prompts de la llamada y persistencia existentes. Incluir ingredientes, cantidades, utensilios y acción exacta; distinguir fotografía del plato terminado de fotografía de proceso. No inventar decoraciones, guarniciones ni herramientas. Mantener autenticación del endpoint, rate limit, errores sanitizados y plazo compartido. No hay nueva tabla, credencial ni migración.

Vídeo: el usuario ha elegido explícitamente un vídeo ilustrado descargable. Los 39 modelos de vídeo del directorio están marcados como no elegibles para Free Tier. Se montarán fotografías y subtítulos en el navegador con Canvas/MediaRecorder, sin proveedor de vídeo, nueva tabla ni credenciales. La generación empieza con una acción del usuario para evitar consumir créditos por todas las recetas automáticamente. Reutilizar fotos existentes y generar secuencialmente las ausentes mediante el servicio autenticado. No presentar el resultado como una demostración de movimiento real.

El archivo es silencioso, con texto incorporado y transcripción visible. WebM o MP4 según soporte del navegador; comprobar capacidad antes de solicitar imágenes. Cancelación aborta solicitudes y grabación, se liberan tracks y object URLs al salir o cambiar la receta. El resultado es temporal en la página y descargable; no se promete persistencia de vídeo en el servidor. Los pasos largos se dividen en escenas sin perder texto. Mantener la ventana activa durante el montaje; detectar ocultación y cancelar para no producir un archivo incompleto.

Riesgos: autenticación local de Gateway previamente fallida; calidad visual pendiente de una generación real; más coste por fotografía; inconsistencia visual entre imágenes; límites del navegador para exportar vídeo si se acepta esa alternativa. No aumentar automáticamente el número de llamadas de imagen.

## 2. Diseño

Conservar tipografía, tokens, componentes y layout existentes. Fotografías naturales, comida con textura real y utensilios plausibles. Una portada horizontal 16:9 muestra el resultado; referencias cuadradas muestran solo la acción actual y el estado correspondiente de los ingredientes. Evitar aspecto publicitario artificial y emplatados ajenos a la receta. Pictogramas mantienen fondo blanco, contornos gruesos y colores planos.

Estados de imagen existentes: carga, imagen ausente con reintento, error y fotografía disponible. Mantener alt text y no sustituir controles accesibles por texto incluido en imágenes. La preview conceptual no prueba la calidad del modelo de producción.

## 3. Implementación prevista

`lib/image-service.ts`: selección por tipo de imagen y reglas fotográficas.
`src/services/recipeImagePrompt.ts`: contrato de prompts puros, sin datos de identidad.
`src/services/recipeImageService.ts`: reutilización del constructor y persistencia actual.
Vídeo: `src/services/recipeVideoService.ts` para composición/exportación y `src/features/recipe-view/RecipeVideoCard.tsx` para controles de generar, cancelar, reproducir, descargar y transcripción. Integración junto al modo cocinar, sin cambiar su funcionamiento.

Diseño del vídeo: tarjeta existente con encabezado «Vídeo ilustrado», subtítulo que explica imágenes y subtítulos sin sonido, botón naranja de generación, progreso anunciado sin mover el foco, error recuperable, reproductor nativo sin autoplay y descarga. Paleta existente: fondo crema, texto carbón, acento naranja; Nunito en títulos y Nunito Sans en cuerpo. Controles envueltos en móvil, ancho completo, focus visible y sin animaciones obligatorias. La tira de pasos ofrece una firma visual funcional, no decoración.

## 4. Verificación prevista

Tests de selección de modelos, preservación de pictogramas, fidelidad del contexto, fallback y errores. Typecheck de API, lint de archivos cambiados y build. Prueba de modo cocinar con imágenes simuladas; generación real separada y declarada si la autenticación la bloquea.
