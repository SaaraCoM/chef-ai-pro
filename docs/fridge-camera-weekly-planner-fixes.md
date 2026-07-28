# Correcciones de Nevera, cámara y Plan semanal

## Diagnóstico reproducible

### Guardar ingredientes

1. Iniciar sesión y abrir `/fridge`.
2. Introducir nombre, cantidad y unidad.
3. Pulsar Guardar.
4. Resultado actual: Supabase devuelve error porque `public.fridge_inventory_items` no existe en remoto.
5. Resultado esperado: el ingrediente se persiste y aparece inmediatamente en el inventario.

La migración `20260727120000_add_fridge_inventory.sql` estaba pendiente en el proyecto Supabase enlazado. Se aplicó junto con `20260719103000_add_batch_cooking_plans.sql` y se verificaron tablas, RLS y función de consumo.

### Hacer foto

1. Pulsar “Hacer foto de mi nevera”.
2. Resultado actual: se activa un `input[type=file]`; el navegador puede abrir el selector de archivos aunque tenga `capture="environment"`.
3. Resultado esperado: solicitar permiso de cámara, mostrar una previsualización en directo y capturar la imagen.

### Batch Cooking

1. La aplicación ofrece `/planner` y `/batch-cooking` como modos independientes.
2. El usuario debe navegar entre dos planificadores semanales y sus datos no comparten una superficie.
3. Resultado esperado: calendario, generación semanal, sesiones de cocinado, conservación, compra y planes guardados viven en `/planner`.

## Arquitectura

- Aplicar únicamente las migraciones remotas necesarias para inventario y planes de cocina semanal; no empujar el resto de migraciones pendientes.
- Mantener `fridgeInventoryService` y reforzar la validación de cantidad antes de enviar.
- Sustituir el botón de cámara por `navigator.mediaDevices.getUserMedia` con cámara trasera preferida.
- Detener todas las pistas al cerrar, capturar o desmontar el componente.
- Mantener “Elegir foto” como acción independiente y explícita.
- Convertir `BatchCookingPage` en un panel interno del Planner.
- Añadir dos vistas accesibles en `/planner`: “Calendario” y “Cocina semanal”.
- Redirigir el enlace antiguo `/batch-cooking` a `/planner?view=cooking`; retirar el acceso del menú y la tarjeta duplicada de inicio.
- Conservar servicios, APIs y registros `batch_cooking_plans` para no perder planes existentes.

## Contratos y datos

- No cambian los payloads de `fridgeInventoryService`, `batchCookingService` ni `mealPlanService`.
- Las políticas RLS del inventario siguen limitando cada fila a `auth.uid()`.
- Los planes de cocina semanal continúan usando el backend con service role, comprobación Premium y propiedad del usuario.
- El redirect mantiene compatibilidad con enlaces antiguos sin conservar un modo separado.

## Diseño visual

No se crea un lenguaje visual nuevo. Se reutilizan:

- `docs/fridge-inventory-preview.png` para inventario y cámara.
- `docs/meal-planner-premium-ux-spec.md` para Planner.
- `docs/batch-cooking-preview.png` para el contenido que se integra como pestaña.

Cambios visibles mínimos:

- Visor de cámara inline con botones Capturar y Cerrar.
- Selector compacto y accesible para generar desayuno, almuerzo, cena o postre desde el inventario.
- Pestañas Calendario/Cocina semanal bajo la cabecera del Planner.
- Eliminación del acceso Batch Cooking en navegación e inicio.

## Pruebas

- Unitarias para disponibilidad y cierre de cámara.
- Validación de cantidades manuales.
- Router antiguo redirige a la pestaña integrada.
- Menú sin destino Batch Cooking.
- Planner renderiza ambas vistas.
- Verificación remota de tablas, RLS y función de consumo.
- Typecheck, tests, lint, build y `vercel build`.
