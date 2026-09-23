# ImÃ¡genes de cocina: reparaciÃ³n

## 1. Arquitectura

Web React/Vite/TypeScript, adaptable a mÃ³vil y escritorio. Se conserva la navegaciÃ³n de recetas y cocinar, Supabase Auth/Storage y Vercel Functions. No se aÃ±aden plataformas nativas ni tablas.

`RecipeStep.imageUrl` conserva la referencia fotogrÃ¡fica; `RecipeStep.visuals` conserva los pictogramas. `recipeImageService` llama al endpoint autenticado de imÃ¡genes; `stepVisualService` llama a `api/context?operation=step-visuals`. Ambos resuelven IA mediante `lib/image-service.ts`, exclusivamente en servidor. Se mantienen autenticaciÃ³n, lÃ­mites por usuario y polÃ­ticas de Storage.

El servidor consulta ARASAAC solo cuando estÃ¡ habilitado explÃ­citamente. Ausencia, ambigÃ¼edad o fallo del catÃ¡logo llevan al generador de pictogramas. Los errores de generaciÃ³n se propagan para permitir reintentos, sin guardar un Ã©xito vacÃ­o. El cachÃ© acotado y la deduplicaciÃ³n evitan repetir generaciones del mismo concepto en una instancia.

Riesgos: credenciales/modelos remotos, latencia, lÃ­mites del proveedor y tamaÃ±o de imÃ¡genes. Presupuesto de generaciÃ³n de 50 segundos con fallback, peticiÃ³n cliente de 60 segundos y funciÃ³n Vercel de 60 segundos. Los parÃ¡metros de tamaÃ±o y tiempo se validan. No se cambia la habilitaciÃ³n ni la licencia de ARASAAC.

## 2. DiseÃ±o

Preview conceptual entregado como imagen antes del desarrollo. Se mantienen fondo crema, texto piedra, tipografÃ­a existente y controles terracota. Foto IA, Pictogramas y Texto comparten la tarjeta actual. La foto se muestra completa; los pictogramas conservan sus etiquetas y crÃ©ditos reales. La IA no se atribuye a ARASAAC.

Estados: generaciÃ³n, referencia disponible, error con reintento y texto alternativo. Controles de 48 px, selecciÃ³n accesible mediante aria-pressed, foco visible y animaciÃ³n reducida. Rejilla de dos columnas en mÃ³vil y cuatro en pantallas amplias.

## 3. Desarrollo y configuraciÃ³n

- Modelos predeterminados comprobados en el catÃ¡logo pÃºblico: `recraft/recraft-v4.1-utility`, fallback `bfl/flux-2-klein-4b`.
- Variables opcionales: `AI_GATEWAY_IMAGE_MODEL`, `AI_GATEWAY_FALLBACK_IMAGE_MODEL`.
- AutenticaciÃ³n del servidor: `AI_GATEWAY_API_KEY` o OIDC vÃ¡lido de Vercel. Nunca `VITE_` para secretos.
- Se elimina el fallback cliente a la antigua Edge Function de Supabase: la recuperaciÃ³n de proveedor se realiza en el servidor Vercel.
- El modo cocinar conserva su controlador de generaciÃ³n/persistencia de fotos, sin segunda tarjeta ni peticiÃ³n duplicada.
- La ruta de fotos del servicio visual tambiÃ©n genera con IA, usando la instrucciÃ³n completa.

## 4. ValidaciÃ³n

Pruebas de proveedor: modelos, fallback, catÃ¡logo vacÃ­o/caÃ­do/desactivado, acciones sin conceptos reconocidos, deduplicaciÃ³n y reintento tras fallo. Pruebas de interfaz: solicitud de foto, controlador externo sin duplicado, error/reintento, atribuciÃ³n y modo texto.

Para verificar en producciÃ³n: entrar con cuenta normal, abrir una receta sin imÃ¡genes, entrar en cada paso, comprobar generaciÃ³n y persistencia, cambiar a pictogramas con un concepto ausente en ARASAAC y confirmar una imagen IA. Una peticiÃ³n fallida debe permitir reintento sin llamar a la antigua Edge Function ni pedir Premium.

La comprobaciÃ³n real local de IA queda bloqueada por credenciales vacÃ­as. El usuario confirma una clave configurada en Vercel; la sesiÃ³n CLI disponible no es vÃ¡lida para comprobarla ni desplegar.

Resultados locales: 29 pruebas especÃ­ficas aprobadas; E2E escritorio y mÃ³vil aprobados con servicios simulados, incluyendo navegaciÃ³n al segundo paso y reutilizaciÃ³n al volver. Build y tipos de backend correctos; lint sin errores y con seis avisos en KitchenStepIndicators. La suite general anterior a los cuatro tests adicionales del endpoint obtuvo 226 aprobados y cuatro fallos en PDF/navegaciÃ³n mÃ³vil. El chequeo frontend completo encuentra objetos antiguos sin `visuals` en tests, importaciÃ³n y onboarding.

EjecuciÃ³n E2E reproducible en PowerShell:
```powershell
$env:PLAYWRIGHT_BASE_URL='http://127.0.0.1:4173'
node --env-file=.env.local node_modules/@playwright/test/cli.js test e2e/cook-images.spec.ts --workers=1 --output=.tmp/cook-e2e
```

Referencia de integraciÃ³n: https://vercel.com/docs/ai-gateway/getting-started/image . Los identificadores predeterminados se contrastaron tambiÃ©n con el catÃ¡logo pÃºblico `https://ai-gateway.vercel.sh/v1/models`.

