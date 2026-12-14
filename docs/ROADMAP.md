# Пиріжок проти гравітації: roadmap

One-file pixel-art phone game (`index.html`), GitHub Pages (`ifurs.github.io/pan-cat`). Status per row: `todo` / `doing` / `done`.

## v1.0 "done"

v1.0 means: no known bugs in the shipped game, held keys behave, and it is checked on a phone screen with touch and on a desktop screen.

| ID | Row | Status | Notes |
|---|---|---|---|
| P1.1 | Held keys repeat actions (Codex LOW, 2026-12-11) | done | The keydown handler ignored `e.repeat`: holding Space/Enter paged through the tutorial and started a run, holding P toggled the pause on and off. Auto-repeated keydowns are now ignored. `tests/smoke.mjs` holds Enter on the title (stays on the tutorial), holds P (stays paused) and holds Space on the pause screen (resumes once); the first two fail on the old code. |
| P1.2 | Fresh-eyes playtest at 375×812 with touch and at 1280×800 | done | Headless Playwright (Chromium, touch): first run → «ГРАТИ» opens the 6-page tutorial, «ДАЛІ» ×6 starts the run; 40 taps scored 97 (3 broken, 1 ❤ left); ⏸ pauses; «ЗАВЕРШИТИ» → result screen (+9 🐟, new record); «ГАРДЕРОБ» opens; landscape letterboxes. Desktop 1280×800: Enter starts, Space/C play, P pauses, Esc resumes. No console errors, no horizontal overflow. |
| P1.3 | Ukrainian check | done | `uk-text-check`: 0 errors. Latin hits in `index.html` are the owner's IT jokes («git push --force у підлогу», «SELECT * FROM підлога», «DAG»), kept on purpose; `...` hits are only in the `dev/original.html` prototype. |
| P1.4 | Real bugs found in P1.2 | done | None found beyond P1.1. |

## V1.1 Codex review fixes (2026-12-14)

Codex reviewed the committed v1.0 branch (4 findings). Each was reproduced in `tests/smoke.mjs` against the old `index.html` (all fail there) before the fix.

| ID | Row | Status | Notes |
|---|---|---|---|
| P1.5 | V1.x Codex review fixes | done | (1) Two tabs: a `storage` listener takes the other tab's `pyrizhok_save` (and a higher `pyrizhok_best`), so a stale tab's sound toggle no longer writes back an older wardrobe. (2) Losing the last life pays the fish and removes `pyrizhok_run` at once (`payout()`; `finishRun` pays only the difference), so a reload during the 1.4 s defeat animation cannot resurrect the run. (3) Space/Enter pounce on the laser dot (at most once per 0.7 s) and jump into the landed box. (4) Taps outside the 180×320 playfield (the phone letterbox) are ignored. 7 new smoke checks. |

## Later (not v1.0)

- L1: Switch Settings → Pages → Source to "GitHub Actions" so `dev/` stops being public (held for Ivan).
- L2: More rooms and owner types; wardrobe items for the new rooms.
- L3: Daily challenge seed.

## Decisions

- 2026-12-13: Every auto-repeated keydown is ignored, in play too. A held Space should not machine-gun pushes either; taps on a phone never repeat, so keyboard and touch now play the same.
- 2026-12-13: v1.0 kept to the review finding, one playtest pass and its bugs; new content goes to Later.
- 2026-12-14: Cross-tab saves: a `storage` listener that refreshes the save from the other tab, not a cross-tab lock. It fixes the reported case (purchase in one tab, settings change in a stale one); two tabs writing within the same few milliseconds can still race, which is not worth a locking scheme for a phone game.
- 2026-12-14: Keyboard and events: Space/Enter act on the event that wants a tap (laser dot, landed box) instead of swiping. The laser pounce is throttled to one per 0.7 s, or a held-then-mashed Space would score far faster than a finger can find the jumping dot. Jumping into the box is always the right call (+30, hides the cat), so Space doing it costs keyboard players nothing.
- 2026-12-14: The last life pays the fish when it is lost, not when the defeat animation ends; the over screen still shows after the animation.
