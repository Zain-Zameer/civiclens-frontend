# CivicLens UI/UX audit (pre-redesign)

Four read-only audits ran in parallel on the `redesign` branch baseline (commit `7ab4b20`): citizen flow, official flow, CCTV and demo mode, and the shared layer. Paths are relative to `frontend/src`. Contrast ratios are computed from the token hex values in `tokens.css`.

## Summary: the ten things that matter most

1. **Contrast failures are systemic, not local.**
   - `--text-muted` fails AA in light mode: 3.0 to 3.6:1.
   - Dark-mode white-on-primary is 2.91:1, so every primary button fails if the demo phone is in dark mode.
   - White text on severity colours fails for minor, medium and severe in both themes.
2. **There are two severity scales, and neither uses an icon.**
   - The complaint scale (1 to 5) and the damage scale (minor, medium, severe, dangerous) share `--sev-*` colours, so "Minor" gets two different colours.
   - The damage scale labels `severe` as "Serious".
   - Severity is never shown as colour + icon + text.
3. **Error states are missing almost everywhere.**
   - ComplaintDetail and OfficialComplaint show a skeleton forever on a bad id or a failed fetch.
   - The official queue reads "Nothing in the queue" when the network fails.
   - The fix-photo sheet goes blank after a verify error.
4. **The CCTV screen is a settings form with a camera card in it.**
   - Demo mode shows a grey "camera is off" box.
   - The severity badge is hidden in demo mode.
   - The grader reasons and the contract-required size caveat never show on the watch screen.
   - Alerts are only visible about 1,800 px down the dashboard.
5. **Primary actions sit far from the thumb.**
   - Official "Mark as fixed" is about 1,150 px down the page.
   - Citizen "Check this photo" is below the fold.
   - The CCTV capture button is about 1,400 px down.
   - Officials reach Live watch only through an unlabelled top-right icon.
6. **framer-motion ignores `prefers-reduced-motion`.** There is no `MotionConfig`, and the CSS media query does not reach JS animations.
7. **The before/after compare is pointer-only.** It has no keyboard or screen-reader support, and no `touch-action`, so it fights page scroll on phones.
8. **Citizens are never told their report changed status.** Realtime only refetches in the background, which breaks the core "track" promise.
9. **Safe-area and layout gaps.**
   - Sheets and full-screen routes have no bottom inset.
   - A 430 px phone shows grey gutters because of `max-w-[412px]`.
   - The TabBar remounts on every tab switch.
10. **Token gaps.**
    - No duration, z-index, focus or scrim tokens, and no damage-severity tokens.
    - About 102 arbitrary `[..]` values across 21 files.
    - 29 `white`/`black` class usages and 16 inline colour styles.

---

## 1. Shared layer

### Inventory
- **Tokens that exist:** colour (light and dark), a rem-based type scale (display 32, title 28, section 20, lede 18, body 17, label 15/600, small 15, stat 32, tiny 14), radius (input 12, card 16, sheet 20), shadows (card, raised) and spacing `screen` (20 px).
- **Missing tokens:**
  - a spacing scale
  - motion durations (11 distinct values in use, from 0.18 s to 1.5 s)
  - a z-index scale (TabBar and the sheet overlay are both z-40)
  - focus colour and width
  - warning and info colours
  - damage-severity colours
  - a scrim
  - an icon-size scale
  - `small` and `label` are the same size
- **Components that do not exist:** ErrorState, Textarea, Switch, SegmentedControl, Banner, Sheet header with a close button, and official navigation.

