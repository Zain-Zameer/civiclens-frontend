# CivicLens redesign v2: visual target

Source: the 9 images in `docs/design/reference/`. This file records what is in them.
Section 6 is my proposal for CivicLens, and section 7 lists the decisions I need from you.

**How values were measured.** Colors come from pixel sampling (Pillow, 3×3 median) or, where
the reference prints them, from its swatch label. I checked both and note where they disagree.
Sizes come from each mockup's phone screen, scaled to a 393 pt wide iPhone screen (1 pt = 1 CSS px).
They are accurate to about ±2 pt. Text colors are measured on anti-aliased glyphs, so they may be
a shade darker than the designer's value.

---

## 1. What the references are

The 9 images show **three different apps**. They share one visual language but each has its own font
and accent color.

| App (fictional) | Files | Font (labelled?) | Accent |
|---|---|---|---|
| **A: TripGlide** (travel) | `…9b53…` (style sheet), `…ef4a…`, `…f1e2…` | Instrument Sans (labelled) | none: monochrome |
| **B: Neobank** (banking) | `…fc6b…`, `…f1da…`, `…c6ce…` | not labelled; looks like **Space Grotesk** | lime |
| **C: Delivery** (parcel tracking) | `…f79c…` (style sheet), `…cf22…`, `…f4ab…` | Karla (labelled) | yellow |

C is structurally closest to CivicLens. It has a status hero card, a history list with status pills,
a vertical timeline, a detail table, and live tracking on a map.

---

## 2. What all three share (the backbone of the target)

1. **Near-black, off-white and white only.** Ink is a soft black (`#1C1C1C`–`#212529`), never pure `#000`.
   The canvas is a cool, faintly blue off-white (`#F2F4F5`–`#F5F6F7`), and surfaces are pure white.
   Every screen uses at most **one** chromatic accent, applied sparingly.
2. **Ink is the primary action color.** Primary buttons, active chips and active filters are near-black
   pills with white text. The accent is never used for the main CTA.
3. **Everything is round.** Buttons, chips, search bars, status pills and segmented tabs are fully rounded
   (`9999px`). Cards and tiles use about 16–28 pt radii. There are no sharp corners anywhere.
4. **Flat and quiet.** Depth comes from white-on-off-white contrast or a 1 px hairline, not from shadows.
   The few shadows are very soft and diffuse.
5. **Outline icons.** Icons have a 1.5 pt stroke, rounded caps and joins, and sit in a 24 pt box.
   The only filled icon is the active nav tab's.
6. **Generous, even spacing.** Page margins are 16–20 pt, sections are 24–32 pt apart, and card
   padding is 16–20 pt.
7. **Clear type hierarchy, few weights.** Most text is Regular 400 and Medium/Semibold 500–600.
   Bold appears only on big numbers. Secondary text is a mid gray, not a lighter ink.
8. **Big friendly headers.** Each tab root opens with a greeting such as "Hello, Vanessa" or
   "Good morning, Terry" over a gray subtitle, with an avatar or a single icon button on the right.
9. **Stacked, scannable lists.** Rows have a leading icon or thumbnail, a title over a subtitle,
   and a trailing pill, chevron or value. Rows are separated by space or a hairline.

---

## 3. Reference A: TripGlide

### Palette
| Role | Labelled | Measured |
|---|---|---|
| Ink / primary | `#212529` | `#212528`, `#222629`, `#1F252A` |
| Canvas (screen background) | `#F5F6F7` | `#F4F6F8` |
| Surface | `#FFFFFF` | `#FFFFFF` |
| Secondary text | not labelled | ≈ `#5A5C5E` |
| Muted / meta text | not labelled | ≈ `#868686` |
| Presentation backdrop (not UI) | none | `#D9DBDD` |

### Type: Instrument Sans
- Greeting "Hello, Vanessa": ≈ 24 pt, Semibold, ink, tight tracking.
- Subtitle "Welcome to TripGlide": ≈ 13 pt, Regular, `#5A5C5E`.
- Section title "Select your next trip" / "Upcoming tours": ≈ 20 pt, Semibold.
- Detail title "Rio de Janeiro": ≈ 22 pt, Semibold.
- Body copy: ≈ 14–15 pt, Regular, line-height ≈ 1.45.
- Card title on image: ≈ 18 pt, Semibold, white. Meta ("8 days", "56 reviews"): ≈ 12–13 pt, muted.
- Links ("See all", "Read more", "143 reviews"): 13–14 pt Medium, ink, **underlined**.

