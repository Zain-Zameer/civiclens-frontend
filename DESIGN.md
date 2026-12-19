---
version: alpha
name: CivicLens
description: >
  Street signage, made trustworthy. A civic safety app that is calm by default
  and urgent only when the damage is. Warm paper, ink, one civic green,
  road-marking yellow as the signature, and a four-step damage scale that always
  speaks in colour, icon and word together.
colors:
  light:
    bg: "#F7F5F0"
    surface: "#FFFFFF"
    fill: "#EFECE5"
    text: "#1B1A17"
    text-2: "#57544E"
    text-muted: "#6B675F"
    border: "#E2DED5"
    border-strong: "#8E897E"
    primary: "#1F6F4A"
    primary-hover: "#185A3C"
    primary-tint: "#E6F2EC"
    on-primary: "#FFFFFF"
    yellow: "#F2C230"
    on-yellow: "#1B1A17"
    danger: "#B3261E"
    danger-tint: "#FBE4E2"
    on-danger: "#FFFFFF"
    media: "#14130F"
    on-media: "#FFFFFF"
  dark:
    bg: "#1C1B19"
    surface: "#252320"
    fill: "#2E2B27"
    text: "#F4F1EA"
    text-2: "#BCB7AC"
    text-muted: "#A29D92"
    border: "#38342E"
    border-strong: "#7A7469"
    primary: "#5DB487"
    primary-hover: "#72C499"
    primary-tint: "#1E3A2C"
    on-primary: "#0E1F16"
    yellow: "#F2C230"
    on-yellow: "#1B1A17"
    danger: "#F06C62"
    danger-tint: "#42201D"
    on-danger: "#1C1B19"
  damage:
    minor: { solid: "#5E7F1F", tint: "#EEF3E1", ink: "#3F5A10", dark-solid: "#A9C25E", dark-tint: "#2A3118", dark-ink: "#C9DC8E" }
    medium: { solid: "#A86B00", tint: "#FBF0D9", ink: "#7A4D00", dark-solid: "#E9B54A", dark-tint: "#3A2E14", dark-ink: "#F2CF7E" }
    severe: { solid: "#C2480F", tint: "#FDE9DE", ink: "#94360A", dark-solid: "#F08A4B", dark-tint: "#3D2416", dark-ink: "#F7B188" }
    dangerous: { solid: "#B3201A", tint: "#FBE4E2", ink: "#8E1712", dark-solid: "#F06C62", dark-tint: "#42201D", dark-ink: "#F9A39C" }
  primary: "{colors.light.primary}"
typography:
  family: { fontFamily: "Inter Variable, Inter, system-ui, sans-serif", fontFeature: "'cv11','ss01','ss03'" }
  display: { fontSize: 2rem, fontWeight: 700, lineHeight: 1.15, letterSpacing: -0.022em }
  title: { fontSize: 1.625rem, fontWeight: 700, lineHeight: 1.2, letterSpacing: -0.02em }
  section: { fontSize: 1.25rem, fontWeight: 600, lineHeight: 1.3, letterSpacing: -0.01em }
  lede: { fontSize: 1.125rem, fontWeight: 400, lineHeight: 1.5 }
  body: { fontSize: 1.0625rem, fontWeight: 400, lineHeight: 1.55 }
  label: { fontSize: 0.9375rem, fontWeight: 600, lineHeight: 1.35 }
  small: { fontSize: 0.9375rem, fontWeight: 400, lineHeight: 1.45 }
  tiny: { fontSize: 0.875rem, fontWeight: 400, lineHeight: 1.35 }
  caption: { fontSize: 0.8125rem, fontWeight: 600, lineHeight: 1.2, letterSpacing: 0.01em }
  stat: { fontSize: 1.75rem, fontWeight: 700, lineHeight: 1, letterSpacing: -0.02em, fontFeature: "'tnum'" }
rounded:
  hair: 2px
  tag: 8px
  input: 12px
  card: 16px
  sheet: 20px
  frame: 28px
  full: 9999px
spacing:
  base: 4px
  scale: [0, 2px, 4px, 8px, 12px, 16px, 20px, 24px, 32px, 40px, 48px, 64px]
  screen: 20px
  tap: 44px
  control: 52px
  control-sm: 44px
  thumb: 72px
