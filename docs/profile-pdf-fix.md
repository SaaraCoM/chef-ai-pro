# Perfil y PDF con pictogramas

## 1. Estructura y alcance

- Objetivo: recuperar el acceso al perfil y exportar los apoyos visuales de ingredientes y pasos.
- Ampliación solicitada: reparar el fallo de generación. Los logs del despliegue `dpl_C66wWCVX6X1teNwZeQQY4G2hZZRT` muestran `ERR_MODULE_NOT_FOUND` para `supabase/functions/_shared/recipeQuota.ts`, importado desde `server/recipeQuota.js`. Usar extensión `.js` en el import de Node; Deno conserva `.ts`.
- Perfil ausente: recuperar con la sesión del usuario, validar su identidad con `getUser`, insertar con `ignoreDuplicates` y valores sin privilegios. Mostrar error/reintento en lugar de un perfil ficticio o carga indefinida. No relajar RLS.
- Plataforma: web responsive existente; React, TypeScript, Vite, Tailwind, Zustand, Supabase y jsPDF.
- Navegación: conservar `/profile`, protegida por la sesión; añadir enlace visible en la cabecera para anchuras inferiores a 1024 px. La barra lateral conserva su enlace.
- Dominio y datos: conservar `UserPreferences`, `Recipe` y `VisualElement`. Los pictogramas de ingredientes se preparan en memoria para el PDF, sin migraciones ni cambios de datos persistidos.
- Servicios: `recipeVisualPersistenceService` resuelve apoyos mediante el contrato autenticado existente de `stepVisualService`; `pdfService` prepara y embebe imágenes para descarga y compartir; `PdfExportButton` comunica el progreso y los avisos.
- Preferencias: usar `resolveVisualMode`, igual que el resto de la aplicación. El modo automático con diversidad funcional y la selección explícita de pictogramas deben producir un PDF con apoyos. Respetar texto/fotos explícitos.
- Riesgos: respuestas sin imágenes, errores HTTP, imágenes corruptas o lentas y saltos de página. Conservar texto, limitar esperas y avisar de apoyos incompletos.
- Autenticación y despliegue: mantener Supabase y Vercel actuales; no modificar RLS ni credenciales ni desplegar como parte de esta corrección.

## 2. Diseño previo

- Concepto: continuar el diseño actual, con acceso directo «Perfil» junto al logotipo y apoyos junto al contenido correspondiente del PDF.
- Paleta: fondo cálido `hsl(42 17% 97%)`, tarjetas blancas, texto oscuro `hsl(24 16% 12%)`; usar los tokens actuales para bordes y foco.
- Tipografía: Nunito/Nunito Sans en web y Helvetica en PDF. Texto del cuerpo del PDF accesible a 14 pt, mayor interlineado y etiquetas junto a las imágenes.
- Componentes: enlace con icono y texto, objetivo táctil mínimo de 44 px, botones de exportación existentes y pictogramas con créditos.
- Estados: botones deshabilitados mientras se carga el perfil o se genera el PDF; indicador de progreso; aviso cuando no se encuentra o falla un pictograma; mensaje de error de exportación y confirmación de descarga.
- Responsive: enlace visible en móvil/tablet, barra lateral con desplazamiento en pantallas bajas; filas de botones con ajuste de línea.
- Accesibilidad: nombres visibles, foco de teclado, texto alternativo descriptivo trasladado a etiquetas del PDF, sin transmitir información exclusivamente mediante imágenes.
- Vista previa: `docs/profile-pdf-preview.png` (esquema previo; los dibujos son marcadores ilustrativos, no recursos ARASAAC reales).

## 3. Desarrollo

Cambios acotados a navegación, preparación de apoyos y exportación; reutilizar los contratos existentes y evitar nuevas dependencias.

## 4. Validación prevista

- Tests unitarios de resolución de ingredientes/pasos, reutilización de apoyos existentes y degradación ante errores.
- Tests de integración de generación de PDF real: imágenes embebidas, créditos, paginación y aviso de imágenes ausentes.
- Pruebas del botón con preferencias automáticas/expresas y perfil pendiente.
- E2E local con respuestas controladas de Supabase/ARASAAC: navegación a perfil, edición/guardado, descarga PDF, móvil/tablet/escritorio y ausencia de desbordamiento horizontal.
- Typecheck, lint y build; distinguir pruebas controladas de verificación con una cuenta real.
