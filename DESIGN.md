---
name: NotCooked
description: AI cooking assistant for practical, guided home cooking.
colors:
  warm-canvas: "#fcfaf8"
  kitchen-ink: "#261c17"
  clean-card: "#ffffff"
  flame-primary: "#f05a19"
  flame-glow: "#fa9e42"
  soft-flour: "#f4f0eb"
  muted-flour: "#f3f0ed"
  herb-accent: "#30a661"
  warning-red: "#e02929"
  warm-border: "#e7e0da"
  warm-input: "#ebe6e0"
typography:
  display:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Nunito Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "Nunito Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Nunito Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.25
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  xxl: "24px"
  full: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.flame-primary}"
    textColor: "{colors.warm-canvas}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "40px"
  button-premium:
    backgroundColor: "{colors.flame-primary}"
    textColor: "{colors.warm-canvas}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "40px"
  button-outline:
    backgroundColor: "{colors.warm-canvas}"
    textColor: "{colors.kitchen-ink}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "40px"
  card-glass:
    backgroundColor: "{colors.clean-card}"
    textColor: "{colors.kitchen-ink}"
    rounded: "{rounded.xl}"
    padding: "24px"
  input-default:
    backgroundColor: "{colors.warm-canvas}"
    textColor: "{colors.kitchen-ink}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "40px"
---

# Design System: NotCooked

## 1. Overview

**Creative North Star: "La Cocina Guiada"**

NotCooked should feel like a calm kitchen assistant that becomes more playful when the user starts cooking. The base interface is a practical product UI: familiar controls, readable cards, clear hierarchy, and warm culinary color. The cooking mode can be more game-like, but every widget, animation, timer, score, badge, or checklist must help the user understand progress, timing, ingredients, or next action.

The system rejects cold generic SaaS, inaccessible gourmet styling, and template-like AI visuals. Warmth comes from food-aware interaction, helpful copy, and tactile components, not from decorative clutter. The design should feel close and intelligent: it makes the kitchen easier to manage without making the user decode the interface.

**Key Characteristics:**
- Warm restrained palette with orange as the main action color and green as success/progress.
- Familiar shadcn-style product controls with softly rounded, tactile surfaces.
- Game-like cooking widgets only when they clarify recipe state or step progress.
- Mobile-first readability for users cooking with one hand or in a busy kitchen.
- Motion that confirms state changes instead of staging decorative page choreography.

## 2. Colors

The palette is a warm kitchen product system: pale neutral surfaces, high-contrast dark brown text, a flame-orange primary action, and a herb-green completion accent.

### Primary
- **Flame Primary**: Main action color for CTAs, active navigation, premium badges, progress fills, and high-priority cooking actions.
- **Flame Glow**: Secondary warmth used in gradients and soft emphasis around premium or celebratory moments.

### Secondary
- **Herb Accent**: Completion, success, ready states, validated steps, selected ingredients, and positive recipe progress.

### Neutral
- **Warm Canvas**: Default app background. It keeps the app culinary and soft without becoming decorative.
- **Kitchen Ink**: Main text color. Use it for body text and important labels to preserve contrast.
- **Clean Card**: Main panel and card surface.
- **Soft Flour**: Secondary surface for hover states, muted panels, and inactive UI.
- **Muted Flour**: Low-emphasis blocks and subtle separators.
- **Warm Border**: Standard border and divider color.
- **Warm Input**: Field border/input treatment.
- **Warning Red**: Destructive actions and validation failures.

### Named Rules

**The Flame Is Earned Rule.** Flame Primary is for actions, current position, premium value, and progress. Do not use it as decoration across passive surfaces.

**The Herb Means Done Rule.** Herb Accent communicates successful completion, selected ingredients, or readiness. Do not use green for unrelated decoration.

## 3. Typography

**Display Font:** Playfair Display with Georgia fallback  
**Body Font:** Nunito Sans with system-ui fallback  
**Label/Mono Font:** Nunito Sans; tabular numerals are used for timers and counters where needed.

**Character:** The current pairing gives NotCooked a culinary editorial note in headings and a friendly app voice in controls. Keep Playfair for page titles and recipe moments; keep Nunito Sans for labels, buttons, forms, navigation, data, timers, and dense UI.

### Hierarchy
- **Display** (600, 2.25rem-3rem, 1.1): Main page heroes, recipe title moments, and cooking challenge titles.
- **Headline** (600, 1.875rem, 1.15): Section headers and primary panels.
- **Title** (600, 1.25rem, 1.25): Card titles, widget titles, dialog headers.
- **Body** (400, 1rem, 1.6): Explanatory text, recipe instructions, helper copy. Keep long prose around 65-75ch.
- **Label** (500, 0.875rem, 1.25): Buttons, nav labels, badges, field labels, checklist items.

