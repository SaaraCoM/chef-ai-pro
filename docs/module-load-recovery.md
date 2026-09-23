# Recuperación de módulos de páginas

## Diagnóstico y estructura

El 23-09-2026 los dos módulos de la captura respondían con 200 y JavaScript.
Sin embargo, `/assets/module-does-not-exist.js` devolvía 200, `text/html` y
`Cache-Control: public, max-age=31536000, immutable` en producción.
El service worker también sustituía cualquier petición fallida por HTML.
La captura no permite distinguir entre un fallo temporal de red y una referencia
a un despliegue antiguo; ambos caminos necesitan protección.

Se conserva la aplicación web React/TypeScript/Vite, React Router, Supabase y
Vercel. No hay cambios en dominio, tablas, autenticación ni servicios externos.
La entrega de archivos se corrige en `vercel.json` y `public/sw.js`; la recuperación
de errores de React se incorpora en `src/components/PageErrorBoundary.tsx`,
cargada de forma estática desde `src/main.tsx`.

## Diseño

Preview: [module-load-error.svg](previews/module-load-error.svg).
Se reutilizan Nunito/Nunito Sans, los colores de la aplicación y una tarjeta
fluida con ancho máximo. La carga conserva `LoadingView`; un fallo muestra
explicación y botón de recarga; al recuperarse aparece la ruta solicitada.
El estado vacío sigue siendo responsabilidad de cada página.
El error tiene título, idioma español, aviso semántico y botón nativo con foco
visible. No hay recargas automáticas ni dependencias nuevas.

## Cambios

- Excluir API, assets y rutas de archivos del fallback de la SPA.
- Evitar almacenar HTML de las rutas de navegación.
- Reservar el fallback HTML offline del service worker a navegaciones.
- No interceptar API, otros orígenes ni métodos distintos de GET.
- Migrar la caché de shell a v4, eliminando solo shells antiguos de NotCooked.
- Mostrar recuperación cuando falla una importación diferida de React.

## Validación local

- Build correcto; lint sin errores, con seis avisos en KitchenStepIndicators.
- 21 tests específicos correctos: worker, reglas de rutas y error boundary.
- Dos E2E correctos en Chromium de escritorio y móvil: módulo ausente,
  mensaje visible, foco por teclado, ausencia de desbordamiento y recuperación.
- Suite general: 216 tests correctos y cuatro fallidos en archivos ajenos al cambio.
- TypeScript de frontend sigue fallando por propiedades `visuals` ausentes en
  importación, tutorial y fixtures existentes.

E2E reproducible en PowerShell (valores ficticios solo para este test local):

```powershell
$env:PLAYWRIGHT_BASE_URL='http://127.0.0.1:4173'
$env:VITE_SUPABASE_URL='https://supabase.test'
$env:VITE_SUPABASE_PUBLISHABLE_KEY='local-test-placeholder'
npx.cmd playwright test e2e/module-recovery.spec.ts --output .tmp/module-recovery
```

Estas pruebas no validan Supabase ni el enrutamiento real de Vercel. El test de
reglas comprueba las expresiones localmente. Tras desplegar, comprobar que un
asset inexistente devuelve 404, que los módulos existentes devuelven JavaScript,
que `/saved` devuelve HTML sin caché y que se activa `notcooked-shell-v4`.
Las pestañas con código anterior necesitan recargarse para recibir el arreglo.
El fallback offline conserva el shell, pero no garantiza páginas offline cuyos
módulos no estén disponibles. No se ha desplegado este cambio.

Referencias: [Vite: errores de carga](https://vite.dev/guide/build.html#load-error-handling)
y [configuración de Vercel](https://vercel.com/docs/project-configuration/vercel-json).
