# Plan de implementación incremental — NotCooked

Trabajo sobre la app existente sin romper funcionalidades. Implemento en el orden obligatorio que indicas. Antes de comenzar te pido confirmar el alcance porque es muy grande para una sola iteración (recomiendo dividir en 2–3 entregas).

---

## Estado actual detectado

- `BatchCookingPage` ya persiste el plan en `meal_plans` automáticamente (lunch/dinner consecutivos). Falta control de usuario: elegir día, slot, sustituir/duplicar, distribución manual vs automática.
- `MealPlannerPage` usa slots `lunch` / `dinner`. No hay `breakfast` ni `snack`.
- No existe módulo de lista de la compra (ni tabla ni pantalla) — `batchCookingService` solo devuelve `shoppingList` efímera.
- No existe importador de recetas.
- No existe base documental ni agente RAG.
- Tablas actuales: `profiles, recipes, meal_plans, recipe_cache, ai_usage_logs, usage_limits, bizum_requests`. No hay `shopping_lists`, `knowledge_documents`, `knowledge_chunks`, `agent_instructions`, `user_roles`.
- No hay sistema de roles — riesgo de privilege escalation si añado `role` a `profiles` (la guía de seguridad obliga a tabla `user_roles` separada con `has_role()`).

---

## Entrega propuesta (orden obligatorio)

### Fase A — Batch Cooking ↔ Meal Planner (Mejora 1)
- Añadir slots `breakfast` y `snack` al modelo `MealPlanData` (retrocompatible).
- En `BatchCookingPage`, tras generar plan, NO auto-persistir. Mostrar acciones por receta:
  - "Añadir al planificador" → diálogo (fecha, tipo de comida, conflicto: sustituir/segunda opción/cancelar).
  - "Añadir todo" → mismo diálogo con semana destino.
  - "Distribuir automáticamente" → reparte alternando comida/cena evitando duplicados por día.
- Persistir `source: "batch_cooking"` y `batchId` en cada slot del planner.
- Toast de confirmación visual.

### Fase B — Lista de la compra desde receta (Mejora 2)
- Nuevas tablas `shopping_lists` y `shopping_list_items` con RLS por `user_id` y GRANTs correctos.
- Servicio `shoppingListService` (CRUD + categorización heurística por nombre de ingrediente en ES).
- Botón "Generar lista de la compra" en `RecipeViewPage`.
- Nueva pantalla `/shopping-list` con: marcar/desmarcar, editar (nombre/cantidad/unidad/categoría), añadir manual, eliminar, vaciar, copiar, exportar texto.
- Categorías fijas según tu lista.

### Fase C — Lista de la compra desde plan semanal (Mejora 3)
- Botón "Generar lista de la compra semanal" en `MealPlannerPage`.
- Función que carga todas las recetas planificadas de la semana, agrupa ingredientes por (nombre normalizado + unidad), suma cuando unidades coinciden, mantiene líneas separadas si no.
- Si una línea no tiene cantidad numérica → "cantidad al gusto".
- Mantiene referencia opcional a recetas origen.

### Fase D — Importar recetas (Mejora 4)
- Nueva edge function `import-recipe` que recibe `{ url? , text? }`:
  - Si URL: fetch + extracción JSON-LD `Recipe` (schema.org) como primera opción; fallback Gemini sobre HTML limpiado.
  - Si texto: Gemini estructura a esquema NotCooked.
- Nueva pantalla `/import-recipe` con tabs URL/Texto, preview editable, guardar.
- Marca `source: "imported"`, `source_url`, `imported_at`.
- Pantalla "Mis recetas importadas" (filtro sobre `recipes` por source).
- Integración: estas recetas ya funcionan en planner, cook mode, lista compra (porque viven en `recipes`).

