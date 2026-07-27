# Consolidación de funciones para Vercel Hobby

## Restricción

Vercel crea una función independiente por cada archivo TypeScript situado directamente bajo `api/`. El proyecto tiene 13 entradas y el plan Hobby admite 12, por lo que el despliegue falla antes de ejecutar el build de la aplicación.

## Decisión

Consolidar las dos funciones incorporadas por las mejoras recientes dentro de la función existente `api/import-recipe.ts`:

- `/api/analyze-fridge`
- `/api/import-instagram-reel`

Sus implementaciones se moverán a `server/api/`, donde Vercel las incluirá como módulos internos pero no las contará como funciones independientes. Dos rewrites conservarán exactamente las URLs públicas actuales y añadirán un discriminador interno:

| URL pública conservada | Función desplegada | Operación interna |
| --- | --- | --- |
| `/api/analyze-fridge` | `/api/import-recipe` | `analyze-fridge` |
| `/api/import-instagram-reel` | `/api/import-recipe` | `instagram-reel` |
| `/api/import-recipe` | `/api/import-recipe` | importación general |

El recuento baja de 13 a 11 funciones, dejando una entrada libre antes del límite de 12.

## Contratos

No cambian:

- Métodos HTTP.
- URLs consumidas por el frontend.
- Autenticación Bearer.
- Cuerpos JSON.
- Códigos HTTP.
- Formatos de éxito y error.
- Límites de duración: las tres operaciones compartirán `maxDuration: 60`.

Cada handler mantiene su propio control CORS, autenticación, rate limit y validación.

## Impacto visual

No hay cambios de interfaz. Los previews existentes de nevera e importación siguen representando el resultado final:

- `docs/fridge-inventory-preview.png`
- `docs/import-multisource-preview.png`

## Riesgos y mitigaciones

- **Router incorrecto:** tests unitarios validarán el discriminador y el fallback a importación general.
- **Rewrite absorbido por la SPA:** los rewrites de API se declararán antes del catch-all de `index.html`.
- **Contrato roto:** los servicios de cliente conservarán sus URLs sin modificaciones.
- **Bundle mayor:** los módulos consolidados ya comparten dependencias con `import-recipe`; el límite de Vercel es muy superior al tamaño actual.

## Validación

1. Comprobar que solo quedan 11 archivos de función en `api/`.
2. Validar `vercel.json`.
3. Ejecutar typecheck, tests, lint y build.
4. Si hay sesión Vercel disponible, ejecutar `vercel build` para verificar el empaquetado real.
