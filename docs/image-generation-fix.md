# Generaci?n de im?genes: configuraci?n y verificaci?n

## Arquitectura y dise?o

Se mantienen React/Vite, Supabase Auth/Storage, la navegaci?n y el preview visual ya revisado. Portadas, referencias de pasos y reemplazos de pictogramas comparten lib/image-service.ts. Las claves permanecen en servidor. No se modifican tablas, RLS ni la habilitaci?n de ARASAAC.

## Diagn?stico real de producci?n

Los logs del despliegue dpl_GwahS6TgwMYRPGkak6ZDHvwiY3Eo, del 23 de septiembre de 2026, muestran Recraft con Bad Request y el fallback stabilityai/stable-diffusion-xl-base-1.0 con Model not found. Ese despliegue no conten?a los cambios locales posteriores a Gemini. Los modelos se contrastaron con el cat?logo p?blico de Vercel, que devolvi? HTTP 200.

## Proveedor elegido

1. Vercel AI Gateway: bfl/flux-2-klein-4b.
2. Si el modelo falla temporalmente: bfl/flux-2-flex, tambi?n en Vercel.

Ambos usan generateImage e imageModel; se pide una imagen y relaci?n 16:9 para portada, 1:1 para paso/pictograma. Se omiten dimensiones arbitrarias. Se fija la selecci?n en c?digo para evitar que variables antiguas restauren modelos incompatibles. GEMINI_IMAGE_MODEL y AI_GATEWAY_IMAGE_MODEL no intervienen en este servicio.

El presupuesto total es de 50 segundos. No se encadenan intentos cuando faltan credenciales, saldo o existe un l?mite compartido. Los endpoints distinguen IMAGE_PROVIDER_AUTH, IMAGE_PROVIDER_CREDITS, IMAGE_PROVIDER_RATE_LIMITED, IMAGE_PROVIDER_TIMEOUT e IMAGE_GENERATION_FAILED, sin devolver cuerpos privados del proveedor.

## Credenciales y verificaci?n

AI_GATEWAY_API_KEY (o alias existente) en el servidor, o un OIDC v?lido de Vercel. No usar prefijo VITE_ para esta clave. La sesi?n del CLI de Vercel no equivale por s? misma a una credencial de AI Gateway.

Ejecutar npm run verify:images -- --all con una clave v?lida genera portada, paso y pictograma, comprueba sus cabeceras binarias y guarda los archivos en .vercel/verified-images (ignorado por Git). El informe contiene modelo, tama?o, tiempo y SHA-256, sin claves ni base64.

41 pruebas espec?ficas y tipos de backend aprobados. La primera comprobaci?n real local devolvi? IMAGE_PROVIDER_AUTH; se espera la clave que est? configurando el usuario. No declarar generaci?n real ni publicaci?n correctas hasta comprobarlas.

Fuentes oficiales: https://ai-gateway.vercel.sh/v1/models y https://vercel.com/docs/ai-gateway/getting-started/image .

## Búsqueda parcial de pictogramas

Se busca el nombre completo y, si no hay coincidencias, el ingrediente principal y las palabras útiles (máximo seis consultas, alternativas después del principal). Se priorizan frases completas y coincidencias culinarias, ignorando conectores, tildes y diferencias de plural. Se conserva el nombre original como etiqueta.

ARASAAC devuelve HTTP 404 con [] cuando no hay resultados: se trata como búsqueda vacía, no como error de proveedor. Verificación real: «mantequilla (o grasa)» resolvió el pictograma de mantequilla 2461, sin generar con IA. 34 pruebas de búsqueda y consumidores aprobadas. Cambio local pendiente de despliegue.
