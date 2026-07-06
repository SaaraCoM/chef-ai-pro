# NotCooked Meal Planner — especificación UX/UI premium

Estado: diseño listo para revisión antes de desarrollo  
Alcance: web responsive actual, preparada para compartir lógica con iOS/Android  
Base inspeccionada: React 18 + Vite + TypeScript + Tailwind 3 + Radix/shadcn + Framer Motion + Supabase

## 1. Decisión de producto

El Meal Planner deja de ser únicamente un calendario de recetas guardadas y pasa a ser un asistente guiado que crea una propuesta semanal a partir de siete decisiones comprensibles. El usuario conserva el control: puede revisar, volver atrás, editar cualquier elección y confirmar antes de generar.

Principios:

1. Una decisión principal por pantalla.
2. Seleccionar debe resultar más fácil que escribir.
3. Las estimaciones se etiquetan siempre como aproximadas.
4. Las alergias y restricciones nunca se gamifican ni se minimizan.
5. La animación confirma causalidad; no retrasa tareas.
6. El resultado generado sigue siendo editable en el calendario existente.

Métricas propuestas: finalización del asistente, tiempo hasta generar, abandono por paso, correcciones posteriores, planes guardados y listas de compra creadas.

## 2. Arquitectura del flujo

```text
/planner
  ├─ sin configuración → /planner/setup/store
  ├─ configuración incompleta → reanudar último paso
  └─ configuración completa → planner semanal existente

Setup
  Store → Budget → Goal → Avoid → People → Meals → Appliances → Review
                                                                  ├─ Edit step
                                                                  └─ Generate
                                                                       ├─ Loading
                                                                       ├─ Success → Week editor
                                                                       └─ Recoverable error
```

La navegación mantiene una sola ruta pública de producto (`/planner`) y representa el paso mediante subrutas o estado de máquina. Se recomienda subruta para permitir recarga y deep-link sin perder el progreso. Nunca se avanza si la elección obligatoria del paso actual es inválida.

Persistencia:

- Borrador local inmediato, versionado, en `localStorage` para recuperación.
- Sincronización de preferencias reutilizables con el perfil tras consentimiento.
- Persistencia del plan final mediante el servicio existente de semanas.
- No guardar alergias nuevas globalmente sin un consentimiento explícito.

## 3. Modelo de dominio y datos

Contextos:

- `PlannerSetup`: borrador, validación, navegación y estimaciones.
- `UserPreferences`: dieta, intolerancias, herramientas y presupuesto persistente.
- `MealPlan`: semana, días, franjas y recetas; ya existe.
- `MealGeneration`: solicitud, progreso, resultado y errores.
- `Shopping`: lista derivada del plan; ya existe.

Entidades y valores:

```ts
type PlannerStep =
  | "store" | "budget" | "goal" | "avoid"
  | "people" | "meals" | "appliances" | "review";

type MealMoment = "breakfast" | "brunch" | "lunch" | "snack" | "dinner";

interface PlannerSetupDraft {
  version: 1;
  step: PlannerStep;
  store: { id: string; customName?: string } | null;
  weeklyBudgetCents: number | null;
  goals: string[];
  avoidedIngredients: Array<{ id: string; label: string; kind: "allergen" | "preference" }>;
  people: number;
  mealMoments: MealMoment[];
  appliances: string[];
  locale: string;
  updatedAt: string;
}

interface PlannerEstimate {
  recipeCountRange: [number, number];
  mealCount: number;
  estimatedDailyCostCents: number;
  estimatedWeeklyMinutes: number;
  estimatedSavingsCents?: number;
  confidence: "low" | "medium" | "high";
  assumptions: string[];
}
```

Estructuras: `Set<string>` en UI para selecciones únicas y rápidas; arrays serializables en contratos; `Record<ISODate, MealDay>` se conserva para compatibilidad. Complejidad esperada O(1) para alternar chips y O(n) para renderizar opciones, con n pequeño.

Invariantes:

- Presupuesto: 5–500 € por semana.
- Personas: 1–20.
- Al menos una franja de comida.
- `allergen` y `preference` son categorías distintas.
- Una estimación nunca se presenta como precio garantizado.
- Un plan generado no sobrescribe una semana existente sin confirmación.

## 4. Estructura de código propuesta

