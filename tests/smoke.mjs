#!/usr/bin/env node
// Smoke test for Пиріжок проти гравітації.
// Opens index.html on a phone screen (375×812, touch), checks that an old unversioned save
// migrates, taps "play" and plays a little, and that both saves survive a reload:
// the run in progress (pyrizhok_run) and the fish/wardrobe save (pyrizhok_save).
// Fails on any console error, page error or failed request.
//   npm test                        (= node tests/smoke.mjs, serves the repo)
//   SITE_DIR=_site node tests/smoke.mjs   (serves the Pages build instead)
// Needs `npm install` once and the Chromium headless shell: npx playwright-core install chromium-headless-shell
// Uses the game's own test hooks in window.__pz; the game is not changed for this test.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(REPO, process.env.SITE_DIR || '.');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(buf);
  });
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? '  ok  ' : '  FAIL'} ${msg}`); if (!ok) failed++; };

// The game maps a touch with (clientX * DPR - OX) / S on a 180×320 logical canvas (see resize() in index.html).
// This is the inverse, so the test can tap a button by its logical rectangle from __pz.btn().
const tapLogical = async (page, lx, ly) => {
  const { x, y } = await page.evaluate(([lx, ly]) => {
    const LW = 180, LH = 320, dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cw = Math.round(innerWidth * dpr), ch = Math.round(innerHeight * dpr);
    const s = Math.min(cw / LW, ch / LH), ox = (cw - LW * s) / 2, oy = (ch - LH * s) / 2;
    return { x: (lx * s + ox) / dpr, y: (ly * s + oy) / dpr };
  }, [lx, ly]);
  await page.touchscreen.tap(x, y);
};
// Lines of text on the screen that overlap each other, from the boxes of one frame's fillText calls.
// txt() draws its outline as nine copies around the line: copies of one string that touch make one box.
const textOverlaps = (page) => page.evaluate(() => {
  const P = CanvasRenderingContext2D.prototype, orig = P.fillText, boxes = [];
  P.fillText = function (s, x, y, ...rest) {
    const m = this.measureText(s);
    const b = { s, l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent };
    const o = boxes.find((o) => o.s === s && o.l <= b.r && b.l <= o.r && o.t <= b.b && b.t <= o.b);
    if (o) Object.assign(o, { l: Math.min(o.l, b.l), r: Math.max(o.r, b.r), t: Math.min(o.t, b.t), b: Math.max(o.b, b.b) });
    else boxes.push(b);
    return orig.call(this, s, x, y, ...rest);
  };
  try { __pz.step(0); } finally { P.fillText = orig; }
  const list = boxes, hits = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], c = list[j];
    if (a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b) hits.push(`«${a.s}» / «${c.s}»`);
  }
  return hits;
});
// the game counts «бали», never «очки» (the photo-session banner once said the other word)
const oldWord = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8').match(/(?<![а-яіїєґ])очк(и|ів|ами|ах|ам)(?![а-яіїєґ])/giu) || [];
check(!oldWord.length, `text says «бали», not «очки»${oldWord.length ? ': ' + oldWord.join(', ') : ''}`);
const ready = (page) => page.waitForFunction(() => window.__pz && __pz.st(), null, { timeout: 10000 });
const RUN_FIELDS = ['score', 'lives', 'room', 'roomCount', 'broken'];
const pickRun = (r) => r && Object.fromEntries(RUN_FIELDS.map((k) => [k, r[k]]));

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  // the same listeners on every tab, attached before it navigates
  const watch = (p, tag) => {
    p.on('console', (m) => { if (m.type() === 'error') errors.push(tag + 'console: ' + m.text()); });
    p.on('pageerror', (e) => errors.push(tag + 'pageerror: ' + e.message));
    p.on('response', (r) => { if (r.status() >= 400) errors.push(`${tag}http ${r.status()}: ${r.url()}`); });
    p.on('requestfailed', (r) => errors.push(`${tag}request failed: ${r.url()}`));
  };
  watch(page, '');

  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load' });
  await ready(page);
  check(await page.evaluate(() => __pz.st()) === 'title', `title screen at 375×812 in ${Date.now() - t0} ms`);
  const overlap0 = await textOverlaps(page);
  check(!overlap0.length, `title: no lines of text overlap${overlap0.length ? ': ' + overlap0.join(', ') : ''}`);

  // A save with fish as text and a broken skill (an edited or damaged save): fish stay a number, so a payout adds
  // to them instead of gluing digits on ("7" + 4 = "74"), and the difficulty doesn't turn NaN.
  await page.evaluate(() => localStorage.setItem('pyrizhok_save', JSON.stringify({ v: 1, fish: '7', skill: 'x', owned: ['head:bow'], tut: 1 })));
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  const odd = await page.evaluate(() => { const s = __pz.SAVE(); return { fish: s.fish, skill: s.skill }; });
  await page.evaluate(() => localStorage.setItem('pyrizhok_save', JSON.stringify({ v: 1, fish: null, owned: [] })));
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  const nul = await page.evaluate(() => __pz.SAVE().fish);
  check(odd.fish === 7 && odd.skill === 0.4 && nul === 0, `fish stored as text or null load as a number (${JSON.stringify(odd.fish)}, ${JSON.stringify(nul)}), a broken skill falls back (${odd.skill})`);

  // An old save from before `v` existed, with the tutorial already seen.
  await page.evaluate(() => localStorage.setItem('pyrizhok_save', JSON.stringify({ fish: 12, coat: 'ginger', owned: ['head:bow'], tut: 1 })));
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  const migrated = await page.evaluate(() => __pz.SAVE());
  check(migrated.v === 1 && migrated.fish === 12 && migrated.owned.includes('head:bow'), `unversioned save migrates to v1 (fish ${migrated.fish})`);

  // "Play" is the wide button under the logo.
  const play = await page.evaluate(() => __pz.btn().map(({ x, y, w, h }) => ({ x, y, w, h })).find((b) => b.w >= 90 && b.h <= 30));
  check(!!play, 'play button found');
  if (play) await tapLogical(page, play.x + play.w / 2, play.y + play.h / 2);
  await page.waitForFunction(() => __pz.st() === 'play', null, { timeout: 3000 }).catch(() => {});
  check(await page.evaluate(() => __pz.st()) === 'play', 'tapping «ГРАТИ» starts a run');
  // Pausing in the first seconds of a room, while its banner («🛋 Вітальня») is still up: the HUD and the banner
  // showed through the 90% overlay and the banner crossed «ГРАТИ ДАЛІ ▶». Only the pause screen's text may be drawn.
  const bannerUp = await page.evaluate(() => { __pz.pause(true); return !!__pz.G().banner; });
  const overlapPause = await textOverlaps(page);
  check(bannerUp && !overlapPause.length, `pause during the room banner: no lines of text overlap${overlapPause.length ? ': ' + overlapPause.join(', ') : ''}${bannerUp ? '' : ' (no banner)'}`);
  await page.evaluate(() => __pz.pause(false));

  for (const [x, y] of [[90, 150], [60, 180], [120, 140], [90, 200], [70, 160], [110, 170]]) {
    await tapLogical(page, x, y);
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => { for (let i = 0; i < 180; i++) __pz.step(1 / 60); });
  check(await page.evaluate(() => __pz.G().lives > 0 || __pz.st() === 'over'), 'six taps and three seconds of play');

  // Run in progress survives a reload (the game also autosaves on pagehide).
  if (await page.evaluate(() => __pz.st()) === 'play') {
    // Distinctive values, so a run that silently fell back to defaults can't pass.
    await page.evaluate(() => { __pz.pause(true); Object.assign(__pz.G(), { score: 37, broken: 2 }); __pz.save(); });
    const before = pickRun(await page.evaluate(() => __pz.run()));
    await page.reload({ waitUntil: 'load' });
    await ready(page);
    const after = pickRun(await page.evaluate(() => __pz.run()));
    check(JSON.stringify(before) === JSON.stringify(after), `run survives a reload ${JSON.stringify(after)}`);
    // The title with a saved run adds the run's score and level line above ПРОДОВЖИТИ: it must not sit on the hints.
    const overlap = await textOverlaps(page);
    check(!overlap.length, `title with a saved run: no lines of text overlap${overlap.length ? ': ' + overlap.join(', ') : ''}`);
    await page.evaluate(() => __pz.resume());
    check(await page.evaluate(() => __pz.st() === 'play' && __pz.G().score) === before.score, 'the saved run resumes with the same score');
  } else {
    check(false, 'run ended before it could be saved');
  }

  // Finishing a run pays fish into the main save, and that survives a reload too.
  await page.evaluate(() => __pz.finish());
  const fish = await page.evaluate(() => __pz.SAVE().fish);
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  const reloaded = await page.evaluate(() => __pz.SAVE());
  check(reloaded.fish === fish && fish > 12 && reloaded.owned.includes('head:bow'), `the run pays fish and they survive a reload with the wardrobe (12 → ${reloaded.fish})`);
  check(await page.evaluate(() => __pz.run()) === null, 'a finished run is not offered again');

  // A held key repeats keydown (e.repeat). Only the first press may act: otherwise holding Enter on the
  // title pages through the tutorial into a run, and holding P toggles the pause on and off.
  const st = () => page.evaluate(() => __pz.st());
  const hold = async (key, repeats = 10) => {
    await page.keyboard.down(key);
    for (let i = 0; i < repeats; i++) await page.keyboard.down(key); // Playwright sends these with repeat: true
    await page.keyboard.up(key);
  };
  check(await st() === 'title', 'back on the title screen');
  await page.evaluate(() => { __pz.SAVE().tut = 0; });
  await hold('Enter');
  check(await st() === 'help', `holding Enter opens the tutorial and stays on it (state: ${await st()})`);
  await page.keyboard.press('Escape');
  check(await st() === 'play', 'Escape on the tutorial starts the run');
  await page.evaluate(() => __pz.pause(false));
  await hold('KeyP', 3); // four keydowns: unguarded, this toggles the pause back off
  const frozen = await page.evaluate(() => { const t = __pz.G().t; __pz.step(0.2); return __pz.G().t === t; });
  check(frozen, 'holding P pauses once (the game stays paused)');
  await hold('Space');
  const resumed = await page.evaluate(() => { const t = __pz.G().t; __pz.step(0.2); return __pz.G().t > t; });
  check(resumed, 'holding Space on the pause screen resumes once');

  // Keyboard players cannot point: Space must pounce on the laser dot and jump into the landed box.
  await page.evaluate(() => { const g = __pz.G(); g.banner = null; g.pose = null; g.ev = null; g.owner.st = 'back'; g.owner.t = 99; __pz.ev('laser'); });
  await page.keyboard.press('Space');
  check(await page.evaluate(() => __pz.G().ev && __pz.G().ev.n) === 1, 'Space hits the laser dot');
  await page.evaluate(() => { const g = __pz.G(); g.ev = null; __pz.ev('box'); for (let i = 0; i < 90 && !g.ev.landed; i++) __pz.step(1 / 60); });
  await page.keyboard.press('Space');
  check(await page.evaluate(() => __pz.G().ev && __pz.G().ev.inBox > 0), 'Space jumps into the landed box');

  // A tap on the black strip below the 180×320 playfield is not a swipe: the watching owner must not catch the cat.
  await page.evaluate(() => { const g = __pz.G(); g.ev = null; g.banner = null; g.pose = null; g.owner.who = 'owner'; g.owner.st = 'look'; g.owner.t = 99; g.lives = 3; });
  await page.touchscreen.tap(187, 795);
  check(await page.evaluate(() => __pz.G().lives) === 3, 'a tap on the letterbox costs no life');
  // The first letterbox row (logical y = 320 exactly) is outside the playfield too.
  const edge = await page.evaluate(() => {
    const cv = document.getElementById('c'), DPR = Math.min(window.devicePixelRatio || 1, 3); // as resize() in index.html
    const S = Math.min(cv.width / 180, cv.height / 320), OX = (cv.width - 180 * S) / 2, OY = (cv.height - 320 * S) / 2;
    const x = (90 * S + OX) / DPR, y = (320 * S + OY) / DPR, ly = (y * DPR - OY) / S;
    cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
    return { ly, lives: __pz.G().lives };
  });
  check(edge.ly === 320 && edge.lives === 3, `a tap on the first letterbox row (logical y ${edge.ly}) costs no life`);

  // Losing the last life pays the fish and retires the checkpoint at once: a reload during the
  // defeat animation must not offer the run again.
  const fish0 = await page.evaluate(() => { const g = __pz.G(); g.ev = null; g.pose = null; g.owner.st = 'look'; g.owner.t = 99; g.lives = 1; g.score = 150; g.broken = 1; __pz.save(); return __pz.SAVE().fish; });
  check(await page.evaluate(() => !!__pz.run()), 'a checkpoint exists before the last life');
  await tapLogical(page, 90, 150); // the owner is looking: caught, last life gone, the defeat animation starts
  check(await page.evaluate(() => __pz.G().lives === 0 && __pz.G().ending > 0), 'the last life is lost');
  // an item already falling breaks during the defeat animation: +150 score, +1 broken (11 → 22 fish), a new record
  await page.evaluate(() => { const g = __pz.G(); g.score += 150; g.broken += 1; __pz.step(1 / 60); });
  await page.reload({ waitUntil: 'load' });
  await ready(page);
  const afterDefeat = await page.evaluate(() => ({ run: __pz.run(), fish: __pz.SAVE().fish, best: +localStorage.getItem('pyrizhok_best') }));
  check(afterDefeat.run === null && afterDefeat.fish === fish0 + 22 && afterDefeat.best >= 300, `a reload during the defeat animation keeps the payout, the fish earned after the defeat and the record, and no run (${fish0} → ${afterDefeat.fish}, best ${afterDefeat.best})`);

  // Two tabs: a purchase in one tab, then a sound toggle in the other, must not undo the purchase.
  const page2 = await ctx.newPage();
  watch(page2, '(tab 2) ');
  await page2.goto(url, { waitUntil: 'load' });
  await ready(page2);
  await page.evaluate(() => { const s = __pz.SAVE(); s.fish -= 20; s.owned.push('neck:bell'); s.neck = 'bell'; localStorage.setItem('pyrizhok_save', JSON.stringify(s)); });
  await page2.waitForTimeout(200);
  await tapLogical(page2, 162, 303); // the 🔊 button on page 2's title screen
  const both = await page.evaluate(() => JSON.parse(localStorage.getItem('pyrizhok_save')));
  check(both.owned.includes('neck:bell') && both.neck === 'bell' && both.fish === afterDefeat.fish - 20 && both.muted === true, `a stale tab keeps the other tab's purchase and equipped item (owned ${both.owned.join(',')}, neck ${both.neck}, muted ${both.muted})`);

  // Sound toggled in tab 2 starts and stops tab 1's music at once (not at tab 1's next input).
  await page.touchscreen.tap(187, 805); // a letterbox tap: the first gesture for tab 1's audio, no game action
  const gain = () => page.evaluate(() => { const q = __pz.seq(); return { g: q ? q.gain : null, st: q && q.st }; });
  await tapLogical(page2, 162, 303); // unmute from tab 2
  await page.waitForTimeout(900);
  const on = await gain();
  await tapLogical(page2, 162, 303); // mute from tab 2
  await page.waitForTimeout(900);
  const off = await gain();
  check(on.st === 'running' && on.g > 0.05 && off.g === null, `tab 2's sound toggle starts and stops tab 1's music (gain ${on.g && on.g.toFixed(3)}, ${on.st}; after mute the sequencer is ${off.g === null ? 'stopped' : 'still running'})`);

  // A finished run in tab 1 must not leave tab 2's title with a stale Continue, even if tab 2 missed the event.
  await page.evaluate(() => { __pz.resume(); Object.assign(__pz.G(), { score: 90, broken: 1 }); __pz.save(); }); // no checkpoint stored: resume() starts a fresh run
  await page2.reload({ waitUntil: 'load' });
  await ready(page2);
  check(await page2.evaluate(() => !!__pz.run()), 'tab 2 sees tab 1\'s checkpoint');
  await page.evaluate(() => __pz.finish());
  await page2.waitForTimeout(200);
  const fishPaid = await page.evaluate(() => __pz.SAVE().fish);
  check(await page2.evaluate(() => __pz.run()) === null, 'tab 2 drops the checkpoint when tab 1 finishes the run');
  await page.evaluate(() => { __pz.resume(); Object.assign(__pz.G(), { score: 60 }); __pz.save(); });
  await page2.waitForTimeout(200);
  await page2.evaluate(() => localStorage.removeItem('pyrizhok_run')); // tab 2's own write: no storage event in tab 2
  await page2.evaluate(() => __pz.resume());
  const r2 = await page2.evaluate(() => { const o = { st: __pz.st(), score: __pz.G().score }; __pz.finish(); o.fish = __pz.SAVE().fish; return o; });
  check(r2.st !== 'play' || r2.score === 0, `Continue re-reads the checkpoint: no paid or removed run comes back (score ${r2.score})`);
  check(r2.fish === fishPaid, `finishing in tab 2 pays nothing twice (fish ${fishPaid} → ${r2.fish})`);

  // Tab 1 loses its last life, tab 2 saves a new run meanwhile; tab 1's animation ending must not delete it.
  await page.evaluate(() => { __pz.resume(); const g = __pz.G(); g.ev = null; g.pose = null; g.banner = null; g.owner.who = 'owner'; g.owner.st = 'look'; g.owner.t = 99; g.lives = 1; __pz.save(); });
  await tapLogical(page, 90, 150);
  const lost = await page.evaluate(() => __pz.G().lives === 0 && __pz.G().ending > 0);
  await page2.evaluate(() => { __pz.resume(); Object.assign(__pz.G(), { score: 46, broken: 3 }); __pz.save(); });
  await page.evaluate(() => { for (let i = 0; i < 120 && __pz.st() === 'play'; i++) __pz.step(1 / 60); });
  const kept = await page.evaluate(() => ({ st: __pz.st(), run: JSON.parse(localStorage.getItem('pyrizhok_run') || 'null') }));
  check(lost && kept.st === 'over' && kept.run && kept.run.score === 46 && kept.run.broken === 3, `tab 1's defeat animation ends without deleting tab 2's new checkpoint (${kept.run ? 'score ' + kept.run.score : 'gone'})`);
  await page2.close();

  // After an ordinary game the menu is one tap away: the room of the day is only there.
  await page.evaluate(() => { for (let i = 0; i < 60; i++) __pz.step(1 / 60); });
  const menu = await page.evaluate(() => { const b = __pz.btn().find((x) => x.id === 'menu'); return b && [b.x + b.w / 2, b.y + b.h / 2, b.w]; });
  if (menu) await tapLogical(page, menu[0], menu[1]);
  check(menu && menu[2] >= 44 / 375 * 180 && await page.evaluate(() => __pz.st()) === 'title', 'the end of an ordinary game has a way to the menu');

  // Installable and offline: the service worker takes control after the first visit, and the second visit works
  // with no network (airplane mode). A fresh context, so the tabs above stay as they were.
  const ctx3 = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page3 = await ctx3.newPage();
  watch(page3, '(offline tab) ');
  await page3.goto(url, { waitUntil: 'load' });
  const sw = await page3.evaluate(async () => {
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((ok) => setTimeout(ok, 8000))]);
    if (!navigator.serviceWorker.controller) await new Promise((ok) => { navigator.serviceWorker.addEventListener('controllerchange', ok); setTimeout(ok, 5000); });
    const m = await fetch(document.querySelector('link[rel=manifest]').href).then((r) => r.json());
    return { scope: reg && reg.scope, controlled: !!navigator.serviceWorker.controller, manifest: m.short_name };
  });
  check(sw.controlled && sw.scope === url && sw.manifest === 'Пиріжок', `service worker controls the page (scope ${sw.scope}), manifest «${sw.manifest}»`);
  await ctx3.setOffline(true);
  const errs = errors.length;
  await page3.reload({ waitUntil: 'load' }).catch((e) => errors.push('(offline tab) reload: ' + e.message.split('\n')[0]));
  const offline = await ready(page3).then(() => page3.evaluate(() => __pz.st())).catch(() => null);
  check(offline === 'title', `offline, a second visit opens the game (${offline || 'no game'})`);
  check(errors.length === errs, 'offline: no console errors or failed requests');
  await ctx3.close();

  check(!errors.length, 'no console errors, page errors or failed requests');
  for (const e of [...new Set(errors)].slice(0, 10)) console.log('    ' + e.slice(0, 300));
} catch (e) {
  check(false, 'test crashed: ' + e.message.split('\n')[0]);
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
