# Inventario inteligente de nevera

## 1. Objetivo y alcance

NotCooked debe mantener un inventario persistente por usuario, permitir completarlo
con una foto, favorecer sus ingredientes al crear recetas y descontar cantidades
solo cuando el usuario termina de cocinar una receta.

Plataformas: web responsive y PWA móvil. La cámara usa el selector nativo del
navegador (`capture="environment"`), por lo que también funciona en iOS y Android
cuando la app se abre como web/PWA.

## 2. Stack y arquitectura

- React + TypeScript + Vite para interfaz.
- Supabase para autenticación, inventario y consumo transaccional.
- API serverless de Vercel para analizar fotos con el proveedor visual ya usado
  por el importador de recetas.
- React Query para sincronización y estados de carga.

Flujo principal:

1. `FridgePage` carga `fridge_inventory_items` del usuario autenticado.
2. Una foto se comprime en el cliente y se envía autenticada a
   `POST /api/analyze-fridge`.
3. El backend valida tipo/tamaño, aplica rate limit y devuelve candidatos
   estructurados; el usuario los revisa antes de guardarlos.
4. `RecipeGeneratorPage` carga el inventario y, si está activo
   `prioritizeFridge`, envía sus ingredientes en `availableIngredients`.
5. El prompt exige priorizarlos y limita compras a ingredientes necesarios para
   no perjudicar la receta.
6. Al finalizar `CookModePage`, el cliente empareja ingredientes de receta e
   inventario y llama a `consume_fridge_inventory`.
7. La función SQL descuenta en una transacción y registra una clave única para
   evitar dobles consumos al pulsar dos veces o volver a abrir la receta.

## 3. Modelo de dominio

### Entidades

- `FridgeInventoryItem`: nombre, cantidad, unidad, origen, confianza y fecha.
- `FridgeScanCandidate`: ingrediente detectado todavía no persistido.
- `RecipeAvailability`: ingredientes disponibles y compras necesarias.
- `CookingConsumption`: clave de sesión e incrementos negativos aplicados.

### Invariantes

- Cada fila pertenece a `auth.uid()` y no es visible para otros usuarios.
- La cantidad nunca es negativa.
- Un ingrediente normalizado solo aparece una vez por usuario y unidad.
- Analizar una foto no cambia el inventario hasta que el usuario confirma.
- Generar o visualizar recetas no cambia el inventario.
- Una sesión de cocinado solo puede descontar una vez.
- Unidades incompatibles no se convierten de forma especulativa; se descuenta
  solo cuando la conversión es segura.

## 4. Datos y migración

Tabla `fridge_inventory_items`:

- `id uuid primary key`
- `user_id uuid references auth.users`
- `name text`
- `normalized_name text`
- `quantity numeric`
- `unit text`
- `source text check ('manual', 'camera')`
- `confidence numeric null`
- timestamps
- índice único `(user_id, normalized_name, unit)`

Tabla `fridge_consumptions`:

- `id uuid primary key`
- `user_id uuid references auth.users`
- `consumption_key text`
- `recipe_title text`
- `adjustments jsonb`
- `created_at`
- índice único `(user_id, consumption_key)`

La función `consume_fridge_inventory` valida propiedad, bloquea filas, aplica
`greatest(0, quantity - consumed)` y registra el consumo en la misma transacción.
La migración es aditiva y no bloquea ni transforma tablas existentes.

Rollback manual, solo si todavía no hay datos que conservar:

```sql
drop function if exists public.consume_fridge_inventory(text, text, jsonb);
drop table if exists public.fridge_consumptions;
drop table if exists public.fridge_inventory_items;
```

No se incluye ese rollback como migración automática porque eliminaría el
inventario confirmado de los usuarios.

## 5. Contratos

### `POST /api/analyze-fridge`

Entrada:

```json
{ "imageDataUrl": "data:image/jpeg;base64,...", "language": "es" }
```

Salida 200:

```json
{
  "items": [
    { "name": "Leche", "quantity": 1, "unit": "unidad", "confidence": 0.91 }
  ],
  "warnings": ["Las cantidades son estimadas; revísalas antes de guardar."]
}
```

Errores: `400` imagen inválida, `401` sin sesión, `413` demasiado grande,
`429` rate limit y `502/503` proveedor visual no disponible.

El cambio de `RecipeRequest` añade `prioritizeFridge?: boolean`; es compatible
hacia atrás y se limita a generación clásica.

## 6. Navegación y estructura

Barra inferior móvil, de izquierda a derecha:

1. Mis recetas (`/saved`)
2. Crear receta (`/generate`)
3. Mi nevera (`/fridge`)
4. Plan semanal (`/planner`)

Archivos nuevos:

- `src/models/fridgeInventory.ts`
- `src/services/fridgeInventoryService.ts`
- `src/hooks/useFridgeInventory.ts`
- `api/analyze-fridge.ts`
- migración Supabase aditiva

## 7. Seguridad, errores y rendimiento

- Foto autenticada, validada y limitada antes de llegar al proveedor.
- No se conserva la foto; solo se persisten ingredientes confirmados.
- RLS en ambas tablas; función con `search_path` fijo y comprobación de usuario.
- La `service_role` nunca llega al frontend.
- Rate limit separado para el análisis visual.
- La imagen se reduce en cliente para evitar cargas lentas y límites serverless.
- React Query mantiene caché corta y la invalida tras cada mutación.

Riesgos residuales: la visión puede omitir u ofrecer falsos positivos y las
cantidades visibles son aproximadas. La mitigación es una pantalla de revisión
editable y no descontar unidades incompatibles.

## 8. Despliegue

1. Aplicar la migración Supabase.
2. Verificar `GEMINI_API_KEY` y variables Supabase en Vercel.
3. Desplegar frontend y funciones serverless.
4. Probar cámara en Safari iOS y Chrome Android; en escritorio se abre el
   selector de archivos.