### Named Rules

**The UI Stays Sans Rule.** Buttons, forms, navigation, timers, badges, tables, and labels use Nunito Sans. Display serif inside dense product controls is prohibited.

**The Recipe Can Speak Rule.** Playfair may appear where the recipe has emotional weight: title, intro, or major step. It should not make the interface slower to scan.

## 4. Elevation

NotCooked uses a hybrid elevation system: thin borders define structure, soft shadows create tactile lift, and glass surfaces create warmth on the main dashboard. Elevation should communicate importance or interactivity. Static utility panels can stay flat with borders.

### Shadow Vocabulary
- **Elegant Lift** (`0 10px 40px -10px hsl(18 88% 52% / 0.25)`): Premium CTAs, active hero elements, important hover states, and recipe focus cards.
- **Glass Surface** (`0 8px 32px hsl(20 25% 12% / 0.08)`): Semi-transparent cards and app shell panels.
- **Widget Lift** (`0 8px 18px hsl(20 25% 12% / 0.12)`): Cooking ingredients, bowl items, compact game widgets.

### Named Rules

**The Lift Has a Job Rule.** Shadows appear for active affordances, important widgets, and focused panels. Do not stack shadows on every card.

## 5. Components

### Buttons
- **Shape:** softly rounded product buttons (10px default radius, 12px for cooking/game buttons).
- **Primary:** Flame Primary foreground with Warm Canvas text; premium buttons use the orange gradient and Elegant Lift.
- **Hover / Focus:** hover darkens or reduces opacity subtly; focus uses a 2px ring in the primary color with offset.
- **Secondary / Ghost / Tertiary:** outline and ghost variants stay neutral until hover or active state. Inactive buttons must not use saturated color.

### Chips
- **Style:** rounded 12px pills with border and subtle background. Ingredient chips become Herb Accent when selected.
- **State:** selected states must be obvious through color plus icon/checkmark, not color alone.

### Cards / Containers
- **Corner Style:** app cards use 12px-16px; empty states and large feature cards can use 24px.
- **Background:** Clean Card for structural panels; glass cards use Clean Card at partial opacity with a warm border.
- **Shadow Strategy:** glass and premium cards may use Glass Surface or Elegant Lift; ordinary cards should rely on border first.
- **Border:** Warm Border is the default structural edge.
- **Internal Padding:** compact panels use 16px; main cards use 20px-24px; empty states can use 48px.

### Inputs / Fields
- **Style:** Warm Canvas background, Warm Input border, 10px radius, 40px height.
- **Focus:** 2px primary ring with offset. Text stays Kitchen Ink; placeholder must remain readable.
- **Error / Disabled:** destructive states use Warning Red; disabled controls use opacity and cursor treatment.

### Navigation
- Desktop navigation uses icon+label links in the sticky top bar. Active routes use Flame Primary on a soft orange tint; inactive routes use muted text and neutral hover.
- Mobile navigation is a fixed bottom bar with five primary destinations, icon above label, and Flame Primary as the active indicator.

### Cooking Mode Widgets

Cooking mode is the signature component family. It can use larger touch targets, challenge cards, bowl counters, score widgets, timers, badges, progress bars, help panels, and animated step transitions. These elements must behave like a cooking game only when they reduce uncertainty: what to add, what to watch, how long to wait, what is complete, and what comes next.

## 6. Do's and Don'ts

### Do:
- **Do** make the next cooking action obvious through layout, state, iconography, and copy.
- **Do** use Flame Primary for primary action, active route, progress, and premium emphasis.
- **Do** use Herb Accent for completed steps, selected ingredients, and success states.
- **Do** preserve large touch targets in cooking mode, especially for timers, previous/next, done, and ingredient selection.
- **Do** respect reduced motion and keep animation tied to state changes.
- **Do** keep product controls familiar and consistent across generation, planning, shopping, saving, and cooking.

### Don't:
- **Don't** create a cold generic SaaS look.
- **Don't** make the app feel like a premium gourmet product that is inaccessible.
- **Don't** use template-like AI visuals.
- **Don't** rely on decoration instead of clarity.
- **Don't** add confusing controls, passive recipe pages, or animations that do not help the user understand progress, timing, steps, ingredients, or cooking state.
- **Don't** use gradient text; the current `.text-gradient` utility should be avoided in new work.
- **Don't** use glassmorphism as decoration. Glass is allowed only when it improves hierarchy or tactile layering.
- **Don't** use display typography inside dense product controls.
