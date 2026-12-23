# Пиріжок проти гравітації: notes for Claude

Pixel-art phone game in one file, `index.html`, served as-is by GitHub Pages (https://ifurs.github.io/pan-cat/) and by the arcade (https://games.kadryk.app/pan-cat/). Public repo: no secrets or private notes in any file.

## Single-file build
- `index.html` is the source and the build: edit it directly. It has no dependencies, and sounds and fonts are base64 inside it.
- The embed scripts rewrite only the block between markers, in place:
  - `python3 audio/embed.py`: `audio/*.mp3` → `/*SND-BEGIN*/…/*SND-END*/`
  - `python3 audio/embed_music.py [--remove]`: optional background song (`MUS_SRC`)
  - `python3 fonts/embed_fonts.py`: `fonts/*.woff2` → `/*FONT-BEGIN*/…/*FONT-END*/`
- Never hand-edit inside those markers. Avoid reading the whole file (about 250 KB, mostly base64): grep for what you need.
- Credits: `audio/CREDITS.txt` (CC0), `fonts/CREDITS.txt` (OFL).
- Installable and offline: `manifest.webmanifest`, `icons/` (pixel cat drawn from the game's own sprite) and `sw.js`, registered at the end of the script over http(s) only. The worker is network first (online players always get the latest page) with the cached copy offline. The game shares its origin with other games (ifurs.github.io, the arcade at `/pan-cat/`), so the worker answers only requests under its own folder and deletes only caches named `pan-cat-…`; keep both rules. A new pre-cached file goes into `CORE` in `sw.js` and into `SHIP`.
- Test hooks: `window.__pz` (step, SAVE, wardrobe, btn, run, ...) for headless checks.

## Save format rule (localStorage)
- `pyrizhok_save`: fish 🐟, wardrobe (`coat/eyes/head/neck`, `owned`), skill, settings. Versioned with `v` (currently 1). Unversioned saves are treated as v1 by `migrate()`.
- `pyrizhok_run`: the run in progress, `v: 1`. `pyrizhok_best`: best score.
- `pyrizhok_daily`: today's own best in the room of the day, `{v:1, date, best}`. Another day's or damaged data counts as none.
- Changing the shape of a saved field means: bump `v`, add a step to `migrate()` (or the `loadRun` check) and keep existing players' fish and wardrobe. Never rename or drop a key without migrating it. Verify headless with an old-format save seeded in localStorage.

## Design rules
- Phone-first: portrait, touch, logical canvas 180×320; test at 375×812. Desktop is secondary.
- User-facing text is Ukrainian.

## Room of the day
`docs/DAILY.md` is the spec. The room is `day.make(date)`. In play, any new draw that changes what happens must go through `draw(name, n)` / `drawIn(...)` with a number that the player's choices cannot shift, never a bare `Math.random()`: outside the daily room these are `Math.random()`. Changing `ROOMS`, `ITEMS` masses, `MOODS` or `GRAVS` changes the rooms of all dates: run `REPORT=1 node tests/daily.mjs`. The daily room must never write `pyrizhok_save`, `pyrizhok_run` or `pyrizhok_best`.

## Tests and CI
- `npm install` once (installs `playwright-core`; uses the cached Chromium headless shell, or `npx playwright-core install chromium-headless-shell`).
- `node --test tests/saves.test.mjs`: the save code (fish, wardrobe, run, today's best) taken out of `index.html` and run in Node, about 0.1 s. It finds lines by how they start, so a renamed function needs its name changed there.
- `npm test` (= `node --test tests/saves.test.mjs && node tests/sw.test.mjs && node tests/smoke.mjs && node tests/daily.mjs`). `daily.mjs` plays 60 consecutive daily rooms on the real game code (a careful player must finish every one, blind tapping none) and checks the daily screens by touch, sharing, storage and offline. `sw.test.mjs` runs `sw.js` in a fake worker scope: activation keeps other games' caches, requests outside `/pan-cat/` are left alone, the start page is cached once and served offline, every pre-cached file exists and is in `SHIP`. `smoke.mjs` loads the game at 375×812 with touch, checks no two lines of text overlap on the title (with and without a saved run), seeds a save with text/null fish and a broken skill (fish load as a number) and an unversioned save (it migrates), taps «ГРАТИ», plays, checks the run (`pyrizhok_run`) and the fish/wardrobe save (`pyrizhok_save`) survive a reload, and fails on any console error, page error or failed request. It also holds Enter, P and Space (auto-repeated keydowns must not act), presses Space in the laser and box events, taps the letterbox, taps the first letterbox row, reloads during the defeat animation (no run, fish paid, including fish from an item that breaks after the last life) and opens a second tab (a stale tab must not undo a purchase or the equipped item; the other tab's mute stops the music; a run finished or paid in one tab is not offered again in the other; one tab's defeat does not delete the other's new run). Both tabs report console errors and failed requests. It also checks the pause screen during the room banner for overlapping text, and that the service worker takes control and a second visit opens the game offline. It uses `window.__pz` only; the game has no extra test code.
- `.github/workflows/smoke.yml` runs it on every push and PR.

## Publishing (GitHub Pages)
- `node tools/build-site.mjs` builds `_site/`: `index.html`, `sw.js`, `manifest.webmanifest`, `icons/`, `LICENSE` and the credit/OFL files (`SHIP`). Nothing else is published.
- `.github/workflows/pages.yml` (on push to main): build `_site/`, smoke-test that folder (`SITE_DIR=_site`), deploy with `actions/deploy-pages`.
- The deploy job runs only when Settings → Pages → Source is "GitHub Actions". While it is "Deploy from a branch", Pages keeps serving the whole `main` branch as before and the workflow skips the deploy with a notice.
- If a new shipped file is added, add it to `SHIP` in `tools/build-site.mjs`.

## Dev files
Prototypes and demos live in `dev/` (`original.html`, `cat-variants.*`, `chibi_rows.js`, `cat-sounds-demo.mp3`). With the Pages workflow they are not published; with branch deploy they are still public under `/dev/`.

## Roadmap
`docs/ROADMAP.md` (rows, v1.0 milestone, decisions) and `docs/CHECKPOINTS.md` (newest on top).
