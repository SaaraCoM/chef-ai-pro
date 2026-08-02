# Diseño de selección de medidas

La selección mantiene la estética cálida de NotCooked: fondo neutro, naranja como acento, tipografía oscura y tarjetas redondeadas. Se presenta como un grupo compacto titulado “Medidas de la receta”, inmediatamente después de las raciones.

Opciones: gramos, onzas estadounidenses, onzas imperiales/europeas, libras, tazas y cucharadas. Gramos aparece seleccionado por defecto para conservar el comportamiento previo. El estado activo combina borde, fondo y control marcado; no depende únicamente del color.

Estados previstos:

- Normal: todas las opciones disponibles y una marcada.
- Foco: anillo visible mediante teclado.
- Cargando: el formulario conserva la selección mientras se desactiva el botón de generar.
- Error de generación: la selección permanece para poder reintentar.

Preview: `docs/measurement-units-preview.png`.
