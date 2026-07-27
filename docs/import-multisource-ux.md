# Importación multifuente: diseño visual

Preview aprobado como guía: `docs/import-multisource-preview.png`.

## Concepto

Una bandeja de entrada culinaria: el usuario reconoce primero la fuente, aporta un enlace o archivo y obtiene un borrador verificable. La pantalla evita prometer acceso a contenido privado y mantiene la acción principal única.

## Sistema visual

- Fondo cálido `#fcfaf8`, naranja llama `#f05a19`, verde hierba `#30a661`.
- Tipografía editorial solo en el título; tipografía sans en controles y ayudas.
- Cuatro indicadores de fuente: YouTube, Instagram, Facebook y PDF.
- Área de archivo compartida para foto y PDF, con tipo y límite visibles.
- Aviso de privacidad y revisión junto al CTA.
- Barra inferior de cinco destinos con Importar resaltado cuando `/import` está activo.

## Estados

- Vacío: fuentes compatibles, campo de URL/texto y selector de archivo.
- Archivo seleccionado: icono y nombre del PDF o miniatura de la imagen, con acción de quitar.
- Carga: CTA bloqueado con indicador de progreso.
- Error: mensaje específico para archivo inválido, publicación privada o contenido insuficiente.
- Éxito: borrador con ingredientes y pasos detectados; se mantiene la revisión editable existente.

## Responsive y accesibilidad

- En móvil, las fuentes forman una cuadrícula compacta y los cinco destinos inferiores reparten el ancho.
- En escritorio, introducción y formulario permanecen en dos columnas.
- Todos los controles tienen etiqueta accesible, foco visible y texto además de color/icono.
- Las áreas táctiles principales conservan al menos 44 px de altura.