### Shape, spacing, depth
- **Search:** a white pill about 56 pt tall on the canvas, with a 24 pt outline magnifier and a gray placeholder.
  A 48 pt **black circle filter button** sits inside the right end of the pill.
- **Chips:** horizontal scroll, about 40 pt tall, 16–20 pt side padding, 8 pt gap. Inactive chips are
  white with gray text. The active chip is `#212529` with white text.
- **Hero card:** full-bleed photo, radius ≈ 28 pt. The cards behind it peek out and are scaled down.
  A dark gradient at the bottom holds white text. A translucent "glass" pill CTA has a white 44 pt circle
  with a chevron at its right end. The heart button is a translucent circle with a thin white outline.
- **Detail sheet:** white or canvas sheet with a top radius of about 28 pt and a small gray grabber.
  It overlaps the hero photo.
- **Content cards (tours):** white, radius ≈ 20 pt, photo inset with radius ≈ 16 pt, and a 40 pt black
  circle arrow button at the bottom right.
- **Small badges:** rating "☆ 5.0" in a pill with a 1 px border.
- **Shadows:** very soft. The search bar and cards cast about `0 8px 24px rgba(33,37,41,.06)`.
- **Page margin:** ≈ 16 pt. **Section gap:** ≈ 24 pt.

### Nav
**A floating dark pill.** It is about 72 pt tall, `#212529`, fully rounded and inset about 16 pt from the
screen edges. It has 4 icon-only items with white outline icons. The active item is a **white 56 pt circle
with a dark icon**. There are no labels.

---

## 4. Reference B: Neobank

### Palette (no swatch sheet; all measured)
| Role | Measured |
|---|---|
| Ink / primary button | `#1F1F1F` |
| Canvas | `#F2F4F5` |
| Surface (cards, tab bar) | `#FFFFFF` |
| Lime (card face, badges) | `#C8EC63` |
| Lime strong (switch "on") | `#99CA08` |
| Secondary text | ≈ `#5A5C5E` / `#646464` |
| Inactive tab icon and label | ≈ `#B0B0B0` |
| Hairline / icon-button border | ≈ `#E5E7E8` |

### Type: likely Space Grotesk (my identification; the reference doesn't name it)
- Greeting: ≈ 20 pt, Semibold. Subtitle: ≈ 14 pt, Regular, gray.
- Balance "$3,200.00": ≈ 36–40 pt, **Bold**, tabular figures.
- Section title "Your cards" / "Transactions": ≈ 18–20 pt, Semibold.
- Row title: 15 pt Medium. Row meta: 13 pt gray. Amounts: 15 pt Semibold, right-aligned.
- Tab labels: ≈ 11 pt.

### Shape, spacing, depth
- **Cards:** white on the canvas, radius ≈ 20 pt, padding 16–20 pt, **no shadow**.
- **Primary button:** `#1F1F1F` pill, ≈ 48 pt tall and full width inside its card, with white 16 pt Semibold text.
- **Action list ("Add money to Neobank", Settings):** each row is its own rounded block (radius ≈ 14 pt,
  about 56 pt tall). Rows are `#F2F4F5` on white or white on `#F2F4F5`, 8 pt apart. Each has a leading
  24 pt outline icon, a 15 pt label with an optional 12 pt gray sub-label, and a trailing gray chevron.
- **Square icon buttons** (bell, back, search): 40–44 pt, radius ≈ 12 pt, with a 1 px hairline border on
  white. The bell has a small lime dot for "unread".
- **Filter chips:** outlined pills with a ▾ caret. The active chip is a dark pill with a × to clear.
- **Badges:** small lime pill (`+$1.65`), ≈ 20 pt tall, 11 pt Semibold ink text.
- **Switch:** iOS style, lime-strong track when on.
- **Bottom sheet over a map:** white, top radius ≈ 24 pt, grabber, title, meta, and a full-width black pill CTA.
- **Map pins:** teardrop pins in the accent color or black.

### Nav
**White tab bar** with top corners rounded ≈ 24 pt. It sits on the canvas and casts a faint upward shadow.
It has 5 items, each a 24 pt icon over an 11 pt label. The active item has a **filled black icon and a black
label**. Inactive items use **gray outline icons and gray labels**. The profile tab is an avatar with a lime ring.

---

## 5. Reference C: Delivery

