# Пиріжок проти гравітації: checkpoints

Newest on top.

## 2026-12-23 · What a stranger tripped over on the live site

- After an ordinary game there was no way to the title, where «Кімната дня» is: «◀ МЕНЮ» stands next to «ГАРДЕРОБ» now.
- A won room of the day said «ГРАВІТАЦІЯ ПЕРЕМОГЛА», which reads like a loss. Now «УСЕ НА ПІДЛОЗІ! ПИРІЖОК ПЕРЕМІГ 🐾».
- `npm test`: all checks passed, one new in `tests/smoke.mjs` and one in `tests/daily.mjs`.

## 2026-12-22 · Bigger «Кімната дня» button (branch `claude/week-b18`)

- The button was 35 px high at 375×812, too small for a finger. It and its two neighbours (music, sound) are now 47 px there and 40 px on a 320×568 screen, in one row.
- Checked: `tests/daily.mjs` measures the row at 375×812, 360×640 and 320×568. `npm test`: all checks passed; on the old page the three new checks fail (35.4, 34.0 and 30.2 px). Not checked: a real phone.

## 2026-12-22 · Room of the day (branch `claude/week-1222`)

- «📅 КІМНАТА ДНЯ» on the title: one room per UTC date, the same for everyone, with its own gravity, things, owner mood and scripted turns. Result is the time; only today's own best is kept; shared as text on a tap. No fish, streak or countdown. Spec: `docs/DAILY.md`.
- «Погладь котика» moved onto the cat's stand to make place for the button.
- Checked: `npm test` (sw, smoke, and the new `tests/daily.mjs`). A scripted careful player finishes 60 of 60 rooms in 34–68 s without poses; blind tapping finishes none. A longer look at 1500 dates: the careful player finishes all, blind tapping wins 3.
- A fresh reviewer's findings are fixed: dead keys on the title after leaving a paused room, a card open past midnight starting another room, help that promised fish and a saved run, «best» for nothing broken, rooms with fewer than two guests; each has a check.
- The ordinary game: 60 scripted runs with the same random numbers end the same on the old and the new `index.html`.
- Not checked: a real phone, the system share sheet of a real phone, the arcade copy.

## 2026-12-22 · Wording (branch `claude/autopilot-D2`, not committed)

- The photo-session banner said «ОЧКИ ×2» while the help says «бали ×2»: now «БАЛИ ×2», with a smoke check for the old word. README, CLAUDE.md and `dev/README.md` name the shipped offline files.

## 2026-12-21 · Evening pass (branch `claude/evening-1221`)

- Pause screen: pausing in the first 2.6 s of a room drew the room banner and the HUD through the 90% overlay, so «🛋 Вітальня» crossed «ГРАТИ ДАЛІ ▶» and «Господар … » crossed «🏁 ЗАВЕРШИТИ». While paused only the pause screen's text is drawn now (the banner timer was already frozen). New smoke check: no lines of text overlap on the pause screen during the banner (failed before the fix).
- Installable and offline (IDEAS 1): `manifest.webmanifest` («Пиріжок», portrait, standalone), five PNG icons in `icons/` from the game's cat sprite (one maskable), and `sw.js` (network first, cached copy offline, cache `pan-cat-v1`). It answers only requests under its own folder and deletes only `pan-cat-…` caches, since other games share the origin. `SHIP` publishes the three; `build-site.mjs` now copies folders. New `tests/sw.test.mjs` (9 checks; the folder and cache-prefix checks fail without those guards) and two smoke checks: the worker controls the page, and a second visit offline opens the title (both failed without the worker).
- Check: `npm test` → all sw checks and all smoke checks passed; `SITE_DIR=_site` smoke on a fresh build → passed. Not checked: "Add to Home Screen" on a real phone, the arcade build (its own tests), GitHub Pages.

## 2026-12-20 · Overnight polish (branch `claude/overnight-1220`, not committed)

- Title with a saved run: the «★ score · рівень» line sat on top of the «💕 Позуй…» hint. With a saved run the three hints move up 5 px and closer together. New smoke check: no two lines of text overlap on the title, with and without a saved run (it failed before the fix).
- Save: `migrate()` now turns fish stored as text into a number (a payout used to glue digits on: "7" + 4 = "74"), treats `null` fish (NaN saved by JSON) as missing, and drops a skill outside 0..1 so the difficulty can't go NaN. Real saves are unchanged. New smoke check (failed before the fix).
- Phone pass at 375×812 by taps: title, every help page, wardrobe (cycle, a buy without enough fish), play, pause, title with a run, game over: every button inside the playfield and at least 30 CSS px.
- Ideas for Ivan: `docs/IDEAS-overnight.md`.
- Check: `npm test` → all checks passed (32). `SITE_DIR=_site` smoke on a fresh `_site/` → all checks passed.

## 2026-12-15 · Codex round 4 fixes · R4.1–R4.7

- Codex (static review) found 7 issues; all confirmed and fixed, none rejected, nothing parked.
- Runs across tabs: the checkpoint is retired only on a run's first payout, the `storage` listener refreshes the title's Continue, and Continue re-reads the stored checkpoint, so a paid run cannot come back and one tab cannot delete the other's run.
- Defeat: fish or a record earned during the defeat animation are paid at once, so a reload keeps them. Another tab's mute now stops the music here. The first letterbox row is outside the playfield.
- Tests: equipped item in the stale-tab check; both tabs report console errors and failed requests; new checks for each fix (29 checks, was 22, all ok).
- Check: `npm test` → all checks passed. Open: real phone; two real windows side by side.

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
