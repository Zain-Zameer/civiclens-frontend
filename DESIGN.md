# CivicLens design system (redesign v2)

The visual source of truth is [`docs/design/target.md`](docs/design/target.md). It covers the reference
images, measured values, approved decisions and the severity scale. This file says how that target is
built in code. It replaces the rejected v1 design system.

## Principles

1. **Three neutrals and one accent.** Ink `#1C1C1C`, canvas `#F2F4F5` and white make up almost every
   screen. Yellow `#FFC825` is used **only for status**: a report still moving, the current timeline
   step, the scan reticle and focus on dark media.
2. **Ink is the primary action.** Main buttons, active chips and the active tab are ink. Yellow is
   never used for a main button.
3. **Everything is round.** Buttons, chips, inputs and pills are pills. Cards are `rounded-lg` (20px),
   heroes and sheets `rounded-xl` (28px), inner blocks `rounded-md` (14px), small buttons and thumbs
   `rounded-sm` (12px).
4. **Flat.** White cards sit on the canvas with no shadow. Only floating things lift (`shadow-float`):
   map controls, the tab bar, sheets and the avatar.
5. **Severity is not status.** The severity scale has its own muted inks and never uses yellow
   (`target.md` §9). It always shows colour, icon and word together.

## Tokens

All tokens live in `src/tokens.css` as RGB triplets and are exposed through `tailwind.config.js` using
shadcn/ui names: `background`, `foreground`, `card`, `primary`, `secondary`, `muted`, `accent`,
`status-done`, `destructive`, `border` (plus `border-strong`), `input`, `ring`, and
`severity.{neutral,minor,medium,severe,dangerous}` (each with a `tint`). Dark values sit under `.dark`.

- **Type:** Instrument Sans (self-hosted). The scale is `display 28`, `title 24`, `heading 20`,
  `headline 16`, `body 15`, `callout 14`, `caption 13` and `micro 11`. It is rem-based so "Larger
  text" scales everything. Use `.num` for tabular figures.
- **Spacing:** a 4px grid. The page margin is `px-screen` (16px). Cards are 12px apart, sections
  28px apart, and card padding is 16–20px.

## Components

- **shadcn/ui** (`src/components/ui`), themed:
  - `button`: default ink pill, outline, accent edge, ghost, link and icon sizes.
  - `badge`: `status` yellow, `done` neutral, and the severity tones.
  - The rest: `card`, `input`, `textarea`, `switch` (ink when on), `toggle-group` (ink when on),
    `skeleton` and `avatar`.
- **Citizen blocks** (`components/citizen/blocks.tsx`):
  - `ScreenHeader`: tab roots.
  - `FlowHeader`: round back button with a centred title.
  - `ActionArea`: the sticky white bottom area.
  - `SectionHeader`: a heading with an outlined "See all" pill.
  - `InlineError`.
  - `FilterChips`.
- **Report pieces:**
  - `ReportRow` and `StatusBadge` (`components/citizen/ReportRow.tsx`).
  - `TicketCard`: the yellow dashed tear line.
  - `ComplaintSeverity` and `SeverityBar` (`components/severity.tsx`).
- **Shared:** `Sheet` (vaul, white, `rounded-t-xl`), `StatusTimeline` (thin line, ink dots, larger
  yellow current step) and `BeforeAfter`.
- **Illustrations** (`components/illustrations`): six SVG scenes on one kit (palette, 2px round
  strokes, canvas blob and ground shadow, asphalt roads). Each loops gently for 2–4s and holds a still
  rest pose under reduced motion. Put them on a **white** card so their blob shows.

## Rules of thumb

- Redesigned screens rebuild only the view. Their logic stays byte-for-byte, and each commit says so.
- Text pairs are WCAG AA (4.5:1) in both themes. Don't put `muted-foreground` text on the canvas at
  sizes below 14px.
- Never use a yellow fill behind small text other than ink. Never use yellow for severity.
- New screens should look like they belong next to the reference images. If they don't, they aren't
  done.