### Palette
| Role | Labelled | Measured |
|---|---|---|
| Ink | `#1C1C1C` | `#1C1C1C` |
| Canvas / fill (search field, icon wells) | `#F2F3F4` | `#F2F4F5`, `#F3F5F7` |
| Accent yellow | **`#863D3C` ⚠** | **`#FFC825`** (card and pills: `#FFC825`, `#FCC927`, `#FEC925`) |
| Surface / screen | `#FFFFFF` | `#FFFFFF` |
| Neutral status pill ("Delivered") | none | `#E7EAE5` |
| Icon well (circle) | none | `#F5F5F5` |
| Hairline border (tiles, tables) | none | `#E2E2E2`–`#E7E7E7` |
| Divider inside cards | none | `#EFEFEF` |
| Secondary text | none | ≈ `#6B6D6C` / `#505050` |
| Muted text ("Expected delivery…") | none | ≈ `#8A8A8A` |
| Presentation backdrop (not UI) | none | `#383E41` |

⚠ **The style sheet's yellow label is wrong.** `#863D3C` is a dark brick red, but the swatch above it
is plainly yellow. The yellow used everywhere in the screens measures **`#FFC825`**.

### Type: Karla
- Header name "Robert Jennings": ≈ 16 pt, Medium.
- Hero label "Nearest delivery": ≈ 14 pt, Regular. Hero number "#964201832-DL": ≈ 20 pt, Bold.
- Section title "Shipping history": ≈ 20 pt, Medium.
- Row title: ≈ 16 pt, Semibold. Row subtitle: ≈ 14 pt, Regular, gray.
- Status pill text: ≈ 14 pt, Regular.
- Detail page title "Package from London": ≈ 24 pt, Medium.
- **Timeline current step:** "Transferred for delivery" is set **much larger** (≈ 26 pt) than the
  completed steps (≈ 15 pt Medium), which makes it the focal point.
- Quick-action and nav labels: ≈ 14 pt.

### Shape, spacing, depth
- **Screen background is white** (not the canvas). Gray `#F2F4F5` is used as a *fill* for inputs and wells.
- **Header:** 32 pt round avatar and name on the left. Two 24 pt outline icons on the right.
- **Search:** filled `#F2F4F5`, ≈ 44 pt tall, radius ≈ 12 pt, no border, no shadow, with a trailing
  scan icon.
- **Hero status card:** solid yellow `#FFC825`, radius ≈ 20 pt, ≈ 184 pt tall, padding 20 pt, ink text,
  and a 3D illustration bleeding off the bottom-right corner.
- **Quick actions:** 4 equal square tiles (≈ 84 pt), white with a **1 px `#E2E2E2` border**, radius ≈ 20 pt,
  and a 24 pt outline icon over a 14 pt label. The gap between tiles is ≈ 6 pt.
- **"See all":** a small outlined pill with a 1 px border, 13 pt text and a chevron.
- **History rows:** 48 pt `#F5F5F5` circle with an outline icon, then title over subtitle, then a
  trailing status pill. Rows are ≈ 72 pt apart with no dividers.
- **Status pills:** fully rounded, ≈ 28 pt tall, 12 pt side padding. *Active* pills are yellow with ink
  text. *Done* pills are `#E7EAE5` with ink text.
- **Detail table card:** white, 1 px `#E7E7E7` border, radius ≈ 16–20 pt. Label/value rows are split by
  `#EFEFEF` hairlines, labels on the left and values right-aligned.
- **Secondary action:** a white button with a **1.5 pt yellow border** and radius ≈ 20 pt, label on the
  left and chevron on the right.
- **Timeline:** a 2 pt gray `#C8C8C8` line with small black dots for done steps, a yellow dot for the
  current step and a pale dot for the expected step. Each step has a 12–13 pt gray meta line underneath.
- **Map screen:** full-bleed map with an ink route line. The floating white card (radius ≈ 20 pt, soft
  shadow, inset 16 pt) holds an ID, a yellow pill and a 3-column facts row. Below a divider is a person
  row with two 44 pt outlined circle buttons.
- **Shadows:** none on the base layout. Only cards floating over the map cast a soft shadow.

### Nav
**Plain white bottom tabs** with no visible bar border. There are 4 items, each a 24 pt icon over a
14 pt label, and every label is ink. The active tab is shown **only by a filled icon**.

---

## 6. Proposed CivicLens target (my synthesis, for your approval)

Base it on the **shared backbone (§2)**. Take **structure and accent from C** (Delivery), because a
complaint moves through statuses the way a parcel does. Keep A's palette discipline.

