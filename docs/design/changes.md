# What changed, and why

Each line is meant to be said out loud to a professor. The full rules are in `DESIGN.md`, and the problems found before the redesign are in `audit.md`.

## The system (affects every screen)

| Before | After | Why, in one sentence |
|---|---|---|
| Colours spread across components; muted text at 3.0–3.6:1 contrast; dark-mode buttons at 2.9:1 | One token file (`src/tokens.css`). Every text pair is ≥ 4.5:1 in both themes, and dark buttons use dark text on light green | Accessibility is a property of the palette, so it is fixed once, in one place, and checked with numbers. |
| Two severity scales sharing colours, shown by colour alone | Damage severity is colour + icon + word. The icon climbs circle → triangle → octagon (a stop sign), and only "dangerous" gets a solid red badge | Colour-blind users and projectors lose colour, and shape and words survive; urgency is spent only where it is earned. |
| `prefers-reduced-motion` only stopped CSS animations | `MotionConfig reducedMotion="user"`, plus static fallbacks for every loop | A user's motion setting should switch off all motion, not just half of it. |
| Tab bar remounted on every tab switch; officials had no navigation | The tab bar stays mounted, the active state is a yellow pill plus a bold label, and officials get Queue / Live watch / Account | Navigation that never moves builds trust, and an active state with two cues does not rely on colour. |
| Failed loads looked like "nothing here" | Every data screen has loading, empty, error-with-retry and success states | In a safety app, "the queue is empty" and "the network failed" must never look the same. |
| Before/after compare worked only by dragging | A swipe slider that is also a native range input: arrow keys, screen reader, and no fight with page scroll | The proof of a fix should be checkable by everyone, not only by people with a mouse or a finger. |
| No focus or title change when moving between screens | Focus moves to the new screen's heading, and the tab title updates | Keyboard and screen-reader users need to know the page changed. |

## Citizen

| Screen | Before → after | Why |
|---|---|---|
| Home | Two tall CTA cards hid your reports → one Report row, a compact Live watch row, and your reports above the fold with unread marks | The tab bar already has the Report button, so Home's job is to show what changed on your reports. |
| Report flow | No step indicator, Back wiped your work, a scan race, buttons below the fold → Photo → Place → Check → Send, Back goes one step, stale scans ignored, sticky action bar, calm "Sent" ticket instead of confetti | People need to know where they are and that Back won't destroy their work, and the reference number is more useful than confetti. |
| Report detail | Status and timeline 3–4 screens down, infinite skeleton on error → status strip first, before/after first when fixed, "I see this too" in the thumb zone, not-found and error states | The first screen answers "where has my report got to?" |
| Notifications | None → a toast such as "CL-4F2A is now Being fixed" with View, plus an unread dot on the tab and an "Updated" tag on cards | The app promises you can follow a report until it is fixed, so a change has to reach the person. |
| Map, My reports, Profile | Missing loading and error states, and mismatched filter words → honest states, the same "All / Open / Fixed" everywhere, a Refresh button, shared Switch and SegmentedControl | The same filter should read the same on every screen, and pull-to-refresh needs a button alternative. |
| Login, Sign up, Verify | Raw server errors in toasts, a Back that went to the wrong place, a success screen that was never shown → plain-words inline errors, Back returns where you came from, an announced success | Errors appear where you are looking, in words a resident would use. |

## Official

| Screen | Before → after | Why |
|---|---|---|
| Queue | Fixed header left room for about 2 cards, filters reset after opening a report, Log out next to the map toggle → the whole page scrolls with only the filter row sticky, filters kept in the URL, a 2×2 summary, and ranked cards | A queue is a list you work through, so the list gets the screen and the filters stay put. |
| Report detail | "Mark as fixed" about 1,150 px down, status could go backwards, unexplained "priority 7.3" → sticky Change status / Mark as fixed, a forward-only stepper, "why it's ranked here" in words | The next action sits under the thumb, and every number is explained. |
| Close / override | One tap, no reason → a confirm step with a required reason, sent as the note the API already accepted | A destructive decision costs one extra step and leaves a reason on the public record. |
| Fix-proof sheet | Blank after an error, could be swiped away mid-check, red "fix anyway" button → error recovery, locked while checking, slider plus an announced verdict, override behind a confirm with an officer note | Verification is a serious official act, so the AI's confidence is spelled out, not celebrated. |

