# Пиріжок проти гравітації: development plan for a better look

Written 22 December 2026 from `18f6f9f`. A small change in progress makes the bottom row of the title screen taller («КІМНАТА ДНЯ», 47 px); do not redo it.

## 1. In one line
A pixel cat pushes things off a table while his owner looks away. One HTML file, played on a phone held upright, in short breaks.
**The look we want:** a small lit room in clean pixels, where every fallen mug is an event and the cat is clearly the star.

## 2. How it looks now
![before](dev-plan/before.jpg)

Top: title, living room, kitchen, office, New Year, wardrobe at 375×812. Bottom: title and kitchen at 1280×800. The colours of the rooms, the window with snow and the
cat's face are already lovely: keep them. What a stranger notices first:

1. **The owner sits in the air.** Sofa and chairs hang on the wall at half height, with tiles or panels under their legs. In the kitchen the chair floats beside the stove. (kitchen, office)
2. **Dark bars.** The game is 180×320 units, so a 375×812 phone shows it at 375×667, with 72 px of black above and below. On a desktop it is a narrow strip on an empty dark page.
3. **The star is small and the stage is empty.** The cat is 22 units wide of 180 and the mug smaller still, while the lower third, where everything lands, is bare wall and floor. (all rooms)
4. **Two kinds of drawing.** Smooth system emoji (💕 🌍 😀 📅 🐟 🏆 🔊) sit among square pixels, and look different on every phone. (HUD, title, wardrobe)
5. **Thin small letters.** «нудьга», «Погладь котика» and the wardrobe captions are pale 1-pixel lines on pale paper. (HUD, title, wardrobe)
6. **Clutter in the corner.** The «чари» button covers the cat's bowl and the end of the rug, so they read as one strange object. (living room, kitchen)

## 3. Look rules
There is no style guide yet; these come from what the game does best. First step of V1: copy them to `docs/look.md`.
1. **One pixel size.** All art is drawn on the 180×320 grid with `R(...)`, whole numbers only. Letters and buttons may be sharper; pictures may not.
2. **Outline** `#2b1d14` (`K`), one pixel, only around things that act: cat, objects, owner, buttons. The room has no black outlines.
3. **Light** comes from the window or the lamp, warm. Shade goes cooler and more violet, never grey. Three tones per material.
4. **The room steps back:** lower contrast and lighter than the table. The cat and the object are the brightest and sharpest things on screen.
5. **Everything stands on something** and has a contact shadow of one or two pixels.
6. **Each room has one main colour:** peach, mint, night blue, fir green. Accents from the holiday palette only at New Year.
7. **Motion is in steps** (8 to 12 a second) like hand-drawn frames; big moments stop for 0.05 to 0.08 s. No constant shaking.
8. **Forbidden:** emoji as art, blurred glows over pixels, smooth gradients on objects, image-model pictures pasted in, a different pixel size.

## 4. Tasks
All of it is drawn in code. An image model is useful only for a mood sketch beside the screen, never in the game.

