# Evaluación de AI Gateway para recetas

> CORRECCIÓN: este análisis inicial no filtró la elegibilidad para créditos gratuitos. Su recomendación de Haiku 5.5/Gemini 3.1 Flash Lite no aplica al requisito Free Tier. La decisión vigente está en [el análisis corregido de Free Tier](ai-gateway-free-tier-2026-10-16.md); no se activó ninguno de esos modelos.

Fecha de consulta: 16 de octubre de 2026. Alcance: generación de recetas, no generación de imágenes ni análisis de fotografías.

## Decisión

Priorizar **anthropic/claude-haiku-5.5** para una prueba comparativa y **google/gemini-3.1-flash-lite** como segunda opción. No activar todavía un modelo nuevo: el intento real con Haiku devolvió `GatewayAuthenticationError` antes de producir una receta. La selección es documental, no una certificación de calidad culinaria.

Haiku combina un coste bajo, salida estructurada declarada, razonamiento desactivable y un proveedor de modelo distinto de los actuales. Gemini 3.1 Flash Lite tiene más margen de velocidad según las métricas publicadas. La elección definitiva depende de JSON completo, español, restricciones, Thermomix, latencia y coste medidos con el prompt real.

## 1. Arquitectura y contrato revisados

- Aplicación web existente: React/Vite/TypeScript, API de Vercel, Supabase para usuarios y persistencia.
- `api/generate-recipe.ts` usa AI SDK 6 y `generateText`, solicita JSON en el prompt y aplica `RecipeJsonCanonicalizer`. La llamada a Gateway no impone actualmente un JSON Schema mediante salida estructurada nativa.
- Orden predeterminado local: `openai/gpt-4.1-mini`, `xai/grok-4.1-fast-non-reasoning`; después, cuando el error y el presupuesto lo permiten, Gemini directo (`gemini-2.5-flash-lite`, `gemini-2.5-flash`). Las variables locales de selección de Gateway están vacías.
- Se conservan el dominio receta/ingredientes/pasos, autenticación, cuota, navegación, almacenamiento y despliegue. No se necesita migración ni nueva dependencia para evaluar un identificador de Gateway.
- Límites predeterminados: 56 segundos totales, hasta 12 segundos por intento de Gateway cuando hay varios modelos, 2.200 tokens de salida y reparación de 5 segundos/1.500 tokens. Las variables de entorno pueden modificar algunos límites dentro de los rangos del código.
- Cambiar `AI_GATEWAY_TEXT_MODEL` afecta también a otros endpoints que la consultan. Para una incorporación exclusiva a recetas convendría una configuración específica de recetas, validada antes de activarla.
- Añadir modelos al final de la lista consume presupuesto y puede dejar sin tiempo a la alternativa directa. No conviene añadir una cadena larga de proveedores.

Hallazgo: el catálogo y la ficha oficial de Grok publican `spacexai/grok-4.1-fast-non-reasoning`; el identificador `xai/...` del código no aparece en el inventario. Esto **no demuestra que el alias anterior haya dejado de funcionar**. Su resolución necesita una llamada autenticada; no se cambió a ciegas.

## 2. Revisión de interfaz

El alcance es un análisis del proveedor interno. El contrato mantiene los estados actuales de carga, receta entregada y error/reintento, junto con el diseño responsive y accesible existente. No se propone una interfaz nueva ni una preview artificial para un cambio que no tiene superficie visual. La receta debe seguir llegando completa y en español, sin mostrar razonamiento interno ni nombres de proveedores al usuario.

## 3. Catálogo completo y metodología

