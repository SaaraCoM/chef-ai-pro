# UX de la nevera inteligente

![Preview móvil](./fridge-inventory-preview.png)

## Concepto visual

La pantalla se comporta como una bandeja de cocina: primero captura, después
revisa y finalmente guarda. La fotografía no sobrescribe datos de forma
silenciosa. El naranja identifica la acción actual y el verde confirma
ingredientes detectados o guardados.

## Sistema aplicado

- Fondo `#fcfaf8`, texto `#261c17`, superficie blanca y borde `#e7e0da`.
- Acción principal y ruta activa `#f05a19`.
- Confirmación y disponibilidad `#30a661`.
- Playfair Display solo para el título; Nunito Sans en controles y datos.
- Controles táctiles de al menos 44 px y foco visible.

## Estados

- **Carga inicial:** filas esqueleto para inventario.
- **Vacío:** explicación breve y acciones para foto o alta manual.
- **Analizando:** panel de progreso con foto y mensaje explícito.
- **Revisión:** filas editables de nombre, cantidad y unidad; ninguna se guarda
  hasta confirmar.
- **Error:** mensaje concreto y opción de reintentar o añadir manualmente.
- **Éxito:** inventario actualizado y confirmación no basada solo en color.

## Responsive y navegación

- Móvil: una columna, acciones a ancho completo y barra inferior fija de cuatro
  destinos.
- Tablet/escritorio: inventario y vista de nevera en dos columnas; la revisión
  conserva un ancho legible.
- Los textos admiten expansión de traducciones y las etiquetas no dependen de
  iconos sin nombre accesible.