| ID | What changes on screen | Where in `index.html` | How | Size | Done when |
|---|---|---|---|---|---|
| **V1** | The owner's corner stands on a floor: the back wall ends behind the furniture, a strip of floor runs to the table, and sofa, chairs, stove, fridge and tree stand on it with shadows | `drawLiving`, `drawKitchen`, `drawOffice`, `wall`, `sofa`, `baseboard`, `woodFloor` | Code. A back floor line at about y = 150 to 160, boards that get wider towards us; panels only above it. `FLOOR_Y`, `TABLE_Y` and all physics stay | M | In all four rooms every leg touches a floor; `npm test` green, 60 daily rooms unchanged |
| **V2** | No black bars: more ceiling with a lamp above, more floor below; on a desktop the room goes on to the left and right | `resize()`, `drawRoom()`, the `mk(LW,LH,…)` backdrops, `drawArtHUD` | The backdrop gets margins (up to 60 units above and below, 200 at the sides); play stays 180×320 in the middle. HUD moves to the real top, buttons to the real bottom | L | 375×812, 360×640, 768×1024, 1280×800: room to every edge; a tap outside the playfield still does nothing (`tests/smoke.mjs` checks this) |
| **V3** | Own pixel icons instead of emoji: heart, fish, cup, planets, moods, speaker, note, bow, calendar | `label`, `button`, `txt`, `ITEMS`, `ROOMS`, `MOODS`, `GRAVS` | Code: 9×9 and 11×11 icons as rows of letters, like `CAT_ROWS`; one `icon(name,x,y)` | M | Search for emoji finds them only in shared texts and spoken lines |
| **V4** | Falls you want to repeat: a held instant, a break that fits the thing (shards, splash, bong ring, slow Moon bounce), and what broke stays on the floor | `land`, `burst`, `debris`, the update loop | Code. Write the beats first: slip, fall, hit (0.06 s stop), pieces, silence, the owner turns. Different for `splat`, `bong`, `multi`, `float` | M | Sheet of 5 stills per kind; no frame over 33 ms on the phone preset; physics numbers unchanged |
| **V5** | The cat acts with the whole body: crouch, reach, push, proud tail, a freeze with one paw up, sleep when nobody plays | `renderCat`, `drawCat`, `CAT_ROWS` | Code: 6 to 8 new poses from the same rows; clothes must follow | M | One sheet of poses × (nothing, crown, scarf, vyshyvanka): nothing slips |
| **V6** | Light with a mood: a window patch on the floor, lamp light in the evening, a tint for Moon, Mars and Jupiter, the owner's shadow falling over the table when he turns | `lighting()`, `drawWindow` | Code: stepped, two or three flat shapes, no blur | M | Four rooms × four gravities on one sheet: each recognisable without the label |
| **V7** | Readable letters and a calm title: darker text, at least 11 px on a phone, «чари» moved off the bowl, three title lines cut to two | title, HUD, wardrobe and help parts of `render()` | Code | S | Contrast at least 4.5:1; `tests/smoke.mjs` overlap check green |
| **V8** | A wardrobe you want to spend fish in: the item drawn on the button, coloured swatches, the cat turns | `state==='wardrobe'` | Code, with V3's icons | S | A new player sees what is for sale without pressing arrows |
| **V9** | A new icon and link picture from the finished room | `icons/`, `manifest.webmanifest`, `<head>` | A 2× screenshot in play, cropped | S | Icon readable at 48 px |

**Order:** V1 is one sitting. V2 after V1 (it extends the new rooms). V3 before V7 and V8. V9 last.
**Parallel sessions:** no. Everything is in one file; two branches would collide. Take one task at a time.

## 5. Clean up first
- `index.html` is 268 KB in 1,961 lines, mostly sound and letters as base64. Do not split it; search for the function name and read only that part.
- The owner's place is written as `ox=22, oy=96` in both `drawOwner` (line 1396) and `drawGranny` (1431), and the seats have their own numbers. V1 moves them together: make one
  `OWNER_SEAT` constant first.
- `drawTable()` sets legs at `FLOOR_Y+8`, rug and cat bed are at fixed 276 and 298. V2 needs them measured from `FLOOR_Y`.
- There is no command that takes screenshots of all rooms: section 7 has one. Nothing else is worth fixing for the look.

## 6. Limits
- **One file, no dependencies, no requests to other sites.** 268 KB today; keep it under 330 KB. No picture files in play: art is code.
- **Speed:** 60 fps on a mid-range phone. Static parts go into the cached backdrop, moving parts are few. At most 800 debris pixels (as now).
- **Must survive:** `pyrizhok_save`, `pyrizhok_run`, `pyrizhok_best`, `pyrizhok_daily` in their format; coats and clothes players bought.
- **The room of the day must stay the same for everyone:** do not change `ROOMS`, `GRAVS`, the masses in `ITEMS` or `MOODS`, nor any `draw(...)` that decides play. Looks may use `Math.random()`.
- **Text** is Ukrainian, with the correct ’, no Russian. Buttons at least 40 px high.
- **Licences:** sounds CC0, letters OFL (credits in `audio/` and `fonts/`). Nothing from FLUX-dev. If a sketch from an image model guided a drawing, say so in the README.
- **Public repository:** no private notes, names, tokens or paths in any file or commit message.
- **Do not change:** the cat's face, rules, points, prices, the owner's jokes.