Se consultó el [endpoint público de modelos](https://ai-gateway.vercel.sh/v1/models) y se generó [el inventario CSV](ai-gateway-catalog-2026-10-16.csv), con una fila por identificador y 470 identificadores únicos.

| Tipo | Cantidad |
|---|---:|
| Lenguaje | 315 |
| Embeddings | 28 |
| Vídeo | 39 |
| Imagen | 38 |
| Reranking | 7 |
| Evaluación | 11 |
| Voz | 13 |
| Transcripción | 10 |
| Realtime | 9 |
| **Total** | **470** |

Se hizo un cribado de todos los registros por tipo, especialización del identificador, metadatos de JSON, condiciones de entrenamiento y precio. No se ejecutaron 470 generaciones ni se verificó individualmente cada ficha. Los 155 modelos ajenos al generador de texto quedan fuera de esta selección, aunque algunos tengan utilidad en otras funciones de la aplicación.

Clasificación de los 315 modelos de lenguaje, mutuamente excluyente y en este orden:

1. 12 modelos seleccionados para comparación documental, incluidos los solicitados por el usuario y el modelo actual.
2. 50 variantes batch: baja prioridad para una respuesta interactiva.
3. 27 identificadores especializados (código, edición, traducción, moderación u otras tareas): baja prioridad; la clasificación por nombre es una heurística, no una prueba de incapacidad.
4. 35 sin `structured-output` ni `response_format` declarados: necesitan revisión adicional; ausencia de metadatos no significa ausencia de JSON.
5. 56 con `no_training` diferente de `all`: revisar condiciones y ruta concreta. `some` no equivale a entrenamiento obligatorio ni `none` prueba que los datos se hayan entrenado.
6. 105 por encima del umbral de preselección de 1 USD/M de entrada o 2 USD/M de salida: menor prioridad económica, no exclusión por calidad.
7. 30 candidatos secundarios que requieren benchmark de recetas.

El CSV conserva precio base de catálogo, tipo, contexto, salida máxima, JSON declarado, razonamiento y flags de datos. Estos son metadatos publicados y pueden cambiar. Las tarifas por proveedor, promociones y niveles de contexto pueden diferir.

## Comparativa documental

Precios en USD por millón de tokens, sin caché ni herramientas. TPS y TTFT son capturas de métricas P50 generales de las fichas, **no mediciones del proyecto ni garantías de tiempo**. Las filas con varios proveedores muestran rangos observados. Para MiMo se conservan las tarifas base del catálogo, que pueden diferir de los precios mínimos anunciados en la ficha.

| Modelo | Entrada / salida | TPS observado | Valoración para este proyecto |
|---|---:|---:|---|
| [Claude Haiku 5.5](https://vercel.com/ai-gateway/models/claude-haiku-5.5) | 0,10 / 0,50 | 206–221 | Primera prueba propuesta: económico y diversifica proveedor; probar sin thinking. |
| [Gemini 3.1 Flash Lite](https://vercel.com/ai-gateway/models/gemini-3.1-flash-lite) | 0,25 / 1,50 | 269–416 | Segunda prueba, con mayor margen temporal publicado; controlar razonamiento. |
| [Gemini 2.5 Flash Lite](https://vercel.com/ai-gateway/models/gemini-2.5-flash-lite) | 0,10 / 0,40 | 245–502 | Alternativa barata en Gateway; ya existe como respaldo directo, por lo que no diversifica el modelo. |
| [GPT-4.1 mini](https://vercel.com/ai-gateway/models/gpt-4.1-mini) | 0,40 / 1,60 | 50–119 | Referencia actual para comparar, no ganador verificado. |
| [Grok 4.1 Fast Non-Reasoning](https://vercel.com/ai-gateway/models/grok-4.1-fast-non-reasoning) | 0,20 / 0,50 | 125 | Ya previsto; comprobar alias antes de cambiarlo. |
| [GPT-6 Luna](https://vercel.com/ai-gateway/models/gpt-6-luna) | 0,10 / 0,50 | 36–120 | Económico; menor margen temporal publicado que Haiku y Gemini Lite. |
| [Qwen 3.7 Flash](https://vercel.com/ai-gateway/models/qwen3.7-flash) | 0,03 / 0,13 | 78 | Muy barato; sin evidencia local de calidad y tiempos. |
| [Mercury 2.5](https://vercel.com/ai-gateway/models/mercury-2.5) | 0,04 / 0,15 | No mostrado | Tarifa promocional; no inferir velocidad por el nombre ni por su arquitectura. |
| [Mistral Small](https://vercel.com/ai-gateway/models/mistral-small) | 0,15 / 0,60 | 81 | Generalista económico; baja prioridad frente a candidatos con mayor velocidad publicada. |
| [MiMo V2.6 Flash](https://vercel.com/ai-gateway/models/mimo-v2.6-flash) | 0,14 / 0,28 | 37–54 | Compatible; probar razonamiento y condiciones de cada proveedor antes de incorporarlo. |
| [MiMo V2.6 Pro](https://vercel.com/ai-gateway/models/mimo-v2.6-pro) | 0,435 / 0,87 | 24–45 | No hay evidencia de mejora culinaria que justifique su menor velocidad publicada. |
| [Cat Jam](https://vercel.com/ai-gateway/models/cat-jam) | 0 / 0 temporal | No utilizado para selección | Fase stealth, razonamiento y posibilidad declarada de entrenamiento: no priorizar como modelo por defecto. |

Los modelos grandes de Claude, GPT, Gemini, DeepSeek, Qwen, GLM, Kimi y otras familias no quedan descartados por incapacidad: el catálogo no demuestra que sus ventajas en programación o razonamiento mejoren esta tarea lo suficiente para compensar coste y latencia. Las alternativas baratas restantes (Nova, Llama, Ministral, GPT nano/mini/OSS y otras) figuran individualmente en el CSV; no se inventa un ranking de calidad culinaria sin pruebas.

### Coste ilustrativo y límites de la estimación

Con **2.000 tokens de entrada y 2.000 de salida**, sin razonamiento adicional, caché, reintentos ni herramientas:

- GPT-4.1 mini: 0,004 USD por receta; 4 USD por 1.000.
- Haiku 5.5: 0,0012 USD por receta; 1,20 USD por 1.000, un 70 % menos en este escenario.
- Gemini 3.1 Flash Lite: 0,0035 USD por receta; 3,50 USD por 1.000.
- Gemini 2.5 Flash Lite: 0,001 USD por receta; 1 USD por 1.000.

No son costes observados: el prompt real puede tener otro tamaño y las reparaciones aumentan el consumo.

**Corrección de criterio respecto a la conversación previa:** el límite de 12 segundos también puede ser ajustado para GPT-4.1 mini y Grok actuales. No basta con rechazar MiMo por dividir tokens entre TPS y asumir que los actuales cumplen. Una receta de 2.000 tokens con 119 TPS sugiere unos 17 segundos antes de sumar TTFT. Hay que medir a todos con la misma receta y configuración. Haiku apunta a unos 10 segundos con TTFT y Gemini 3.1 Lite a unos 6–8 segundos, pero estas proyecciones no son percentiles de latencia de la aplicación.

## 4. Validación y plan de incorporación

Comprobaciones realizadas:

- Inventario público descargado: 470 filas, 470 identificadores únicos.
- Revisión del prompt y del selector de modelos en el código existente.
- Entorno local: sin claves en los tres alias admitidos; token OIDC presente. No se imprimieron credenciales.
- Intento con `anthropic/claude-haiku-5.5`, prompt real, receta ficticia de arroz con verduras, 2.200 tokens, temperatura 0,2, 12 segundos y cero reintentos: `GatewayAuthenticationError` en aproximadamente 55 ms. **No se obtuvo salida del modelo** y ese tiempo no mide su rendimiento.
- No se cambiaron modelos, variables, contratos, dependencias ni despliegue. Solo se añadieron este informe y el CSV. No procede afirmar tests funcionales, build o E2E de una implementación nueva.

Prueba propuesta tras disponer de autenticación válida, sin enviarnos claves por el chat:

1. Comparar GPT-4.1 mini, Haiku 5.5 y Gemini 3.1 Flash Lite con los mismos casos ficticios: receta normal, nevera limitada, restricciones alimentarias, Thermomix, utensilios excluidos y medidas.
2. Repetir cada caso al menos cinco veces para una primera muestra. Registrar modelo/proveedor real, finish reason, tokens de razonamiento/salida, coste, reparaciones, errores y latencia completa. Treinta casos por modelo sirven como exploración, no para una garantía estadística de producción.
3. Validar el JSON **antes** de la normalización, campos obligatorios y `finishReason`; evitar que valores predeterminados oculten omisiones. Revisar manualmente español, cantidades, coherencia culinaria y restricciones. JSON válido no garantiza una receta segura.
4. Medir primero el límite actual; si no alcanza, ensayar un presupuesto por intento que conserve margen para reparación y fallback dentro del total. No subir solo el timeout ignorando Vercel y el cliente.
5. Probar errores 401/403, 429, timeout, JSON incompleto, agotamiento de presupuesto y retorno al modelo anterior con mocks; añadir un E2E autenticado de generación y presentación cuando exista un cambio real.
6. Si el candidato supera la referencia, incorporarlo solo a recetas mediante configuración específica y conservar un respaldo comprobado. AI SDK 6 requiere verificar las opciones nativas de razonamiento; no copiar sin más el parámetro superior `reasoning` de ejemplos de SDK 7.

Resultado: **candidato recomendado para incorporar tras validación: Haiku 5.5; candidato alternativo centrado en latencia: Gemini 3.1 Flash Lite. Ninguno activado todavía.**