**Palette (light).** The references show no dark mode, so I will not design one unless you ask.
| Token | Hex | Use |
|---|---|---|
| `background` | `#F2F4F5` | screen canvas (tab roots and lists) |
| `card` / `popover` | `#FFFFFF` | cards, sheets, tab bar, inputs on canvas |
| `foreground` / `primary` | `#1C1C1C` | text, primary pill buttons, active chips |
| `primary-foreground` | `#FFFFFF` | text on primary |
| `muted` | `#F2F4F5` | input fill, icon wells, row blocks on white |
| `muted-foreground` | `#6B6D6C` | secondary text |
| `subtle` | `#8A8A8A` | meta and timestamps (large text only, see below) |
| `border` / `input` | `#E5E7E8` | 1 px hairlines and outlined tiles |
| `accent` | `#FFC825` | status hero card, active status pill, current timeline dot, focus ring |
| `accent-foreground` | `#1C1C1C` | ink on yellow (≈ 11:1) |
| `neutral-pill` | `#E7EAE5` | resolved/closed status pills |
| `destructive` | `#B3261E` | errors and the top severity step only. The references have no red, so keep it rare. |

Contrast check: `#6B6D6C` on white is ≈ 5.2:1 and passes AA for body text. `#8A8A8A` on white is
≈ 3.5:1, so it is fine for ≥ 18 pt or bold text and for non-essential meta only.

**Font:** Instrument Sans (labelled in A, neutral, good civic tone). Karla is the alternative (§7).
Self-host it via `@fontsource-variable/instrument-sans`.

**Type scale (pt = CSS px):**
| Name | Size / line-height | Weight |
|---|---|---|
| display | 28 / 34 | 600 |
| title (greeting, page title) | 24 / 30 | 600 |
| heading (section) | 20 / 26 | 600 |
| headline (card or row title) | 16 / 22 | 600 |
| body | 15 / 22 | 400 |
| callout (subtitle) | 14 / 20 | 400 |
| caption (meta, pill) | 13 / 18 | 400–500 |
| micro (tab label) | 11 / 14 | 500 |

**Spacing:** 4 pt grid. Page margin 16 pt, gap between cards 12 pt, gap between sections 28 pt,
card padding 16–20 pt.

**Radii:** pill `9999px` (buttons, chips, search, pills, icon circles) · `xl` 28 pt (hero and sheets) ·
`lg` 20 pt (cards, tiles, floating cards) · `md` 14 pt (list-row blocks, inputs) · `sm` 12 pt
(square icon buttons, thumbnails).

**Shadows:** `none` by default. Floating elements (map card, bottom nav, sheets) get
`0 8px 24px rgba(28,28,28,.06), 0 1px 2px rgba(28,28,28,.04)`.

**Icons:** keep `@phosphor-icons/react`. Use *Regular* weight at 24 pt, which matches the references'
1.5 pt rounded outline. Use *Fill* only for the active tab.