```text
src/features/meal-planner/
  MealPlannerPage.tsx                 # orquestación: setup o calendario
  setup/
    PlannerSetupPage.tsx
    plannerSetupMachine.ts            # reducer/estado y transiciones
    plannerSetupSchema.ts             # Zod
    plannerSetupStore.ts              # borrador y persistencia
    PlannerSetupLayout.tsx
    PlannerProgress.tsx
    steps/
      StoreStep.tsx
      BudgetStep.tsx
      GoalStep.tsx
      AvoidIngredientsStep.tsx
      PeopleStep.tsx
      MealsStep.tsx
      AppliancesStep.tsx
      ReviewStep.tsx
    components/
      ChoiceCard.tsx
      ChoiceChip.tsx
      EstimateRail.tsx
      CharacterParty.tsx
      DayPreview.tsx
      GenerationStage.tsx
    data/
      stores.ts
      goals.ts
      ingredients.ts
      appliances.ts
    types.ts
  services/
    plannerEstimateService.ts          # cálculo determinista local inicial
    mealPlanGenerationService.ts       # contrato con backend real
```

No se recomienda Three.js en la primera versión: incrementa peso, consumo y superficie de fallo. El efecto de profundidad se consigue con CSS 3D, Motion y assets WebP/Rive. Three.js o Spline queda como mejora cargada bajo demanda para el loader, nunca como dependencia del flujo.

## 5. Wireframes y diseño por pantalla

### Marco común

Desktop: rail de progreso vertical a la izquierda (220 px), escenario central de 720–880 px y panel de impacto a la derecha (260 px). Móvil: barra superior compacta, contenido a una columna y CTA sticky sobre safe area. El CTA secundario “Atrás” no compite visualmente con “Continuar”.

Cada pantalla incluye `h1`, texto de ayuda de máximo dos líneas, grupo de selección semántico, feedback en vivo, navegación y anuncio accesible del progreso.

### Paso 1 — Tu tienda habitual

- Título: “¿Dónde llenas la cesta?”
- Subtítulo: “Adaptaremos formatos, marcas y precios aproximados.”
- Rejilla de tarjetas 2×N con marca tipográfica, color de acento controlado y una ilustración de cesta; no usar logos no autorizados.
- Selección única. La tarjeta asciende 4 px, el borde cambia a naranja y aparece un check dibujado en 220 ms.
- “Otra tienda” abre un campo progresivo, no un modal.
- CTA: “Usar esta tienda”. Secundario: “Decidir después”.

### Paso 2 — Presupuesto

- Título: “Marca el ritmo de tu semana”
- Selector visual de cinco estaciones (€30, €50, €75, €100, €150) conectado por una pista.
- Teclado: flechas cambian estación; Home/End van a extremos.
- Panel lateral actualiza comidas, recetas y calidad relativa con lenguaje no moralizante: “más variedad”, no “mejor alimentación”.
- Valor personalizado aparece mediante “Otro presupuesto”.
- La barra anima `scaleX`, nunca `width`, en 240 ms.

### Paso 3 — Estilo del plan

- Título: “¿Qué debe resolver este plan?”
- Selección principal única y hasta dos preferencias culinarias secundarias.
- Tarjetas editoriales, no una cuadrícula de doce clones: foco principal grande y carrusel de cocinas.
- Opciones médicas (“keto”, pérdida de peso) incorporan texto: “No sustituye consejo profesional”.
- Rotación 3D máxima 3°, desactivada con movimiento reducido.

### Paso 4 — Ingredientes a evitar

- Título: “¿Qué dejamos fuera?”
- Dos zonas claramente diferenciadas: “Alergias e intolerancias” y “No me gusta”.
- Chips con icono vectorial, texto y botón de eliminar accesible.
- Buscador con resultados por coincidencia y sinónimos; Enter crea un elemento personalizado solo tras confirmación.
- Al seleccionar un alérgeno se muestra feedback persistente: “Lo excluiremos del plan”.
- No se infiere seguridad de trazas ni contaminación cruzada.

### Paso 5 — Personas

- Título: “¿Cuántos se sientan a la mesa?”
- Personajes ilustrados que aparecen uno a uno hasta cuatro; para más, composición “4 + N”.
- Stepper accesible con botones −/+ y campo numérico visible al elegir “Otro”.
- El resumen recalcula raciones y coste estimado.

### Paso 6 — Momentos del día

- Título: “Construye tu día ideal”
- Línea temporal vertical en móvil y horizontal en desktop.
- Tarjetas activables para desayuno, brunch/almuerzo, comida, snack y cena.
- El resumen muestra 24h en miniatura, sin depender solo del color.
- Al menos una selección; feedback inline si se intenta continuar sin ninguna.

### Paso 7 — Tu cocina

