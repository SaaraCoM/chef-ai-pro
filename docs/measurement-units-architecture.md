# Preferencia de medidas en recetas

## Objetivo y alcance

Permitir elegir las unidades de los ingredientes antes de generar una receta, tanto en `/generate` como en `/fridge`. La aplicación sigue siendo web React/TypeScript y conserva el backend de Vercel y la generación mediante IA existentes.

## Arquitectura y contrato

- `MeasurementUnit` es un valor de dominio compartido y validado: `grams`, `us_ounces`, `imperial_ounces`, `pounds`, `cups` o `tablespoons`.
- El formulario clásico y la nevera envían `measurementUnit` dentro de `RecipeRequest`.
- Las peticiones antiguas continúan siendo válidas y usan `grams` por defecto.
- El backend sanea el valor, lo incorpora a la clave de caché y añade al prompt una regla de unidades inequívoca.
- No se necesita migración ni persistencia: la preferencia se aplica a cada generación.

## Estructura y navegación

- Modelo compartido: `src/models/measurementUnit.ts`.
- Control reutilizable: `src/components/MeasurementUnitSelector.tsx`.
- Consumidores: `RecipeGeneratorPage` y `FridgePage`.
- Contrato servidor: `api/generate-recipe.ts`.

El control se sitúa junto a las raciones y antes de generar. Usa un `RadioGroup` con etiquetas asociadas, foco visible y áreas táctiles de al menos 44 px. En móvil usa dos columnas; en espacios estrechos puede replegarse sin desbordamiento.

## Riesgos y mitigaciones

- **Unidades incoherentes de la IA:** el prompt distingue onza estadounidense de onza imperial y prohíbe mezclar sistemas, salvo ingredientes contables expresados como unidades.
- **Caché incorrecta:** `measurementUnit` forma parte de las claves de deduplicación de cliente y servidor.
- **Clientes antiguos:** el valor por defecto es gramos.
- **Texto internacionalizado:** las etiquetas se muestran en español o inglés con el helper de traducción existente.

## Despliegue y seguridad

No hay secretos, nuevas APIs externas ni cambios de permisos. El despliegue continúa en Vercel; la validación por lista cerrada impide inyectar texto arbitrario en el prompt.
