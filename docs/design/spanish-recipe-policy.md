# Recetas en español y cuota común

## 1. Arquitectura

Objetivo: entregar recetas en español y aplicar 10 entregas al día por usuario autenticado, compartidas entre generación e importación. Plataforma web responsive; se conservan React, TypeScript, Vite, Supabase y Vercel. No se añade aplicación nativa.

Dominio: usuario, receta, consumo diario y referencia visual. Se mantiene `usage_limits`, con unicidad `(user_id, date)`, lectura propia mediante RLS y escritura exclusivamente desde servidor. Una RPC comprueba el consumo y otra lo incrementa condicionalmente, bajo bloqueo de fila, antes de entregar cada resultado. Las peticiones que fallen antes de producir una receta no consumen. Las entregas desde caché sí consumen. Día natural UTC, coherente con el almacenamiento existente. Ningún plan ni rol omite la cuota.

Servicios: API Vercel y fallback Edge comparten la política SQL; los proveedores de IA conservan el contrato JSON de Recipe. La interfaz presenta secciones, ingredientes y pasos. ARASAAC y Pexels permanecen detrás de la API autenticada existente. El marcador textual API_IMAGE requiere un parser explícito: nunca se interpreta como URL.

Carpetas: política en `server/` y `supabase/functions/_shared/`, migración en `supabase/migrations/`, presentación en componentes existentes de `src/features/`. Navegación y autenticación Supabase existentes. Despliegue: primero migración, después funciones Edge y aplicación Vercel. Ante error de cuota se bloquea la entrega; nunca se presupone consumo cero.

Riesgos: proveedores externos no disponibles, configuración visual ausente, resultados en idioma incorrecto pese al prompt y peticiones simultáneas. La comprobación final atómica evita entregar más de diez recetas aunque se ejecute IA concurrentemente. No se promete disponibilidad absoluta de terceros.

## 2. Diseño

Concepto: cocina guiada. Se conserva el lienzo cálido #fcfaf8, texto #261c17, tarjetas blancas, acento naranja y tipografías Playfair Display/Nunito Sans. El contador común muestra `Recetas de hoy · 7 / 10`; al agotarse, explica que se puede volver mañana, sin venta de una ampliación.

Ingredientes y acciones tienen etiqueta textual aunque falte una imagen. Carga con `role=status`; error con reintento; vacío con instrucción escrita; éxito con pictograma o foto y atribución. Dos columnas móviles y cuatro en escritorio para pictogramas, controles de al menos 44 px, foco visible y movimiento reducido. Los comandos técnicos no aparecen como controles del producto.

La preview es conceptual; no es evidencia de una sesión real ni de disponibilidad de las APIs.