- Título: “¿Con qué podemos cocinar?”
- Rejilla de electrodomésticos con ilustraciones coherentes; selección múltiple.
- “Solo básicos” selecciona sartén, olla y horno si corresponde.
- Estado activo con fondo suave, borde de 2 px, check y etiqueta “Disponible”.
- La ausencia de herramientas ajusta recetas, nunca bloquea el flujo.

### Revisión final

- Título: “Tu semana, lista para cobrar vida”
- Tarjeta premium dividida en “Tu contexto”, “Tu menú estimado” y “Cómo lo cocinaremos”.
- Cada bloque tiene acción “Editar” que vuelve al paso manteniendo datos.
- Datos: tienda, presupuesto, personas, objetivo, restricciones, herramientas, rango de recetas, ahorro estimado, minutos semanales y coste diario.
- CTA: “Generar mi plan semanal”. Secundario: “Guardar y salir”.

### Generación

- Duración objetivo real: no fingir 3–5 s. Si termina antes, transición inmediata; si tarda más, mostrar fases honestas.
- Fases: “Combinando preferencias”, “Equilibrando la semana”, “Preparando tu lista”.
- Escena: ingredientes orbitan una mesa-plato; la cámara es una ilusión 2.5D, no un bloqueo de interacción.
- A los 8 s aparece “Esto está tardando más de lo habitual”. A los 20 s, reintentar o volver a revisión.
- Éxito: mesa completa, check y transición al editor semanal.

## 6. Concepto visual: Mise en Place Vivo

La firma visual es una “mesa inteligente”: un anillo/plato central se va completando con cada decisión. El progreso no es una barra abstracta; es la preparación visible de una semana. Esta metáfora pertenece a cocina y diferencia el producto sin convertirlo en un juego infantil.

El glassmorphism se reserva al panel de impacto y al resumen. Las tarjetas de selección son opacas para conservar contraste y legibilidad. El neo-brutalismo aparece únicamente en pequeñas etiquetas de pasos y contadores con borde firme.

## 7. Sistema de diseño

### Color

Light:

| Token | Hex | Uso |
|---|---:|---|
| Canvas | `#F8F7F4` | fondo |
| Surface | `#FFFFFF` | superficies |
| Ink | `#201B18` | texto |
| Muted ink | `#655E59` | texto secundario |
| Ember | `#F15A29` | acción y selección |
| Ember dark | `#B93813` | hover con contraste |
| Garden | `#2F7D4A` | éxito |
| Line | `#D9D2CC` | bordes |
| Info | `#1769AA` | información |
| Danger | `#C9362B` | error |

Dark:

| Token | Hex |
|---|---:|
| Canvas | `#171311` |
| Surface | `#221C19` |
| Raised | `#2C2420` |
| Ink | `#FFF8F3` |
| Muted ink | `#C8BBB2` |
| Ember | `#FF7A45` |
| Garden | `#65C981` |
| Line | `#493B34` |

Gradientes: `Ember #FF7A45 → #E94318` solo en CTA y progreso; glass `rgba(255,255,255,.78)` con fallback opaco. Los colores corporativos de supermercados son acentos internos y nunca sustituyen el estado de selección.

### Tipografía

- Display y controles: `Nunito`, ya presente; 700 para títulos, 600 para controles.
- Cuerpo: `Nunito Sans`, ya presente; 400/600.
- Datos: `IBM Plex Mono` opcional y autocargada para precios/estimaciones; si no se añade, usar numerales tabulares de Nunito Sans.
- Escala: 48/56, 36/44, 28/36, 22/30, 18/26, 16/24, 14/20, 12/16.
- Longitud máxima: 58 caracteres en ayudas; 65ch en texto explicativo.

### Forma, espaciado y profundidad

- Radio: tarjetas 20 px, controles 12 px, chips pill. Regla documentada y constante.
- Espaciado base 4 px; ritmo principal 8/12/16/24/32/48/64.
- Sombras teñidas: `0 16px 40px rgba(72,38,24,.10)`.
- Touch targets mínimos 44×44 px.

### Iconos e ilustración

- Mantener `lucide-react`, ya instalado, con stroke 1.75; no mezclar familias.
- Variante filled solo para estados seleccionados generada desde assets propios, no alternar librerías.
- Ilustración: volumen 2.5D suave, contorno mínimo, iluminación superior izquierda, texturas mate y proporciones redondeadas.
- Personajes inclusivos, sin asociar tamaño corporal con dieta o salud.
- Assets de tiendas: usar marcas con permiso o wordmarks neutrales.

### Componentes

