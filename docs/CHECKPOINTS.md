# Пиріжок проти гравітації: checkpoints

Newest on top.

## 2026-12-13 · v1.0 finish pass · P1.1–P1.4

- `index.html` keydown: auto-repeated keydowns (`e.repeat`) are ignored. Before, holding Enter on the title paged through the tutorial into a run, and holding P toggled the pause on and off.
- `tests/smoke.mjs`: four new checks hold Enter (stays on the tutorial), Escape (starts the run), hold P (stays paused) and hold Space on the pause screen (resumes once). Against the old `index.html`, the Enter and P checks fail.
- Playtest (headless Playwright, 375×812 touch and 1280×800 keyboard): tutorial, 40 taps of play (score 97), pause button, finish, result screen, wardrobe, landscape, desktop keys. No errors, no overflow, no other bugs.
- Ukrainian: `uk-text-check` 0 errors; Latin hits are intentional IT jokes; `...` only in `dev/original.html`.
- Check: `npm test` → `all checks passed` (15 checks).
- Open (held for Ivan): push the branch; switch Settings → Pages → Source to "GitHub Actions".