## 7. Run and check (WSL2 or Linux, Node 24)
```bash
npm ci && npx playwright-core install --with-deps chromium-headless-shell   # what CI runs
python3 -m http.server 8138                                                  # http://localhost:8138
npm test                                                                     # worker, play and 60 daily rooms; what CI runs
node tools/build-site.mjs                                                    # _site/, the published folder
```
Checked on 22 December: the server, the build (13 files, 336 KB) and the script below. `npm test` is the CI's check and was not run again for this plan. Nothing outside the repository is needed.

The screens of `before.jpg`: save as `shots.mjs` in the repository root (do not commit it), run `node shots.mjs <folder>` while the server runs.
```js
import { chromium } from 'playwright-core';
const [out, base = 'http://127.0.0.1:8138/'] = process.argv.slice(2), b = await chromium.launch();
const phone = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, pc = { viewport: { width: 1280, height: 800 } };
const play = (room) => { // the first date from 1 December 2026 with this room, 2.5 seconds in, one thing pushed
  let d, n = 0; do d = new Date(Date.UTC(2026, 11, 1 + n++)).toISOString().slice(0, 10); while (__pz.day.make(d).room !== room && n < 99);
  __pz.day.start(d); __pz.G().banner = null; const run = (k) => { while (k--) __pz.upd(1 / 60); }; run(110); __pz.day.tap(); run(40); };
for (const [name, opt, act, arg] of [['title', phone], ['living', phone, play, 'living'], ['kitchen', phone, play, 'kitchen'], ['office', phone, play, 'office'], ['ny', phone, play, 'ny'],
  ['wardrobe', phone, () => __pz.wardrobe()], ['pc-title', pc], ['pc-kitchen', pc, play, 'kitchen']]) {
  const c = await b.newContext({ ...opt, serviceWorkers: 'block' }), p = await c.newPage();
  await p.addInitScript(() => localStorage.setItem('pyrizhok_save', JSON.stringify({ v: 1, tut: 1, fish: 240, music: false })));
  await p.goto(base, { waitUntil: 'load' }); await p.waitForFunction(() => window.__pz && __pz.st()); await p.waitForTimeout(900);
  if (act) { await p.evaluate(act, arg); await p.waitForTimeout(300); }
  await p.screenshot({ path: `${out}/${name}.png` }); await c.close();
}
await b.close();
```

## 8. Working rules for the PC session
- `git fetch`, start from `origin/main`; one branch `pc/looks-<task>` per task; small commits; push the branch when a task is done; never force-push. No other automatic work runs in this repository meanwhile.
- `npm test` before every merge. Merging to `main` publishes the game, so it needs the author's word, and so do releases.
- Show a before/after sheet with every task. Update the table below and `docs/CHECKPOINTS.md`.

## 9. Prompt to paste
Before you paste this, set the session's permission mode to **Auto**.

> Read `docs/DEV-PLAN.md`, then `CLAUDE.md`. Do task V1 on a branch `pc/looks-v1`: write the look rules to `docs/look.md`, then give all four rooms a back floor so that the owner's furniture stands on it.
> Physics, `FLOOR_Y` and `TABLE_Y` stay. Take the screens from section 7 before and after, show me one sheet, run `npm test`, and stop.

## 10. Status
| ID | State | Commit | Notes |
|---|---|---|---|
| V1 | todo | | first |
| V2 | todo | | after V1 |
| V3 | todo | | before V7, V8 |
| V4 | todo | | |
| V5 | todo | | |
| V6 | todo | | after V1 |
| V7 | todo | | |
| V8 | todo | | after V3 |
| V9 | todo | | last |