### Fase E — Agente interno + RAG (Mejora 5)
- Tabla `user_roles` + enum `app_role` + función `has_role()` (patrón obligatorio).
- Tablas `knowledge_documents`, `knowledge_chunks` (con `vector(3072)` y HNSW), `agent_instructions`, `agent_logs`.
- Storage bucket privado `knowledge-docs` (solo admin).
- Edge function `ingest-document`: extrae texto (PDF/DOCX/TXT vía Gemini multimodal o parser simple), chunk 800–1200 chars con solape, embeddings via Lovable AI Gateway (`google/gemini-embedding-001`).
- Edge function `agent-chef`: recibe consulta, embebe, recupera top-K chunks activos vía RPC `match_chunks`, construye prompt con jerarquía SYSTEM/CONTEXT/USER PROFILE/REQUEST, llama Gemini.
- Fallback textual (ILIKE) si embeddings fallan.
- Pantallas admin (gated por `has_role(uid,'admin')`): `/admin/knowledge`, `/admin/agent`.
- Mostrar "Basado en:" en respuestas cuando hay chunks.
- Integrar `agent-chef` opcionalmente en `generate-recipe` añadiendo contexto recuperado (sin romper el flujo actual).

### Fase F — Revisión final
- Navegación: añadir entradas en `Navbar` y `MobileBottomNav` (Lista compra, Importar; admin entradas tras `has_role`).
- Comprobar build, RLS, rutas.

---

## Detalles técnicos clave

- **Roles**: tabla separada `user_roles(user_id, role app_role)` + `has_role()` SECURITY DEFINER. NUNCA en `profiles`.
- **RLS**: cada tabla nueva con policies por `auth.uid() = user_id`; documentos y agent_instructions con `has_role(auth.uid(),'admin')` para escritura, lectura `authenticated` para chunks activos (vía RPC SECURITY DEFINER para no exponer documento entero).
- **GRANTs** explícitos en cada `CREATE TABLE` (no anon, sí authenticated + service_role).
- **pgvector**: `create extension vector`; columna `vector(3072)`, índice HNSW.
- **Edge functions** con CORS, validación Zod, JWT verify en código.
- **UI mobile-first**: reuso de `Card`, `Button`, `Dialog`, `Sheet` existentes — no toco diseño.

---

## Esquemas de tablas nuevas (resumen)

```text
shopping_lists(id, user_id, title, source, source_id, week_start, week_end, ...)
shopping_list_items(id, shopping_list_id, user_id, name, quantity, unit, category, checked, source_recipe_id, ...)
user_roles(id, user_id, role app_role)  -- enum: admin, user
knowledge_documents(id, title, description, category, file_name, file_type, storage_path, raw_text, active, uploaded_by, ...)
knowledge_chunks(id, document_id, chunk_index, content, metadata jsonb, embedding vector(3072), active, ...)
agent_instructions(id, name, system_prompt, tone, max_chunks, temperature, active, ...)
agent_logs(id, user_id, query, retrieved_chunks jsonb, response, source_used, ...)
```

---

## Riesgos y decisiones que necesito confirmar

1. **Tamaño**: Las 5 mejoras juntas son ~15–25 archivos nuevos, 3–4 edge functions, 6 tablas, migraciones de RLS, y UI. Recomiendo entregar en **3 PRs**: (A+B), (C+D), (E+F). ¿Lo hago así o todo de una?
2. **Admin**: ¿Asigno tu cuenta `castellanomateossara@gmail.com` (ya marcada `is_creator`) como admin inicial automáticamente?
3. **PDF/DOCX parsing en edge function** es limitado. Propongo: TXT y texto pegado en v1; PDF/DOCX en v2 (usando Gemini multimodal sobre el archivo). ¿OK?
4. **Slots planner**: añadir `breakfast` + `snack` como opcionales (retrocompatible con datos existentes que solo tienen lunch/dinner). ¿OK?
5. **Costes**: el agente con embeddings consumirá créditos AI por cada documento subido y cada consulta. ¿Confirmas?

Cuando me confirmes (o digas "todo de una"), empiezo por Fase A.