`PlannerShell`, `ProgressRail`, `ChoiceCard`, `BrandCard`, `BudgetTrack`, `EstimateRail`, `GoalCard`, `ChoiceChip`, `IngredientSearch`, `CharacterParty`, `MealTimeline`, `ApplianceCard`, `ReviewSection`, `GenerationStage`, `InlineNotice`, `SkeletonCard`, `ErrorRecovery`.

Estados de cada componente: default, hover, focus-visible, pressed, selected, disabled, loading, error. No usar hover como único indicador.

## 8. Motion y microinteracciones

| Evento | Duración | Curva | Resultado |
|---|---:|---|---|
| Hover tarjeta | 160 ms | `cubic-bezier(.2,.8,.2,1)` | y −2 px, sombra |
| Press | 90 ms | ease-out | escala .98 |
| Selección | 220 ms | spring 420/30 | borde + check |
| Cambio de paso | 320 ms | `.22,1,.36,1` | fade + x 16 px |
| Chip entra/sale | 180/140 ms | ease-out | opacity + scale .96 |
| Panel estimación | 240 ms | ease-out | números con crossfade |
| Éxito | 420 ms | spring | anillo + check |
| Error | 180 ms | ease-out | color; sin shake fuerte |

Implementación: Framer Motion existente para transiciones y layout; CSS para hover/pressed; Rive opcional para personaje y loader; Lottie solo para assets simples sin interacción. GSAP, Spline y Three.js no entran en MVP. Haptics únicamente en app nativa: `selection`, `success`, `warning`; nunca vibración web automática.

`prefers-reduced-motion`: reemplazar desplazamientos, órbitas y parallax por crossfades de 120–180 ms. `prefers-reduced-transparency`: superficies opacas.

## 9. Loading, vacío, error y éxito

- Loading inicial: skeleton que replica rail, título y tarjetas; sin spinner central genérico.
- Vacío de búsqueda: “No encontramos ese ingrediente. Añádelo con este nombre.”
- Sin recetas guardadas: ya no bloquea la generación; se ofrece crear un plan nuevo o usar recetas guardadas.
- Error de red: conserva borrador, describe lo ocurrido y ofrece reintentar.
- Sesión caducada: guarda localmente y redirige a login con retorno a `/planner`.
- Conflicto con semana existente: comparar y ofrecer reemplazar, combinar o cancelar.
- Éxito: confirmación breve y acceso inmediato al calendario; confetti máximo 900 ms y solo si no hay movimiento reducido.

## 10. Responsive

- 320–639: una columna, progreso “Paso X de 8”, CTA sticky, tarjetas full width.
- 640–1023: dos columnas de opciones, panel de impacto bajo el contenido.
- 1024–1439: rail + escenario; impacto contextual flotante.
- 1440+: tres columnas con escenario máximo de 880 px; no estirar tarjetas.
- Ultrawide: fondo ambiental usa el espacio sobrante; la línea de lectura permanece contenida.
- Orientación landscape móvil: CTA no tapa contenido y la altura usa `100dvh`.

## 11. Accesibilidad WCAG 2.2 AA

- Un `h1` por paso y regiones `main`, `nav` y `aside` etiquetadas.
- Selección única como radio group; múltiple como toggle buttons con `aria-pressed`.
- Progreso con texto visible y `aria-current="step"`.
- Focus visible de 2 px con offset; orden coincide con el visual.
- Mensajes dinámicos no críticos en `aria-live="polite"`; errores críticos en `role="alert"`.
- Contraste 4.5:1 para texto y 3:1 para texto grande/componentes.
- No depender de color, emoji, sonido, movimiento o 3D.
- Logos e ilustraciones decorativas con `alt=""`; contenido significativo con alternativa breve.
- Teclado completo, zoom 200 %, reflow a 320 CSS px y targets mínimos 44 px.
- Copia explícita para alergias y límites de estimaciones.

## 12. Servicios y contrato de generación

No existe en el código inspeccionado un endpoint verificado que genere el plan completo con estas preferencias. Debe añadirse un servicio encapsulado únicamente cuando exista contrato backend real.

Contrato propuesto, pendiente de implementación y verificación:

```ts
interface GenerateMealPlanRequest {
  weekStart: string;
  setup: PlannerSetupDraft;
  existingPlanMode: "replace" | "merge" | "reject";
}

interface GenerateMealPlanResult {
  plan: MealPlanData;
  estimate: PlannerEstimate;
  warnings: string[];
}
```