**Controls (shadcn components, themed):**
- **Button:** `default` is an ink pill 48 pt tall. `outline` is a white pill with a 1 px border.
  `accent-outline` is white with a 1.5 pt yellow border (C's secondary action). `icon` is a 44 pt circle
  (ink or outlined).
- **Input** (search): filled `muted`, 48 pt tall, pill, leading magnifier, no border.
- **Badge:** pill about 28 pt tall. `accent` is yellow for active or in-progress. `neutral` is for done.
  `destructive` is only for urgent.
- **Card:** white, radius `lg`, no shadow, 1 px border only when it sits on a white screen.
- **Tabs / ToggleGroup** (filters): scrolling chips. Active is ink, inactive is white.
- **Sheet / Drawer** (vaul): top radius `xl`, grabber, white.
- **Switch:** track is ink when on.

**Nav:** a white bottom tab bar (as in B and C) with 5 slots and labels. Active is a filled ink icon
and ink label. Inactive is a gray `#8A8A8A` outline icon and gray label. The center "Report" slot is a
raised 56 pt **ink circle** with a white plus. Labels stay because CivicLens users are the general
public, and icon-only nav (A) is harder to learn.

**Citizen Home layout, following C's home:**
1. Header: greeting and a subtitle with the city name, plus a 40 pt avatar or bell on the right.
2. A yellow hero card for the citizen's most recent active report. It shows its status, ID and last
   update, or invites a first report when there is none.
3. A row of 4 quick-action tiles: Report, Watch a spot, Nearby, My reports.
4. "Your reports" with a "See all" pill. The list uses icon wells, titles, subtitles and status pills.
5. "Near you", using the same list style.

---

## 7. Decisions needed before coding

1. **Font:** Instrument Sans (A) is my recommendation. Karla (C) is warmer and rounder, and matches the
   structural reference.
2. **Accent:** yellow `#FFC825` (C) is my recommendation, and road-marking yellow suits a street-safety
   app. The alternatives are lime (B) or no accent at all, like A.
3. **Nav:** a white labelled tab bar is my recommendation. The alternative is A's floating dark pill,
   which is the most distinctive look in the set but has no labels.
4. **Branch base:** `frontend` `main` (= `origin/main`) **already contains the rejected redesign**
   (commits `baad87d` → `9dd7113`: DESIGN.md, tokens, restyled screens). I created `redesign-v2` from
   `main` as you asked. I'll replace that visual layer rather than build on it. Alternatively I can
   recut `redesign-v2` from `7ab4b20` (the last pre-redesign commit). That would also drop the Phase 4
   review fixes, so I recommend staying on `main`.
5. **Location of this file:** `civiclens/docs/design/` is outside both git repos (only `frontend/`
   and `backend/` are repos), so this file isn't versioned. I can copy it into
   `frontend/docs/design/target.md` on the branch if you want it tracked.

---

## 8. Approved decisions (2026-12-19)

1. Font: **Instrument Sans**.
2. Accent: **yellow `#FFC825`**. It is used for status only and never for severity.
3. Nav: **white labelled tab bar** with a raised 56 pt **ink** Report button in the center.
4. Branch: `redesign-v2` from `main`, replacing the rejected visual layer.
5. This file is copied to `frontend/docs/design/target.md` so it is versioned.

Change from §6: `#8A8A8A` is dropped. Inactive tab icons and labels, and all meta text, use
`muted-foreground` **`#6B6D6C`** (5.2:1 on white, 4.7:1 on the canvas), so every gray passes AA.

---

## 9. Severity scale

Severity says **how bad the damage is**. Status (yellow) says **where the report is in its lifecycle**.
The two never share a color: severity uses no yellow or amber, and status uses no severity hue.

Every severity display shows **color, icon and word together**, so it still reads in grayscale and for
color-blind users. The icon shape climbs from circle to triangle to octagon (a stop sign).

| Level | Word | Icon (Phosphor, Fill) | Ink `sev-*` | Tint `sev-*-tint` | Ink on white | Ink on tint | Ink on canvas |
|---|---|---|---|---|---|---|---|
| 1 | **Minor** | `Info` | `#3D6B74` slate teal | `#E5EFF0` | 5.9:1 | 5.1:1 | 5.4:1 |
| 2 | **Medium** | `WarningCircle` | `#85561A` bronze | `#F4EADB` | 6.3:1 | 5.3:1 | 5.7:1 |
| 3 | **Severe** | `Warning` | `#A34722` rust | `#F8E6DD` | 6.0:1 | 5.0:1 | 5.5:1 |
| 4 | **Dangerous** | `WarningOctagon` | `#9E2B26` brick red | `#F8E1DF` | 7.4:1 | 6.0:1 | 6.7:1 |

All values pass WCAG AA for normal text (≥ 4.5:1). Ink-on-tint pairs are AA for text; the icons need
only 3:1.

**Badge:** a pill about 28 pt tall with a tint background, ink-colored icon and word, 13 pt Medium.
**Dangerous** is the one solid badge: a `#9E2B26` fill with white text (7.4:1), because urgency is
spent only where it is earned.

**Desaturated on purpose.** Every ink sits at about 35–45 % saturation and medium-dark lightness, so
the scale sits quietly in the ink/off-white palette. It is never louder than the black primary button.

**Mapping to data (presentation only; no data or API change):**
- Damage severity (`minor | medium | severe | dangerous`, CCTV monitoring) maps 1:1 to the four levels
  and uses the four words above, always called "damage severity" (contract §2).
- Complaint severity (`final_severity` 1–5) is a separate scale and is never relabelled with the damage
  words. Following the contract's own color mapping (damage minor → sev-2 … dangerous → sev-5),
  complaint levels **2–5 reuse the four inks above**, and complaint level **1** uses a neutral ink
  `#5C6166` on `#ECEEEF` (6.3:1 on white). The complaint scale keeps its existing words
  (Minor, Low, Moderate, High, Urgent) and its "n of 5" reading.
