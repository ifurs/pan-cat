# Ideas from the overnight pass (2026-12-20)

Things that need Ivan's call. None of them is started. Fixed bugs are in `docs/CHECKPOINTS.md`.

1. **Done 2026-12-21 (`claude/evening-1221`).** ~~Installable and offline.~~ No web manifest or service worker. The game is one 250 KB file, so a tiny
   worker (cache `index.html` on install, serve it cache-first) plus a manifest with an icon would make it
   an "Add to Home Screen" app that works in airplane mode. It would also need the worker and manifest in
   `SHIP` in `tools/build-site.mjs` and a smoke check that a second load works offline.
2. **`dev/original.html` still has 10 "..."** (the game itself uses «…» everywhere). It's the frozen
   prototype, so it was left alone. While Pages serves the whole branch it is public under `/dev/`;
   switching Pages to "GitHub Actions" (Later L1) hides it instead.
3. **The game-over line «+4 🐟  (усього 38)» has a double space** after the fish. It looks deliberate
   (room after the emoji on canvas). If not, «+4 🐟 · усього 38» would match the «·» separators used
   elsewhere on that screen.
4. **Done 2026-12-21:** the pause screen now draws only its own text. ~~The room banner shows faintly through the pause screen** if you pause in the first 2.6 s of a room
   (the pause overlay is 90% opaque). Hiding the banner while paused, or pausing its timer, would be cleaner.~~
