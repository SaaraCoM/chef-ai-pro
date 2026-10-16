# Modelos compatibles con AI Gateway Free Tier

Consulta: 16 de octubre de 2026. Este informe sustituye la recomendación del análisis general para el requisito de usar exclusivamente modelos compatibles con Free Tier.

## Criterio corregido

El precio bajo y el precio cero no demuestran elegibilidad para créditos gratuitos. Vercel limita Free Tier a un subconjunto del catálogo y ofrece 5 USD mensuales con límites por modelo; una primera compra de créditos cambia el equipo al nivel de pago y termina esa asignación mensual. Fuente: [precios oficiales](https://vercel.com/docs/ai-gateway/pricing).

Se ha usado el indicador explícito `availableToFreeTier` de los datos públicos incluidos en el [directorio oficial enlazado por Vercel para Free Tier](https://vercel.com/ai-gateway/models?freeTier=true). El endpoint `/v1/models` no incluye ese campo. Por tanto, no se infiere a partir del precio ni de la presencia de un modelo en el catálogo general.

Evidencia: [captura de metadatos del directorio](ai-gateway-free-tier-source-2026-10-16.json) y [cruce de todos los modelos de lenguaje](ai-gateway-free-tier-2026-10-16.csv).

- El directorio suministró 427 registros, de distintas modalidades; no es idéntico al listado de la API de 470 registros.
- Se cruzaron los 315 modelos de lenguaje de la API por identificador exacto con `copyString` del directorio.
- 141 tienen elegibilidad explícita `true`, 124 `false` y 50 no tienen coincidencia exacta (`unknown`). No se presentan los desconocidos como compatibles.
- La elegibilidad publicada no demuestra saldo, disponibilidad ni límites efectivos del equipo del usuario. Eso requiere una petición autenticada y revisar su uso.

## Decisión para las recetas

**Primera incorporación propuesta: `google/gemini-2.5-flash-lite` a través de Gateway.** Tiene Free Tier explícito, salida estructurada declarada, coste reducido y métricas públicas favorables a la respuesta interactiva. El proyecto ya lo usa como respaldo directo de Gemini: la novedad sería la ruta de Gateway, no un modelo completamente nuevo. No debe confundirse la API directa de Gemini con el saldo gratuito de Vercel.

**Si se busca un modelo distinto: `xiaomi/mimo-v2.6-flash` es elegible y merece la siguiente prueba**, con razonamiento y tiempos controlados. No se descarta por tener precio, ya que puede consumir los créditos gratuitos. Sigue sin existir evidencia de calidad culinaria o tiempo real en esta aplicación.

| Modelo | Free Tier publicado | Precio cero | Evaluación |
|---|---|---|---|
| google/gemini-2.5-flash-lite | Sí | No | Primera opción propuesta para Gateway; 0,10/0,40 USD por millón de tokens de entrada/salida. |
| xiaomi/mimo-v2.6-flash | Sí | No | Candidato nuevo; desde aproximadamente 0,13/0,27 USD/M en la ficha, según proveedor. |
| openai/gpt-4.1-mini | Sí | No | Modelo predeterminado actual; conservar como referencia. |
| spacexai/grok-4.1-fast-non-reasoning | Sí | No | Alternativa actual por familia; validar el alias `xai/` usado por el código. |
| openai/gpt-4o-mini | Sí | No | Alternativa generalista económica; no hay mejora demostrada frente al actual. |
| openai/gpt-5-nano | Sí | No | Barato; controlar el presupuesto de razonamiento y completitud del JSON. |
| alibaba/qwen3.7-flash | Sí | No | Muy barato; necesita prueba de español, JSON y latencia. |
| stealth/cat-jam | Sí | Sí, durante stealth | Admite salida estructurada; disponibilidad temporal y posible entrenamiento de prompts/respuestas. |
| nvidia/nemotron-3.5-lightning-free | Sí | Sí | Solo pruebas con datos ficticios: la ficha restringe este endpoint a uso de prueba, no producción. |
| poolside/laguna-s-2.1-free | Sí | Sí | Menor prioridad: especialización en código y sin etiqueta de salida estructurada en la captura de la API. |
| anthropic/claude-haiku-5.5 | **No** | No | Retirado de la recomendación para este requisito. |
| google/gemini-3.1-flash-lite | **No** | No | Retirado de la recomendación para este requisito. |
| xiaomi/mimo-v2.6-pro | **No** | No | No cumple el filtro, independientemente de su calidad. |
| xiaomi/mimo-v2.6-pro-ultraspeed | **No** | No | No cumple el filtro. |
| stealth/glyph-cluster | **No** | Sí | Ejemplo de por qué precio cero no equivale a elegibilidad del indicador Free Tier. |

El CSV conserva todos los modelos de lenguaje, incluyendo elegibilidad negativa y desconocida, para poder revisar la selección sin ocultar exclusiones.

## Comparación temporal y económica

En la captura del directorio, Gemini 2.5 Flash Lite mostró 470 TPS P50, MiMo Flash 43, Cat Jam 366 y Nemotron Lightning Free 262. Son métricas generales de las rutas mostradas, no benchmarks del proyecto. Los tokens de razonamiento, tamaño del JSON, proveedor seleccionado y carga pueden cambiar la duración.

El límite actual de 12 segundos por intento merece medición también con GPT-4.1 mini. Mantener un modelo existente no prueba que cumpla ese tiempo. Para MiMo Flash sería especialmente importante comparar razonamiento reducido/desactivado y el presupuesto completo de generación.

Ejemplo exclusivamente económico: 2.000 tokens de entrada y 2.000 de salida con Gemini 2.5 Flash Lite costarían 0,001 USD. Un saldo íntegro de 5 USD cubriría aproximadamente 5.000 peticiones de ese tamaño, antes de reintentos, otros servicios, diferencias de uso y límites de frecuencia. No es una cuota garantizada de recetas.

## Condiciones de los modelos a precio cero

Nemotron Lightning Free indica expresamente que se registran prompts y salidas y que su endpoint es para pruebas, no producción ni sistemas críticos. Por ello no se recomienda incorporarlo como generador de la aplicación publicada. [Ficha oficial](https://vercel.com/ai-gateway/models/nemotron-3.5-lightning-free).

Cat Jam sí está marcado como elegible y gratuito durante stealth. La ficha avisa de posible uso para entrenamiento; hay que considerar que el prompt de recetas incluye restricciones y texto del usuario. Se mantiene como candidato experimental, no como sustituto probado. [Ficha oficial](https://vercel.com/ai-gateway/models/cat-jam).

Laguna Free figura como elegible y gratuito, pero el catálogo revisado no declara salida estructurada. Esto no prueba que no pueda generar JSON: requiere una validación adicional. [Ficha oficial](https://vercel.com/ai-gateway/models/laguna-s-2.1-free).

## Estado de implementación y validación

No se cambió código, configuración local ni despliegue. La prueba autenticada anterior falló con `GatewayAuthenticationError`, no con un rechazo por Free Tier: son problemas distintos. No se repitieron llamadas de pago ni se compraron créditos.

Antes de activar el candidato: probar recetas ficticias normales, Thermomix, nevera limitada, restricciones y utensilios excluidos; comprobar JSON antes de normalizar, español, coherencia, tokens, reparaciones y latencia. Comparar con GPT-4.1 mini bajo las mismas condiciones. No enviar claves por el chat; la autenticación debe resolverse en el entorno del proyecto.

Fuentes principales: [Free Tier oficial](https://vercel.com/ai-gateway/models?freeTier=true), [precios y límites](https://vercel.com/docs/ai-gateway/pricing), [Gemini 2.5 Flash Lite](https://vercel.com/ai-gateway/models/gemini-2.5-flash-lite), [MiMo V2.6 Flash](https://vercel.com/ai-gateway/models/mimo-v2.6-flash).