### Problems, ranked
1. [Critical] The TabBar Report FAB has no accessible name; the icon is `aria-hidden` and the label is a sibling span (`TabBar.tsx:29-38`).
2. [Critical] Dark `--on-primary` white on `#4FA87A` is 2.91:1 (`tokens.css:54,59`).
3. [Critical] White text or icons on severity colours fail (`SeverityBadge.tsx:50`, `bits.tsx:392`).
4. [High] `--text-muted` fails AA in light mode and is used in 16 places.
5. [High] Two severity vocabularies collide (`ui.ts:9-15` vs `monitoring.ts:353-372`), and neither has an icon.
6. [High] No `MotionConfig reducedMotion="user"`; the splash, stagger, meters, tab underline and scan sweep all keep animating.
7. [High] Sheets and full-screen routes have no `safe-bottom`.
8. [High] `max-w-[412px]` at every width leaves 9 px gutters at 430 px (`shell.tsx:18`).
9. [High] No ErrorState component. Only Home checks `isError`.
10. [High] Route changes do not update `document.title` or move focus (WCAG 2.4.2, 4.1.3).
11. [Medium] `AnimatePresence mode="wait"` keyed on pathname remounts the TabBar on every tab switch (`App.tsx:93`).
12. [Medium] Pull-to-refresh is touch-only, and there is no refresh button (WCAG 2.5.7).
13. [Medium] Sheets have no visible title or close button.
14. [Medium] The Toaster uses inline style values, ignores the top safe-area inset and renders outside the phone frame.
15. [Medium] Splash and Skeleton have no `role="status"` or loading text.
16. [Medium] Chip is 40 px and TextLink is about 22 to 26 px tall.
17. [Medium] TextLink is a `<button>` used for navigation.
18. [Low] EmptyState hard-codes an `h3`, which skips a heading level.
19. [Low] The scrim colour is hard-coded and the same in dark mode.

### Contrast tables

**Light theme.** AA requires 4.5:1 for normal text.

| Pair | on bg | on surface | on fill |
|---|---|---|---|
| text | 15.97 | 17.40 | 14.75 |
| text-2 | 6.33 | 6.90 | 5.84 |
| **text-muted** | **3.29** | **3.59** | **3.04** |
| primary | 5.62 | 6.12 | 5.19 |
| danger | 4.88 | 5.32 | 4.51 |

**Dark theme.**

| Pair | on bg | on surface | on fill |
|---|---|---|---|
| text-muted | 5.01 | 4.56 | **4.10** |
| sev-5 | 4.77 | **4.34** | **3.90** |

- Other dark-theme failures: on-primary on primary is **2.91**, primary on primary-tint is **4.25**, and danger on danger-tint is **4.18**.

**White text on severity colours.**

| Theme | sev-1 | sev-2 | sev-3 | sev-4 | sev-5 |
|---|---|---|---|---|---|
| Light | 4.08 | 2.64 | 2.25 | 3.36 | 5.32 |
| Dark | 2.64 | 1.96 | 1.78 | 2.48 | 3.61 |

- In light mode only sev-5 passes. In dark mode every severity colour fails.

**Non-text contrast** (3:1 required).
- Input borders: 1.74 (light) and 1.65 (dark).
- The yellow active-tab indicator: 1.68 on surface.
- The input focus halo: about 1.1.

### Hard-coded values
- **Arbitrary values:** about 102 `[..]` values. The worst files are bits (18), ReportFlow (9) and OtpInput (8), then shell, TabBar, DemoControls and OfficialComplaint (7 each).
- **Recurring patterns:**
  - `border-[1.5px]` appears 6 times.
  - `min-h-[44px]` appears 5 times, patching a missing Button size.
  - Off-scale type: `text-[0.8125rem]`, `text-[1.5rem]` and `text-[1.25rem]`.
  - Off-scale radii: 8, 9, 2 and 28 px.
- **Hex literals:** in MapView marker HTML, the confetti colours (ReportFlow:192, OfficialComplaint:103) and the theme-color.
- **Durations:** 0.18, 0.2, 0.22, 0.24, 0.26, 0.3, 0.5, 1.1 and 1.5 s are all in use.

### At 375 / 390 / 430
- The shell is full-bleed `100dvh`, and the phone-frame chrome only appears at 640 px and wider.
- The AppBar truncates titles, so the greeting is cut at Larger text.
- TabBar side tabs measure about 74 px at 375 px and about 83 px at 430 px. "My reports" clips at 115% text.
- Toasts sit top-centre over the AppBar, out of thumb reach.
- The OTP boxes take 328 of the 335 px available.

---

## 2. Citizen flow

### Screens found