Errores: `VALIDATION`, `AUTH_REQUIRED`, `CONFLICT`, `RATE_LIMITED`, `TIMEOUT`, `UPSTREAM`, `UNKNOWN`. El frontend no muestra códigos; los convierte en acciones recuperables. Timeout de cliente sugerido: 30 s con `AbortController`.

## 13. Seguridad y privacidad

- RLS debe garantizar `user_id = auth.uid()` para perfiles y planes.
- Nunca usar `service_role_key` en frontend.
- Validación Zod en cliente y servidor.
- Restricciones dietéticas son datos sensibles de preferencia: minimizar, explicar finalidad y permitir borrar.
- Sanitizar nombres personalizados y limitar longitud/cantidad.
- Rate limit en generación y protección contra prompt injection al construir solicitudes AI.
- No enviar nombres de tienda o restricciones a terceros no declarados.

## 14. Estrategia de implementación

1. Añadir esquema, reducer y persistencia local sin tocar el calendario.
2. Construir shell, progreso y componentes accesibles.
3. Implementar pasos con datos estáticos locales y estimador determinista.
4. Integrar perfil de forma opt-in.
5. Definir y verificar backend antes de conectar generación.
6. Transformar resultado al `MealPlanData` existente y abrir el editor semanal.
7. Añadir motion progresivamente tras validar usabilidad sin animación.
8. Cargar assets avanzados bajo demanda y medir bundle/INP.

Presupuesto de rendimiento: JS adicional inicial < 70 KB gzip, asset principal < 180 KB, LCP < 2.5 s, INP < 200 ms y CLS < .1 en móvil medio. Rive/3D no debe estar en el chunk inicial.

## 15. Plan de pruebas

Unitarias:

- Esquema: límites, defaults, duplicados y migración de borrador.
- Reducer: avanzar, volver, saltar opcional, editar desde review.
- Estimador: presupuesto/personas/franjas y redondeos.
- Transformación de resultado a `MealPlanData`.

Integración:

- Recuperar borrador tras reload.
- Sincronizar perfil solo con consentimiento.
- Reintentar generación sin perder datos.
- Resolver conflicto de semana.
- Guardar y generar lista de compra.
- Idioma activo y `<html lang>` en todos los pasos.

E2E:

- Happy path teclado y touch.
- Alergia + ingrediente personalizado.
- Presupuesto y personas personalizados.
- Error de red, timeout, sesión caducada y semana existente.
- Móvil 320 px, tablet, desktop y dark mode.

Calidad: `npm.cmd run typecheck`, `npm.cmd test -- --run`, `npm.cmd run lint`, `npm.cmd run build`, Playwright y axe. Revisar también `prefers-reduced-motion`, contraste, foco, zoom 200 % y lector de pantalla.

## 16. Riesgos y decisiones

| Riesgo | Mitigación |
|---|---|
| Flujo largo | guardado automático, estimación de 2 min, resumen editable |
| Exceso de motion | una escena protagonista, reduced motion y límites de duración |
| Precios inexactos | rangos, fecha/fuente y etiqueta “estimación” |
| Dietas sensibles | lenguaje neutral, advertencia y separación alergia/preferencia |
| Marcas sin licencia | placeholders tipográficos hasta tener permiso |
| Bundle 3D pesado | 2.5D en MVP y carga diferida opcional |
| Duplicar preferencias | modelo compartido y consentimiento de persistencia |
| Sobrescribir semana | modo conflicto explícito |

## 17. Ideas memorables sin patrones adictivos

- “Mesa inteligente” que se completa durante el flujo.
- Comparador “esta semana vs. tu configuración habitual”.
- Ajuste rápido “tengo menos tiempo esta semana”.
- Modo sobras: enlaza cenas con comidas del día siguiente.
- Sugerencias de temporada solo con datos fiables por región.
- Recap semanal opcional: gasto estimado, variedad y recetas repetidas.

No se recomiendan rachas, culpa por abandono, notificaciones insistentes ni recompensas aleatorias. La recurrencia debe venir del valor del plan, no de presión psicológica.

## 18. Checklist de salida de diseño

- [x] Arquitectura y dominio alineados con el repositorio actual.
- [x] Wireframes funcionales de los siete pasos, review y generación.
- [x] Sistema visual light/dark, tipografía, iconos e ilustración.
- [x] Estados, responsive, accesibilidad, motion y seguridad.
- [x] Contrato de generación marcado como propuesta no verificada.
- [x] Estrategia de desarrollo y pruebas definida.
- [ ] Validar el concepto con 5 usuarios antes de desarrollar el flujo completo.
- [ ] Confirmar derechos de uso de logos y disponibilidad real del backend.

