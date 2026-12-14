# Пиріжок проти гравітації: checkpoints

Newest on top.

## 2026-12-14 · V1.1 Codex review fixes · P1.5

- Codex (Astra) reviewed v1.0: 4 findings, all real, all fixed in `index.html`.
- Two tabs: `storage` listener refreshes `SAVE` (and `best`) from the other tab; a stale tab no longer undoes a purchase.
- Defeat: `payout()` runs when the last life is lost (fish, skill, best, retire `pyrizhok_run`); `finishRun` pays only the difference. A reload during the defeat animation no longer offers the dead run.
- Keyboard: Space/Enter hit the laser dot (once per 0.7 s) and enter the landed box (`keyTap()`).
- Letterbox: pointer coordinates outside 180×320 are ignored before any gameplay input.
- `tests/smoke.mjs`: 7 new checks (laser, box, letterbox tap, checkpoint before defeat, last life lost, reload during defeat, two tabs). Against the old `index.html` 5 of them fail (the other two are setup checks).
- Check: `npm test` → `all checks passed` (22 checks).
- Open: real phone not checked; the two-tab race within the same few milliseconds stays (Decisions).

## 2026-12-13 · v1.0 finish pass · P1.1–P1.4

- `index.html` keydown: auto-repeated keydowns (`e.repeat`) are ignored. Before, holding Enter on the title paged through the tutorial into a run, and holding P toggled the pause on and off.
- `tests/smoke.mjs`: four new checks hold Enter (stays on the tutorial), Escape (starts the run), hold P (stays paused) and hold Space on the pause screen (resumes once). Against the old `index.html`, the Enter and P checks fail.
- Playtest (headless Playwright, 375×812 touch and 1280×800 keyboard): tutorial, 40 taps of play (score 97), pause button, finish, result screen, wardrobe, landscape, desktop keys. No errors, no overflow, no other bugs.
- Ukrainian: `uk-text-check` 0 errors; Latin hits are intentional IT jokes; `...` only in `dev/original.html`.
- Check: `npm test` → `all checks passed` (15 checks).
- Open (held for Ivan): push the branch; switch Settings → Pages → Source to "GitHub Actions".