| Screen | Route | File | Missing states |
|---|---|---|---|
| Onboarding | /onboarding | screens/Onboarding.tsx | Image fallback |
| Login | /login | screens/Login.tsx | Forgot password; server errors appear only as raw toasts |
| Sign up | /signup | screens/Signup.tsx | Raw Supabase error text |
| Verify code | /verify | screens/VerifyOtp.tsx | None; this screen is good |
| Home | /app | citizen/Home.tsx | Error for my reports; loading for the feed count |
| Map | /app/nearby | citizen/Nearby.tsx | Loading, error and empty |
| My reports | /app/reports | citizen/MyReports.tsx | Error (a failed load shows "No reports yet") |
| Profile | /app/profile | citizen/Profile.tsx | Error (a failed load shows 0/0) |
| Report flow | /app/report | citizen/ReportFlow.tsx | Cancel during the scan; step indicator |
| Complaint detail | /app/complaint/:id | citizen/ComplaintDetail.tsx | Error and not-found (skeleton forever, line 61) |

**Notifications.** None exist. `useRealtime` (`lib/queries.ts:135`) invalidates queries without telling the user.

### UX problems, ranked
1. [Critical] The Report FAB has no accessible name (see shared #1).
2. [Critical] ComplaintDetail shows a skeleton forever on failure (`ComplaintDetail.tsx:61`).
3. [High] ReportFlow race: going back during the scan still fires the pending `setStep('result')` with a null photo (ReportFlow.tsx:141-170).
4. [High] Back from the locate, scan or result step wipes all work. It should step back one step.
5. [High] On the locate step, "Check this photo" is below the fold and gets hidden by the keyboard. Use a sticky action bar.
6. [High] No status-change notification, badge or "updated" marker.
7. [High] The Map screen has no loading, error or empty state; it reads "0 reports shown" while loading.
8. [High] Home shows "0 problems still open" while loading or failed.
9. [Medium] On ComplaintDetail, the timeline and "I see this too" are 3 to 4 screens down.
10. [Medium] The "Fixed" before/after payoff is buried below the facts.
11. [Medium] There is no forgot-password path, and raw `error.message` text is shown in toasts.
12. [Medium] The Map sheet's "I see this too" ignores whether the user has already backed the report.
13. [Medium] Home stacks two tall CTA cards above "Your reports", duplicating the FAB.
14. [Medium] The Home error tells users to "pull down", a touch-only gesture.
15. [Low] The scan-failure buttons are cramped side by side.
16. [Low] ComplaintCard's Space key scrolls the page.
17. [Low] VerifyOtp's Back always goes to /signup.

### Inconsistencies
- **Severity wording, three systems:**
  - `SEVERITY`: Minor, Low, Moderate, High, Urgent.
  - `whySentence`: Very small to Severe.
  - The damage scale.
- **Filter labels:** "All, Open, Fixed" on one screen and "Still open, Fixed, Everything" on the other.
- **CTA wording:** four different labels for the same action ("Take a photo", "Report", "Open the camera", "Report a problem").
- **Control heights:** 56, 54, 40, 40 and 32 px.
- **Icon weights:** fill, bold and regular are mixed with no rule.
- **Motion:** SharedHero runs for 460 ms.

### Accessibility failures
- **Contrast:**
  - Muted text at 14 px fails on cards, in the timeline and on the "Closed" tag.
  - The strength-bar labels "Okay" (2.06:1) and "Good" (2.43:1) fail.
  - White cluster counts on sev-2 and sev-3 fail.
- **Meaning and names:**
  - Map dots show severity by colour only.
  - VerifyOtp has an empty `<h1>`, and ComplaintDetail has two `<h1>` elements.
  - Content photos have `alt=""`.
- **Interaction:**
  - Leaflet markers are nested inside a `<button>` on Home.
  - The scan failure and the OTP success screen are not announced.
- **Touch targets under 44 px:** chips, Show/Hide password (about 37 px), every TextLink (about 22 px), the onboarding dots (24 px), the Larger-text switch (32 px) and the map dots (20 to 26 px).
- **Motion:** the infinite splash and scan sweep ignore reduced motion.

### At 375 px
- **Login and Sign up:** they only just fit. The keyboard covers the CTA, and with Larger text the CTA scrolls off screen.
- **Home:** the two CTA cards take about 470 px, so no tracking card is visible above the fold.
- **My reports:**
  - The title column is about 219 px.
  - The StatusTag pushes the category onto two lines.
  - The meta row wraps.
- **Complaint detail:**
  - Above the fold you only see the hero, the h1 and the top of the ticket.
  - The facts `dt` is fixed at 120 px, so long addresses wrap to 4 or 5 lines.

---

## 3. Official flow

### Screens found

| Screen | Route | File | Missing states |
|---|---|---|---|
| Operations dashboard | /official | official/OfficialDashboard.tsx | Error (a failure reads as "Nothing in the queue") |
| Report detail and actions | /official/complaint/:id | official/OfficialComplaint.tsx | Error and not-found (skeleton forever); visible confirmation of a status change |
| "Mark as fixed" sheet | inside the detail screen | OfficialComplaint.tsx:342-439 | Error (blank sheet; `preparePhoto` runs outside the try) |

**Navigation.** There is no TabBar. Officials move around with three icon-only AppBar buttons: Live watch, Map toggle and Log out. Officials have no profile, theme or text-size settings.

### UX problems, ranked
1. [Critical] A verify error leaves the sheet blank with no recovery (`OfficialComplaint.tsx:435`).
2. [Critical] On a failed load or an unknown id, the skeleton shows forever (`OfficialComplaint.tsx:135`).
3. [High] A network failure reads as "Nothing in the queue", which tells the official the area is clear.
4. [High] "Mark as fixed with a photo" sits about 1,150 px down the page. Use a sticky action bar.
5. [High] "Close without work" is one tap away, with no confirmation and no reason.
6. [High] "Mark as fixed anyway" overrides the AI in one tap and is styled as `danger`.
7. [High] The fixed header (stats, map and chips) leaves only about 315 px for the queue, roughly 2.3 cards.
8. [High] BeforeAfter has no `touch-action`, so a drag fights page scroll.
9. [Medium] The status buttons allow moving a report backwards, and none shows a spinner while saving.
10. [Medium] Team names are cut to the first word ("Public").
11. [Medium] Filters reset when the official comes back from a report.
12. [Medium] The CCTV feature hides behind an unlabelled camera icon.
13. [Medium] Log out sits next to the map toggle with no confirmation.
14. [Low] Category, reference and status are each repeated.
15. [Low] The "priority 7.3" figure is unexplained.

### Accessibility failures
- **Contrast:**
  - The muted reference and time text fails.
  - The "Closed" tag is 3.04:1.
  - The current-status button is primary-tint at `opacity-60`, about 2.5:1.
- **Colour-only meaning:**
  - Map dots encode severity by colour only.
  - The sev-1 green and the resolved green are nearly identical.
  - The current status in the status grid has no `aria-current`.
- **Target size:** single map markers are 22 px.
- **Names and announcements:**
  - Resident photos have `alt=""`.
  - The carousel has no position announcement.
  - `role="button"` wraps an `h3`.
  - The AI verdict is not announced (no live region).
- **Before/after slider:** not operable by keyboard or screen reader. It has no `role="slider"`, no value and no arrow-key support.

### At 375 px
- **Dashboard:**
  - Stat cards get about 54 px of content width, so a value like "12.5h" overflows.
  - The severity chips are off-screen with no scroll affordance.
  - There is no primary action within thumb reach.
- **Detail:** the status controls start about 1,000 px down, and the back button is top-left.
- **Fix sheet:** the second button lands at the bottom edge with no safe-area inset, and the sheet can be swiped closed mid-check.

---

## 4. CCTV mode and demo mode

### Screens found

| Screen | Route | File | Missing states |
|---|---|---|---|
| Live watch | /app/watch, /official/watch | monitor/WatchScreen.tsx | Analysing (`sampler.busy` never shown), frame error (silent), stale grade, budget skip (`skipped_reason` ignored), monitor-create failure (the skeleton never ends), and any visible "damage found" moment |
| Monitoring dashboard | /app/watch/:id, /official/watch/:id | monitor/MonitorDashboard.tsx | Skeletons for the analysis, timeline and log (they show empty states while loading); stale grade; proof result; a CTA on the "nothing watched" error |

**What the existing states cover.** Permission denied, no camera, insecure context and camera busy are all handled (`camera.ts:35-51`).

### Does it feel like a real monitoring console?
No.

**What is missing.**
- In demo mode the analysed sample never appears in the feed.
- The severity badge renders only on a ready live feed.
- The grader result is discarded on WatchScreen.
- There is no alert feed on the watch screen.
- The two countdowns measure different things under the same label.

**What data exists.** There is no bounding-box or region data anywhere. The fields are:
- `Screener`: `damage_present, asset_type, damage_type, heavy_vehicle_count, needs_grading`
- `Grader`: `asset_type, damage_type, severity, est_length_cm, est_width_mm, size_reference_available, spreading_signs, water_present, reasons[], confidence`
- `Verification`: `same_location, repaired, confidence, notes`
- `Observation`: adds `image_url, source, sim_time, created_at, heavy_vehicle_count`

So the redesign may only draw a **full-frame analysis reticle** (corner brackets around the analysed frame), never a box placed on the damage.

**Ways to make it feel alive with the data that exists:**
- a scan sweep while a frame or sample is being analysed
- a pipeline strip: frame → screener → grader → rules engine, showing `base × factors → window`
- a window progress bar from `detected_sim_at` to the deadline, with ticks at the 50%, 85% and overdue alerts
- a "next frame in Ns" countdown
- the counts of frames screened and grades run
- the model names from `config.models`
- new alerts sliding into an on-screen log

### UX problems, ranked
1. [Critical] Demo mode shows a dead grey camera box. It should show the sample or the latest `image_url` with a "Sample" tag.
2. [Critical] Severity is invisible in demo mode; only the estimate headline is coloured.
3. [Critical] The grader result, its reasons and the size-guess caveat are dropped on WatchScreen (`WatchScreen.tsx:180-210`).
4. [Critical] There is no alert timeline on the watch screen, and on the dashboard it is about 1,800 px down.
5. [High] Returning from the dashboard resets the mode to `live` and can trigger a camera permission prompt mid-demo.
6. [High] `ensureMonitor` matches on asset type only, ignoring mode.
7. [High] There is no explicit start/stop or capture control on the feed. The "Take a full photo" button sits about 1,400 px down.
8. [High] Results land below the fold, and only a toast says anything happened.
9. [High] The two countdowns have different targets but the same label.
10. [Medium] Sample names contradict their expected grades, and the before sample is unlabelled.
11. [Medium] DemoControls take 350 to 510 px above the feed.
12. [Medium] `expected_severity` and `note` are available but never shown.
13. [Medium] Frame intervals are hard-coded instead of read from config.
14. [Medium] The dashboard opens a second camera and sampler.
15. [Low] The proof verdict is text only, with no before/after slider.
16. [Low] `severe` is labelled "Serious".

### Accessibility failures
- **Contrast:**
  - White badge text on minor (2.6:1), medium (2.3:1) and severe (3.4:1) fails.
  - The coloured estimate headline is 2.3 to 2.6:1 for minor and medium.
  - Muted timestamps fail.
- **Announcements:** there is no `aria-live` anywhere. New detections, grades and alerts are not announced, and the error banners lack `role="alert"`.
- **Controls:** Play/Pause has no `aria-pressed`, and the asset chips and the "Check now" chip are 40 px.
- **Motion:** ReminderTimeline and the Screen entrance ignore reduced motion.

### At 375 px
- **Live mode:** the feed starts around y≈520. There is no start/stop control, and the capture button is two scrolls down.
- **Demo mode:**
  - The grey pane starts around y≈680.
  - After tapping a sample, only a toast changes on screen.
  - The speed chips overflow, and "2 months/min" is clipped.
- **Dashboard:** severity is around y≈1,000, reminders around y≈1,450 and the log around y≈1,800. The only action is top-right.
