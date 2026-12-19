# Design references

Each repository was read as reference material only. No installer, npx command or script from any of them was run.
"Install" means the **markdown files only** were copied into `civiclens/.claude/skills/` (project scope, not `~/.claude`).

| Repo | Decision | Reason |
|---|---|---|
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | **Install** (markdown only: `SKILL.md` + `reference/*.md` → `.claude/skills/impeccable/`) | Its craft floor, audit and polish playbooks are a sharp quality bar for an existing app. Its `scripts/` engine and the npx installer (global hooks, `~/.impeccable/bin` download, telemetry) were deliberately left out. |
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Reference | It generates new palettes and styles through Python search scripts, which would fight an existing brand. Its pre-delivery checklist was useful to read. |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) | **Install subset** (`emil-design-eng`, `choreograph`, `review-animations`, `animation-performance`, `interrupt-ui`, `gestures`, `mobile-native`, `fix-layout-shift`, `remove-animations` + `ui-cheatsheet.md`) | These are the best available rules for purposeful motion, gestures (the before/after slider) and mobile polish, and all are plain markdown. Expo/Swift/library-picker skills were skipped as off-stack. |
| [Owl-Listener/designer-skills](https://github.com/Owl-Listener/designer-skills) | Reference | There are 273 skills, mostly research, PM and leadership process. Installing them would bloat context for little gain. |
| [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) | Reference | Useful for seeing how dense a good DESIGN.md is. Copying another brand's file into a civic app would be wrong. |
| [google-labs-code/design.md](https://github.com/google-labs-code/design.md) | Reference (format spec) | `DESIGN.md` follows its format: a YAML token front matter, then sections in the spec's order. The skill installs nothing, and the optional linter is an npx package we did not add. |
| [alexpate/awesome-design-systems](https://github.com/alexpate/awesome-design-systems) | Reference | A link list. The civic peers in it (GOV.UK, USWDS, NYS, Ontario) informed the plain-language, high-contrast tone. |
| [penpot/penpot](https://github.com/penpot/penpot) | Skip | A self-hosted design tool, not something a coding agent needs for this redesign. |
| [nexu-io/open-design](https://github.com/nexu-io/open-design) | Skip | A desktop app with a daemon and global MCP registration outside the project, not a set of skill files. |
| [enesozturk/dimensional-drawing](https://github.com/enesozturk/dimensional-drawing) | Skip | Spec-sheet films are a documentation extra; its installer targets `~/.claude`, and the motion part needs ffmpeg and Playwright. |

## Rules carried into DESIGN.md from the installed skills

- Refine the existing identity (warm paper, civic green, road-marking yellow) instead of swapping in a generic look; the user has already rejected navy, gradients and glass.
- On operational screens, ambition shows as precision and restraint, not decoration.
- No eyebrow kicker above every heading, no nested cards, no same-size icon-card grids, no side-stripe accent bars, no emoji or unicode glyphs as icons.
- Animate only with a stated purpose (spatial continuity, state change, feedback). Ease-out to enter, exits faster than enters, UI motion under 300 ms, press scale around 0.97.
- Under reduced motion, keep opacity and colour changes but drop movement.
- Gestures capture the pointer, ignore extra touch points, and always have a keyboard equivalent.
- Tabular numerals for anything that counts or ticks.
