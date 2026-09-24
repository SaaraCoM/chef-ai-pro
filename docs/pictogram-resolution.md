# Resolución de pictogramas

## Arquitectura
Web React/TypeScript existente, API Vercel autenticada con Supabase. El dominio
continúa siendo `VisualRequest -> StepVisual[]`, compartido por ingredientes,
pasos y PDF. La resolución vive en `server/stepVisuals.ts`; la generación usa
`lib/image-service.ts`, con credenciales exclusivamente en servidor.
No se requieren tablas, migraciones, navegación ni servicios nuevos.

Orden: etiqueta exacta en ARASAAC, generalización culinaria explícita, sinónimos
visuales y finalmente IA. Nunca dividir un compuesto en palabras arbitrarias.
Las equivalencias son representaciones visuales, no sustituciones de ingredientes.
Conservar la etiqueta solicitada incluso cuando el dibujo sea más general.

Riesgos: ambigüedad del catálogo, latencia y fallos de proveedores. Mantener
validación de respuestas, límites, caché acotada y errores reintentables existentes.
Despliegue mediante el proyecto Vercel actual; sin cambios de configuración.

## Diseño previo
Preview esquemático: `pictogram-resolution-preview.svg`. Se conserva la interfaz
actual: fondo crema #fffcf7, tarjetas blancas, texto oscuro y selección #a63a1c,
tipografía heredada. Dos columnas en móvil y cuatro desde sm; imagen centrada
y etiqueta visible. Cargando, vacío y error conservan texto; error permite
reintentar. Éxito muestra pictograma y atribución o indicación de IA.
Etiquetas accesibles, controles de teclado y foco existentes. El sobre para
«claraval» es una indicación explícita del usuario, no una equivalencia inferida.

## Validación prevista
Probar prioridad exacta/generalización/sinónimo, rechazo de fragmentos erróneos,
generación final y prompt de claraval; ejecutar tests del proveedor, consumidor
y exportación PDF, tipos API, lint y build.