## CCTV and demo mode (the demo's centrepiece)

| Before → after | Why |
|---|---|
| A settings form with a grey "camera is off" box → a full-bleed console: HUD (LIVE / SAMPLE, asset, sim clock, "next frame in N s"), and the sample image shown in demo mode | It should look like what it is: something watching a place. |
| No bounding box → a yellow **analysis reticle** framing the image that was sent to the AI, with the severity badge pinned to it | The models return words and numbers but no coordinates, so drawing a box on the crack would be inventing data in a safety tool. |
| Results scattered below the fold → a pipeline strip: Frame → Screener → Grader → Rules engine, which also shows skipped frames | It lets you explain the whole system by pointing at one strip, including the cost-saving steps that deliberately did not run. |
| "4 to 6 months" text only → "May get worse in 4 to 6 months", tagged as an estimate; a window bar with 50% / 85% / due ticks; named countdowns; the arithmetic in a disclosure | The estimate comes from our rules, not the model, so we show the working and never present it as a promise. |
| Alerts about 1,800 px down the dashboard → an alert timeline on the watch screen, with new alerts sliding in and urgent ones announced | You watch the alerts fire next to the camera. |
| Clock controls took 350–500 px above the feed → a clock sheet one tap away | The clock is set once per demo, so it shouldn't take space from the feed. |
| Proof verdict was text only → a before/after slider plus the verdict | The professor can swipe and see the evidence the AI judged. |
| Mode flipped back to live after visiting the dashboard → mode kept in the URL (`?mode=demo`) | A demo must never trigger a surprise camera permission prompt. |

## Honest notes

- **Nothing on the server changed.** The backend, the API contracts, data shapes, routes and auth are unchanged. `tsc --noEmit` is clean, and all four backend suites pass.
- **One new read-only request.** The watch screen re-reads `GET /api/monitoring/monitors/{id}` every 4 s so alerts appear live. It makes no AI calls.
- **CCTV screens need one database step.** They need `supabase/monitoring.sql` applied to the Supabase project. Without it, they show their error state.
- **`canvas-confetti` is no longer imported.** It can be removed from `package.json`. I left it in, because dependency changes were out of scope.

## Phase 4 review (independent reviewer)

**Fixed:**
- the tab cross-fade double-render (the shell now keeps the outgoing screen's element)
- the selected state of chips and segmented controls now has a check icon or bold ink border, not colour alone
- focus no longer steals the OTP keyboard
- damage badges read "Severe damage", so the two severity scales can't be confused
- report-flow steps move focus to the new heading and announce themselves
- the status notifier is mounted once
- the watch-screen poll pauses in hidden tabs
- the map has a visible keyboard focus ring
- "sim clock" wording

**Behaviour changes to know about:**
- The monitoring dashboard no longer opens a second camera. A live watch keeps sampling only on the watch screen (audit item 14).
- Officials can only move a status forward. To move back, use the official API.

**Known follow-ups, not done (all polish):**
- On the watch screen, move the estimate chip and the alert log above the pipeline strip.
- Show the raw server skip reasons and the toast-only grading errors inline, in plain words.
- Arrow-key navigation for radio groups.
- An announcement when onboarding slides change.
- Cap the list stagger at 6 items.
- Move the "Updated" tag and the status onto their own row on report cards at 375 px.
- Respect reduced motion in Leaflet's `flyTo`.
- Pin hit areas of 44 px.
- Normalise icon weights and sizes to DESIGN.md.
