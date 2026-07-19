# Arquitectura: supermercado, Reels y Batch Cooking

## Objetivo y alcance

Extender NotCooked sin sustituir sus flujos actuales de recetas, autenticación, i18n, suscripciones ni listas de compra. La aplicación sigue siendo web responsive (Vite + React + TypeScript), con Supabase para Auth/Postgres/RLS y funciones Vercel/Edge para IA. Esta entrega añade una preferencia de supermercado, una importación prudente de Reels públicos y un flujo Premium de batch cooking.

## Componentes y límites

- `RecipeRequest` incorpora `supermarket`; el campo es opcional y vacío equivale a “cualquier supermercado”, por lo que los registros y clientes anteriores siguen siendo válidos.
- El generador añade la preferencia a la clave de caché y a los prompts de Vercel y Supabase Edge. La instrucción obliga a priorizar ingredientes habituales, proponer alternativas genéricas y no afirmar stock, precios, marcas ni exclusividades.
- La importación de Reels usa un módulo de dominio para validar y canonizar únicamente hosts oficiales de Instagram y rutas `/reel/<shortcode>` o `/reels/<shortcode>`. El backend nunca solicita la URL indicada por el usuario: consulta un endpoint fijo de Meta oEmbed mediante un adaptador configurable.
- Meta oEmbed se considera una fuente de metadatos, no una transcripción. Sin texto suficiente, la vista previa queda parcial y los campos faltantes se editan manualmente. No se descargan vídeo, audio ni imágenes.
- `BatchCookingPage` queda visible para todos. Generar, guardar, listar, consultar, actualizar o eliminar planes exige Premium tanto en UI como en API.
- `batch_cooking_plans` almacena configuración, supermercado, recetas seleccionadas, resultado completo, estado y versión. Las recetas importadas conservan sus metadatos dentro de `recipes.data`, compatible con la persistencia JSON actual.

## Modelo de dominio

- `InstagramReelReference`: URL original, URL canónica, shortcode y host validado.
- `RecipeImportMetadata`: origen, identificador externo, autor, proveedor, estado, campos inferidos, errores y fecha de importación.
- `BatchCookingConfig`: personas, preferencias, alergias, exclusiones, objetivo, supermercado, días, comidas diarias y recetas seleccionadas.
- `BatchCookingPlan`: días/comidas, recetas y preparaciones, sesiones, conservación, lista consolidada, supuestos, estado y versión.
- Invariantes: cantidades desconocidas se representan como `0`/vacío y se marcan como estimadas; las URLs canónicas son únicas por usuario; ningún plan batch se genera o persiste sin entitlement Premium.

## Datos y migración

La migración es aditiva: crea `batch_cooking_plans`, índices y trigger de `updated_at`; no reescribe tablas grandes ni hace backfill. RLS restringe cada fila a su propietario y se revoca el acceso directo del rol `authenticated`, de modo que el CRUD Premium pase por la API. La reversión consiste en eliminar las políticas, el índice y la tabla nueva; no afecta a recetas ni planes semanales existentes.

## Contratos HTTP

- `POST /api/import-instagram-reel`: bearer Supabase + `{ url, language }`; devuelve `{ recipe, importMetadata }` o un error tipado y recuperable.
- `POST /api/generate-batch-cooking`: bearer Supabase + configuración normalizada; devuelve `{ plan }` con el resultado completo en una operación.
- `/api/batch-cooking-plans`: `GET` lista/consulta, `POST` crea, `PATCH` actualiza y `DELETE` elimina. Todos los métodos resuelven el usuario desde el bearer token y filtran por `user_id`.
- El CRUD de recetas existente continúa sobre Supabase/PostgREST y sus políticas RLS. La detección de duplicados ocurre antes de insertar comparando la URL canónica dentro de la colección del usuario.

## Autenticación, autorización y despliegue

Supabase Auth sigue siendo la identidad única. El backend reutiliza `hasPremiumEntitlement` y consulta `profiles`; `service_role` solo vive en servidor. Vercel continúa alojando las rutas `/api/*`; Supabase aloja datos y funciones Edge existentes. No se añade una dependencia de runtime.

## Amenazas y mitigaciones

| Riesgo | Mitigación | Riesgo residual |
| --- | --- | --- |
| SSRF por URL de Reel | allowlist exacta de host/ruta, endpoint Meta fijo, sin redirects hacia la URL del usuario | Meta puede cambiar formatos válidos |
| Acceso a recursos ajenos | bearer verificado, filtro `user_id`, RLS y revocación de acceso directo | errores de configuración remota deben verificarse al aplicar la migración |
| Bypass Premium | control de entitlement en generación y CRUD, no solo en React | desfase breve si el perfil de suscripción está desactualizado |
| Abuso/costes IA | rate limiting por usuario, límites de tamaño, timeout y botón bloqueado | ráfagas distribuidas entre cuentas distintas |
| Datos inventados | prompts restrictivos, `inferredFields`, `estimated` y revisión editable | la IA puede clasificar mal texto ambiguo; el usuario debe revisarlo |
| Duplicados | URL canónica y comprobación por usuario | URLs alternativas no reconocidas pueden representar el mismo contenido |

## Rendimiento y caché

No se cachean importaciones de Reels entre usuarios. La generación de recetas añade `supermarket` a su clave existente para evitar reutilizar resultados incompatibles. Las listas de planes usan índice `(user_id, created_at desc)`; los payloads tienen límites explícitos. Presupuesto objetivo: interacción local menor de 100 ms, transición UI 150–250 ms, API de importación menor de 12 s y generación batch limitada por timeout de función.

## Supuestos y limitaciones

Meta permite incrustar contenido público cuando la cuenta es pública y los embeds están habilitados, pero eso no garantiza caption completo ni acceso a cualquier Reel. La integración real requiere `INSTAGRAM_OEMBED_ACCESS_TOKEN`; sin él, la UI permanece funcional para validación y entrada manual y comunica `provider_unconfigured`. No se afirma que una importación real esté operativa hasta verificar esas credenciales en el entorno desplegado.