motion:
  instant: { duration: 100ms, timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }
  fast: { duration: 150ms, timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }
  base: { duration: 200ms, timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }
  slow: { duration: 300ms, timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" }
  move: { duration: 300ms, timingFunction: "cubic-bezier(0.65, 0, 0.35, 1)" }
  exit: { duration: 150ms, timingFunction: "cubic-bezier(0.4, 0, 1, 1)" }
components:
  button-primary: { backgroundColor: "{colors.light.primary}", textColor: "{colors.light.on-primary}", rounded: "{rounded.input}", height: 52px, padding: 20px }
  button-secondary: { backgroundColor: "{colors.light.surface}", textColor: "{colors.light.text}", rounded: "{rounded.input}", height: 52px }
  button-danger: { backgroundColor: "{colors.light.danger}", textColor: "{colors.light.on-danger}", rounded: "{rounded.input}", height: 52px }
  input: { backgroundColor: "{colors.light.surface}", textColor: "{colors.light.text}", rounded: "{rounded.input}", height: 52px }
  card: { backgroundColor: "{colors.light.surface}", rounded: "{rounded.card}", padding: 16px }
  badge-damage-minor: { backgroundColor: "{colors.damage.minor.tint}", textColor: "{colors.damage.minor.ink}", rounded: "{rounded.full}" }
  badge-damage-medium: { backgroundColor: "{colors.damage.medium.tint}", textColor: "{colors.damage.medium.ink}", rounded: "{rounded.full}" }
  badge-damage-severe: { backgroundColor: "{colors.damage.severe.tint}", textColor: "{colors.damage.severe.ink}", rounded: "{rounded.full}" }
  badge-damage-dangerous: { backgroundColor: "{colors.damage.dangerous.solid}", textColor: "{colors.light.on-danger}", rounded: "{rounded.full}" }
  sheet: { backgroundColor: "{colors.light.surface}", rounded: "{rounded.sheet}" }
  tab-bar: { backgroundColor: "{colors.light.surface}", height: 64px }
  console: { backgroundColor: "{colors.light.media}", textColor: "{colors.light.on-media}", rounded: "{rounded.card}" }
---

# CivicLens design system

All tokens live in **one file**, `src/tokens.css`, as CSS variables, and reach components only through the Tailwind names in `tailwind.config.js`. A component never writes a hex value, an `rgb()` literal, `white`/`black`, or an arbitrary pixel value like `h-[210px]`. If a value is missing, it is added to the tokens first.

## Overview

**Steady. Plain. Alert.**

- **Steady (trustworthy).** A reporting app is a promise that someone is listening. Paper-and-ink surfaces, one civic green for every action, and numbers set in tabular figures read like a public notice, not a startup.
- **Plain (calm).** Most of the time nothing is on fire. Screens are quiet, use plain words ("Being fixed", not "In progress"), and carry one primary action each.
- **Alert (urgent when it matters).** Urgency is a resource. Red, the octagon icon and solid badges are reserved for damage graded *dangerous* and for overdue alerts, so they still mean something when they appear.

The signature is **road-marking yellow**. It is a highlight only: the active tab pill, the scan line, the CCTV reticle and the ticket tear line. It always sits behind ink or next to a second cue, never as the only signal.

**Explicitly rejected:** dark navy, purple or blue gradients, glassmorphism, emoji as icons, centred hero walls of text, identical icon-card grids, eyebrow kickers above every heading, nested cards, and coloured side stripes on cards.

## Colors

- **Surfaces.** `bg` (warm paper) holds the screen. `surface` (white) holds cards and sheets. `fill` holds wells, skeletons and inactive chips. Dark mode is a warm charcoal, never navy.
- **Text.** Use `text` for content, `text-2` for supporting copy, and `text-muted` for metadata. All three pass 4.5:1 on `bg`, `surface` and `fill` in both themes; the old muted grey did not.
- **Action.** `primary` is for every action and nothing else. Dark mode uses a lifted green with **dark** `on-primary` text (6.8:1), because white on light green fails.
- **Danger.** `danger` is for destructive actions and errors. It is the same red family as *dangerous* damage, on purpose.
- **Borders.** `border` is a decorative hairline. `border-strong` (3.4:1) is for anything the user must find, such as input outlines and unselected controls (WCAG 1.4.11).
- **Damage severity.** These are the four contract words. Each level has three tokens:
  - `--dmg-<level>`: the solid colour, at least 3:1 on surface. Used for icons, meter bars and map pins.
  - `--dmg-<level>-tint`: the badge background.
  - `--dmg-<level>-ink`: the badge text, at least 6.4:1 on its tint.

  | Level | Icon (Phosphor) | Badge | Means |
  |---|---|---|---|
  | minor | `Info` | tint + ink | Worth watching |
  | medium | `WarningCircle` | tint + ink | Fix within months |
  | severe | `Warning` (triangle) | tint + ink | Fix soon |
  | dangerous | `WarningOctagon` (stop sign) | **solid** red + `on-danger` | Unsafe now |

  The icon shape climbs from circle to triangle to octagon, so the scale is readable in greyscale and for colour-blind users.
- **Complaint severity (1 to 5).** This is a separate, older scale (contract §2). `--sev-1` is its own green, and `--sev-2..5` alias the damage solids (minor to dangerous), as the contract maps them. It is shown as a five-segment meter plus a word plus an icon, never as colour alone.
- **Media.** `media` (a warm near-black) and `on-media` are for the camera console, photo overlays and the compare slider. They do not change with the theme, because a camera feed is always dark.
- **Scrim.** `--scrim` sits behind sheets: ink at 45% in light mode and black at 60% in dark mode.

## Typography

- **Typeface.** Inter Variable only, self-hosted, with `cv11 ss01 ss03`. Every number that counts or ticks (stats, references, countdowns, the sim clock) uses `.num` (tabular figures).
- **Scale.** The scale is rem-based, so Profile's Larger text option scales everything by 115%.

  | Token | Size | Use |
  |---|---|---|
  | `display` | 32/700 | Onboarding and success moments only |
  | `title` | 26/700 | Screen titles (large AppBar) |
  | `section` | 20/600 | Section headings |
  | `lede` | 18 | Intro lines |
  | `body` | 17 | Default reading size |
  | `label` | 15/600 | Field labels, buttons in dense rows, list titles |
  | `small` | 15 | Supporting copy |
  | `tiny` | 14 | Metadata |
  | `caption` | 13/600 | Tab labels and console readouts only |
  | `stat` | 28/700 tabular | Big numbers |

- **Rules:**
  - Never use raw `text-sm` or `text-xs`.
  - Headings are sentence case.
  - Body text is at most 65ch wide.
  - Leave more space above a heading than below it.
  - Uppercase is allowed only for the console's live readouts ("LIVE", "SAMPLE"), never as a decorative kicker.

## Layout

- **Base unit: 4 px.** Use Tailwind's numeric steps, which are 4 px based: 1, 2, 3, 4, 5, 6, 8, 10, 12, 16. Half steps (0.5, 1.5) are only for optical nudges inside small components.
- **Screen padding** is `px-screen` (20 px).
- **Vertical rhythm:**
  - 24 px (`space-y-6`) between sections
  - 12 px between cards
  - 8 px inside groups
- **Mobile first at 375 px**, then checked at 390 and 430. The phone frame is full-bleed below 640 px. From 640 px up it becomes a framed 412 × 880 device.
- **Thumb zone.** Each screen's primary action lives in the bottom third, either in the tab bar or in a sticky **action bar** (`ActionBar`) above the safe-area inset. Top-right is only for secondary, rarely used actions.
- **Touch targets.** Every target is at least 44 × 44 px (`size-tap`, `min-h-tap`). Buttons are 52 px (`h-control`), and compact buttons are 44 px (`h-control-sm`).
- **Safe areas.** `safe-top` on app bars, and `safe-bottom` on the tab bar, action bars and sheets.
- **Photos** use aspect ratios (`aspect-photo` 4:3, `aspect-video`, `aspect-square`), never fixed pixel heights.

**Z-index scale:**

| Token | Value |
|---|---|
| `base` | 0 |
| `raised` | 10 |
| `sticky` | 20 |
| `nav` | 30 |
| `scrim` | 40 |
| `sheet` | 50 |
| `toast` | 60 |

## Elevation & Depth

- **Mostly flat.** Depth comes from the surface contrast between paper and white plus a 1 px hairline, not from shadows.
- **`shadow-card`** is a 1 px ink shadow at 6% opacity. Use it on cards only.
- **`shadow-raised`** is for floating things: the Report button, the compare handle and toasts.
- **`shadow-overlay`** is for sheets.
- **Never:** coloured glows, zero-offset halos, or backdrop blur used as decoration.

## Shapes

| Radius | Value | Use |
|---|---|---|
| `hair` | 2 px | Meter segments |
| `tag` | 8 px | Small tiles and thumbnails in dense rows |
| `input` | 12 px | Buttons and fields |
| `card` | 16 px | Cards and media |
| `sheet` | 20 px | Bottom sheets |
| `frame` | 28 px | The desktop phone frame |
| `full` | full | Badges, chips and the Report button |

- Border widths are 1 px hairlines, 1.5 px (`border-1.5`) for inputs and secondary buttons, and 3 px (`border-3`) for the live reticle only.

## Motion & Micro-interaction

- **Purpose before polish.** Every animation explains a state change, keeps spatial continuity, or confirms a touch. Nothing bounces, floats or loops for decoration.
- **Durations:**

  | Token | Duration | Use |
  |---|---|---|
  | `instant` | 100 ms | Press |
  | `fast` | 150 ms | Hover, colour, exits |
  | `base` | 200 ms | Enters, tabs, chips |
  | `slow` | 300 ms | Sheets, the hero photo, the result reveal |

  Nothing in the UI runs longer than 300 ms, except continuous status indicators: the scan sweep while the AI is working, and the live dot.
- **Easing.** Ease-out `cubic-bezier(0.22,1,0.36,1)` to enter. `move` (ease-in-out) for things already on screen. `exit` is shorter than enter.
- **Press.** Scale 0.97, 100 ms (`.press`).
- **Lists.** Stagger 40 ms per item, capped at 6 items, and never block input.
- **Reduced motion.** `MotionConfig reducedMotion="user"` wraps the app, and the CSS rule neutralises CSS animation. Under reduced motion the following are kept or replaced:
  - Opacity and colour changes stay.
  - Movement is removed.
  - The scan sweep becomes a static "Analysing…" label.
  - The live dot stops pulsing.
- JS helpers live in `src/lib/ui.ts`: `ease`, `dur`, `quick`.

## Voice & Content Strategy

- **Plain words a resident would say:**
  - "Fixed", "Being fixed" and "How serious".
  - "Damage severity" on the CCTV screens (contract).
  - "May get worse in 4 to 6 months, an estimate".
- **Estimates are always labelled as estimates,** never as dates or promises.
- **Size figures carry the caveat** "a guess, nothing of known size in view" when `size_reference_available` is false.
- **Errors name the problem and the way out:** "Couldn't load your reports. Check your connection and try again", with a Retry button. Raw server messages are never shown.
- **References** are quotable, for example `CL-4F2A`.

## Components

All shared components are in `src/components/` (`bits.tsx`, `shell.tsx`, `Sheet.tsx`, `TabBar.tsx`, `BeforeAfter.tsx`, `severity.tsx`). Flow-specific components live in `src/components/<flow>/`.

- **Icons.** Phosphor only, in one family.
  - Use `regular` weight by default.
  - Use `fill` only for the active tab and the severity icons.
  - Use `bold` only for the back caret.
  - Sizes are 16, 20, 24 and 28.
  - Decorative icons are `aria-hidden`. Icon-only buttons have an `aria-label`.
- **Button.** Variants: `primary`, `secondary` (1.5 px ink outline), `quiet`, `danger`. Sizes: `md` (52 px) and `sm` (44 px).
  - The loading state shows a spinner and keeps the button's width.
  - The disabled state uses `fill` with `text-muted`, not a low-contrast grey on grey.
  - Each screen has one primary button.
- **IconButton.** A 44 px hit area, a round hover fill and a required label.
- **Inputs** (`Field`, `TextArea`).
  - The label sits above the field.
  - The field is 52 px tall with a 1.5 px `border-strong` outline.
  - Focus is a 2 px `primary` border plus a 3 px primary ring at 25% opacity.
  - Errors show only after blur or submit, in `danger`, with `role="alert"`.
- **Card.** `.card`: surface, hairline and `shadow-card`, with 16 px padding. A card is never nested in another card. A list row is a link (`<a>`), not `role="button"`.
- **Badges:**
  - `SeverityBadge` (damage): pill, icon + word. Tint + ink for minor, medium and severe; solid red for dangerous. Screen readers hear "Damage severity: Severe. …".
  - `SeverityMeter` (complaint 1 to 5): five segments + icon + "3 · Moderate".
  - `StatusTag`: a neutral pill. "Fixed" uses primary-tint.
- **Bottom sheet** (`Sheet`, vaul).
  - It has a grab handle, a visible title, a 44 px close button, a scrim token, at most 88% height and `safe-bottom` padding.
  - Content scrolls inside it, and focus is trapped.
  - Destructive or overriding decisions ("Close without work", "Mark as fixed anyway") open a confirm sheet that asks for a reason.
- **Toasts** (sonner).
  - Top-centre, below the safe-area inset, styled from tokens.
  - Used for confirmation of the user's own action and for **realtime status changes** ("CL-4F2A is now Being fixed", with a View action).
  - Errors that block the user go inline, not in a toast.
- **Tab bar:**
  - **Citizen tabs:** Home, Map, the raised **Report** button, My reports and Profile.
  - **Official tabs:** Queue, Live watch, and an Account sheet that holds appearance, text size and log out.
  - **Active state:** a filled icon on a yellow pill, plus a bold primary label. That gives two cues, and neither is colour alone.
  - The tab bar stays mounted across tab switches.
- **State components.**
  - `Skeleton` mirrors the final layout and has `role="status"` and "Loading…" for screen readers.
  - `EmptyState` gives an icon, a one-line title, one sentence and at most one action. Its heading level is a prop.
  - `ErrorState` gives a title, a plain-words body and a Retry button, with `role="alert"`.
  - Every data screen renders all four states: loading, empty, error and success.
- **Before/after compare** (`BeforeAfter`).
  - A full-width swipe slider. The pointer is captured, the slider uses `touch-action: pan-y`, and extra touches are ignored.
  - It is also a native `<input type="range">`, labelled "Before and after comparison". Arrow keys move 5% and Home/End go to the ends. `aria-valuetext` reads, for example, "60% before photo".
  - "Before" and "After" tags sit on `media` chips.
- **Camera overlay / monitoring console** (CCTV).
  - **Layout:**
    - The feed is full-bleed on `media`.
    - A HUD across the top shows a live dot plus "LIVE" or "SAMPLE", the asset, and the sim clock.
    - A yellow 3 px corner-bracket **analysis reticle** marks the frame that was sent to the model.
    - The damage label and the `SeverityBadge` are pinned to the reticle.
    - The bottom shows controls: stop/start, a shutter (full photo), and front/back flip.
  - **The reticle frames the analysed image, not a located box.** The models return no coordinates, so drawing a box on the crack would be invented data in a safety tool.
  - **While analysing,** a yellow scan line sweeps the reticle.
  - **The estimate card** says "May get worse in X to Y days" with "Estimate" next to it. A window bar runs from detection to the deadline, with ticks at the 50% and 85% reminders and the overdue point.
  - **The alert timeline** sits directly below the feed, and new alerts slide in at the top.

## Do's and Don'ts

| Do | Don't |
|---|---|
| Show severity as colour + icon + word, every time | Show a coloured dot or bar alone |
| Use tokens for every colour, size and duration | Write `#fff`, `text-white`, `h-[210px]` or `duration-[460ms]` |
| Put the primary action in the bottom third | Park the main action at the end of a long scroll or in the top-right corner |
| Design loading, empty, error and success for every screen | Let a failed fetch look like "nothing here" |
| Call model output an estimate | Print a date as if it were a promise |
| Keep yellow as a highlight behind ink | Use yellow text, or yellow as the only state cue |
| Move with purpose in 150 to 300 ms, and respect reduced motion | Bounce, float, or loop decoration |
| Use one Phosphor family | Use emoji, unicode glyphs or a second icon set |
