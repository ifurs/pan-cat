#!/usr/bin/env node
// The room of the day («Кімната дня»), checked with players that only tap, on the real game code:
//  - the date alone decides the room (time zone, save and Math.random() do not);
//  - 60 consecutive rooms: a careful player finishes every one without poses, a player who never looks up finishes none,
//    and the rooms differ;
//  - what the player does never shifts the things or the owner's later turns;
//  - the ordinary game's save, run and record stay byte for byte the same;
//  - by touch at 375×812: title → card → room → result → share, own best for today only, offline.
//   node tests/daily.mjs            (part of npm test)
//   REPORT=1 node tests/daily.mjs   (prints every room)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(REPO, process.env.SITE_DIR || '.');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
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
const check = (ok, what) => { console.log(`${ok ? '  ok  ' : ' FAIL '} ${what}`); if (!ok) failed++; };
const START = Date.UTC(2026, 11, 22), DAYS = 60;
const dates = Array.from({ length: DAYS }, (_, i) => new Date(START + i * 864e5).toISOString().slice(0, 10));

// Runs in the page. A player sees only what is on the screen and acts through tap(); `kind` is how they play.
//  careful: 5 taps a second while the owner's back is turned; notices a turn after 0.2 s and a turned back after 0.3 s; no poses
//  poser:   careful, and strikes a pose each time the owner turns or looks (fills the charm, melts the owner)
//  masher:  7 taps a second, never looks up
const installPlayer = () => {
  window.playDay = (date, kind) => {
    __pz.day.start(date);
    const DT = 1 / 60, log = { things: [], turns: [], looks: 0, look: {}, back: {} };
    let next = 0, back = 0, turn = 0, prevItem = null, prevSt = '', t = 0;
    for (; t < 240 && __pz.st() === 'play'; t += DT) {
      const g = __pz.G(), o = g.owner;
      if (g.item && g.item !== prevItem) { log.things.push(g.item.def.id); prevItem = g.item; }
      if (o.st !== prevSt) { if (o.st === 'turn') log.turns.push([+o.t.toFixed(6), o.fake]); if (o.st === 'look') { log.looks++; log.look[g.turns] = +o.t.toFixed(6); }
        if (o.st === 'back' && (prevSt === 'look' || prevSt === 'turn') && !(g.melt > 0) && o.t > 0.8) log.back[g.turns] = +o.t.toFixed(6); prevSt = o.st; }
      if (o.st === 'back') { back += DT; turn = 0; } else { turn += DT; back = 0; }
      const sees = kind === 'masher' || (o.st === 'back' ? back > 0.3 : o.st === 'turn' && turn < 0.2);
      if (!g.banner && sees && t >= next && g.item && g.item.st === 'table') { __pz.day.tap(); next = t + (kind === 'masher' ? 1 / 7 : 1 / 5); }
      if (kind === 'poser' && (o.st === 'turn' ? turn > 0.2 : o.st === 'look')) __pz.charm();
      __pz.upd(DT);
    }
    const r = __pz.day.result();
    return { ...log, ...r, record: undefined, st: __pz.st() }; // `record` depends on earlier tries, not on the room
  };
};
const tapLogical = async (page, lx, ly) => {
  const { x, y } = await page.evaluate(([lx, ly]) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 3), cw = Math.round(innerWidth * dpr), ch = Math.round(innerHeight * dpr);
    const s = Math.min(cw / 180, ch / 320);
    return { x: (lx * s + (cw - 180 * s) / 2) / dpr, y: (ly * s + (ch - 320 * s) / 2) / dpr };
  }, [lx, ly]);
  await page.touchscreen.tap(x, y);
};
// Text drawn by one frame, and pairs of lines that overlap (as in smoke.mjs).
const frameText = (page) => page.evaluate(() => {
  const P = CanvasRenderingContext2D.prototype, orig = P.fillText, boxes = [];
  P.fillText = function (s, x, y, ...rest) {
    const m = this.measureText(s);
    const b = { s, l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent };
    const o = boxes.find((o) => o.s === s && o.l <= b.r && b.l <= o.r && o.t <= b.b && b.t <= o.b);
    if (o) Object.assign(o, { l: Math.min(o.l, b.l), r: Math.max(o.r, b.r), t: Math.min(o.t, b.t), b: Math.max(o.b, b.b) }); else boxes.push(b);
    return orig.call(this, s, x, y, ...rest);
  };
  try { __pz.step(0); } finally { P.fillText = orig; }
  const hits = [], cv = document.getElementById('c');
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], c = boxes[j];
    if (a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b) hits.push(`«${a.s}» / «${c.s}»`);
  }
  for (const b of boxes) if (b.l < 0 || b.r > cv.width) hits.push(`«${b.s}» leaves the screen`);
  return { lines: boxes.map((b) => b.s), hits };
});
const buttons = (page) => page.evaluate(() => { __pz.step(0); return __pz.btn().map(({ x, y, w, h, id }) => ({ x, y, w, h, id })); });
const press = async (page, id) => {
  const b = (await buttons(page)).find((b) => b.id === id);
  if (!b) { check(false, `button «${id}» is on the screen`); return; }
  await tapLogical(page, b.x + b.w / 2, b.y + b.h / 2);
};
const ready = (page) => page.waitForFunction(() => window.__pz && __pz.st(), null, { timeout: 10000 });
const st = (page) => page.evaluate(() => __pz.st());

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const open = async (opts = {}, store = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, ...opts });
  await ctx.addInitScript((s) => { if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); for (const k in s) localStorage.setItem(k, s[k]); } }, store);
  await ctx.addInitScript(installPlayer);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  return { ctx, page };
};
const TUT = JSON.stringify({ v: 1, fish: 12, coat: 'ginger', eyes: 'green', head: 'none', neck: 'none', owned: ['head:bow'], skill: 0.4, tut: 1, muted: true });
try {
  // ---- one date, one room ----
  const { ctx, page } = await open({ timezoneId: 'Pacific/Kiritimati' }, { pyrizhok_save: TUT });
  await page.goto(url); await ready(page);
  const rooms = await page.evaluate((ds) => ds.map((d) => __pz.day.make(d)), dates);
  const own = await page.evaluate(() => __pz.day.scenes());
  const other = await open({ timezoneId: 'Pacific/Pago_Pago', locale: 'en-US' }, { pyrizhok_save: JSON.stringify({ v: 1, fish: 900, skill: 1, tut: 1 }) });
  await other.page.goto(url); await ready(other.page);
  const rooms2 = await other.page.evaluate((ds) => { Math.random = () => 0.123; return ds.slice().reverse().map((d) => __pz.day.make(d)).reverse(); }, dates);
  const plain = JSON.stringify(rooms);
  check(plain === JSON.stringify(rooms2), 'one date gives one room: other time zone, language, save, order and Math.random()');
  const keyOf = (p, at) => p.evaluate((at) => __pz.day.key(at), at);
  const keys = [await keyOf(page, START - 1), await keyOf(page, START), await keyOf(other.page, START - 1), await keyOf(other.page, START)];
  check(keys.join() === '2026-12-21,2026-12-22,2026-12-21,2026-12-22', `the date changes at midnight UTC everywhere (${keys.join(', ')})`);
  await other.ctx.close();
  for (const r of rooms) Object.defineProperty(r, 'own', { value: own[r.room] });

  // ---- the solver ----
  const plays = await page.evaluate((ds) => ds.map((d) => ({ careful: playDay(d, 'careful'), poser: playDay(d, 'poser'), masher: playDay(d, 'masher') })), dates);
  if (process.env.REPORT) dates.forEach((d, i) => { const r = rooms[i], c = plays[i].careful, m = plays[i].masher;
    console.log(`        ${d} ${r.room} ${r.grav} ${r.mood.padEnd(6)} ${String(r.items.length).padStart(2)}: careful ${c.done ? (c.ms / 1000).toFixed(1).padStart(5) + ' s' : 'LOST ' + c.broken} ❤${c.lives} looks ${c.looks} | masher ${m.done ? 'WON' : m.broken + '/' + m.of} | ${r.items.join(' ')}`); });
  const lost = dates.filter((_, i) => !plays[i].careful.done);
  check(!lost.length, `a careful player finishes all ${DAYS} rooms without poses${lost.length ? ': not ' + lost.join(', ') : ''}`);
  const easy = dates.filter((_, i) => plays[i].masher.done);
  check(!easy.length, `tapping without looking finishes none of them${easy.length ? ': but ' + easy.join(', ') : ''}`);
  const calm = dates.filter((_, i) => plays[i].careful.looks < 3);
  check(!calm.length, `the owner looks at least three times during every room${calm.length ? ': not ' + calm.join(', ') : ''}`);
  const secs = plays.map((p) => p.careful.ms / 1000), min = Math.min(...secs), max = Math.max(...secs);
  check(min >= 20 && max <= 90, `a careful run takes 20–90 s (${min.toFixed(1)}–${max.toFixed(1)} s)`);

  // ---- not all alike ----
  const count = (f) => { const m = {}; for (const r of rooms) { const k = f(r); m[k] = (m[k] || 0) + 1; } return m; };
  const scenes = count((r) => r.room), gravs = count((r) => r.grav), moods = count((r) => r.mood);
  check(Object.keys(scenes).length === 4 && Object.keys(gravs).length === 4 && Object.keys(moods).length === 5
    && Math.max(...Object.values(scenes), ...Object.values(gravs)) <= 20, `every scene, gravity and mood comes up, none on more than 20 days (${JSON.stringify([scenes, gravs, moods])})`);
  check(new Set(rooms.map((r) => r.items.join())).size === DAYS, 'no two rooms have the same list of things');
  const twins = rooms.filter((r, i) => i && ['room', 'grav', 'mood'].every((k) => r[k] === rooms[i - 1][k]));
  check(!twins.length, 'no day repeats the scene, gravity and mood of the day before');
  check(max / min >= 1.5, `the longest room takes at least 1.5 times the shortest (×${(max / min).toFixed(2)})`);

  // ---- choices do not shift the room ----
  const again = await page.evaluate((d) => JSON.stringify(playDay(d, 'careful')), dates[0]);
  check(again === JSON.stringify(plays[0].careful), 'the same taps on the same date give the same run');
  const prefix = (a, b) => a.slice(0, b.length).join('|') === b.slice(0, a.length).join('|');
  check(plays.every((p, i) => prefix(p.careful.things, rooms[i].items) && prefix(p.poser.things, rooms[i].items) && prefix(p.masher.things, rooms[i].items)), 'all three players get the same things in the same order');
  check(plays.every((p) => prefix(p.careful.turns.map(String), p.masher.turns.map(String)) && prefix(p.careful.turns.map(String), p.poser.turns.map(String))), 'the owner\'s n-th turn is the same for all three');

  // how long the n-th look and the n-th turned back last; `back` after being caught is another draw, so the masher is left out there;
  // a turn cut to 0.8 s by the noise of a falling thing is the game's rule, not a draw, and is not logged
  const same = (a, b) => Object.keys(a).filter((k) => k in b).every((k) => Math.abs(a[k] - b[k]) < 1e-5), shared = plays.reduce((n, p) => n + Object.keys(p.careful.back).filter((k) => k in p.poser.back).length, 0);
  check(shared > 200 && plays.every((p) => same(p.careful.look, p.poser.look) && same(p.careful.look, p.masher.look) && same(p.careful.back, p.poser.back)), `the n-th look and the n-th turned back last the same for all (${shared} compared)`);
  const visitors = rooms.filter((r) => r.items.filter((id) => id !== 'valer' && !r.own.includes(id)).length !== 2);
  check(!visitors.length, `every room has exactly two things from other scenes${visitors.length ? ': not ' + visitors.map((r) => r.date).join(', ') : ''}`);

  // ---- by touch, with a run of the ordinary game waiting ----
  const RUN = JSON.stringify({ v: 1, at: 1, score: 37, lives: 2, bored: 10, combo: 1, broken: 2, room: 1, level: 1, roomCount: 3, skill: 0.4, charm: 0, meltRoom: 0, stats: { poses: 0, seen: 0, perfect: 0, wasted: 0, melts: 0 }, mood: 'calm', roomLoss: 0, t: 30, lastEv: '', treatCD: 3 });
  await ctx.close();
  const p = await open({ permissions: ['clipboard-read', 'clipboard-write'] }, { pyrizhok_save: TUT, pyrizhok_run: RUN, pyrizhok_best: '97' });
  const pg = p.page;
  await pg.clock.install({ time: START + 36e5 });
  await pg.goto(url); await ready(pg);
  const stored = () => pg.evaluate(() => ['pyrizhok_save', 'pyrizhok_run', 'pyrizhok_best'].map((k) => localStorage.getItem(k)));
  const before = JSON.stringify(await stored());
  const small = async () => (await buttons(pg)).filter((b) => b.x < 0 || b.y < 0 || b.x + b.w > 180 || b.y + b.h > 320 || Math.min(b.w, b.h) * 375 / 180 < 30);
  const screen = async (name) => { const f = await frameText(pg), s = await small(); check(!f.hits.length && !s.length, `${name}: no overlapping text, every button fits a finger${f.hits.length ? ': ' + f.hits.join(', ') : ''}${s.length ? JSON.stringify(s) : ''}`); return f.lines.join('\n'); };
  await screen('title with the new button');
  for (const [width, height] of [[375, 812], [360, 640], [320, 568]]) { // a finger needs 40 px
    await pg.setViewportSize({ width, height });
    const row = (await buttons(pg)).filter((b) => b.y > 290), k = Math.min(width / 180, height / 320), d = row.find((b) => b.id === 'daily');
    check(d && d.h * k >= 40 && row.every((b) => b.h === d.h && (b.y + b.h) <= 318), `«КІМНАТА ДНЯ» is ${d && (d.h * k).toFixed(1)} px high at ${width}×${height}, in one row with its neighbours`);
  }
  await pg.setViewportSize({ width: 375, height: 812 });
  await press(pg, 'daily');
  check(await st(pg) === 'daily', '«КІМНАТА ДНЯ» opens the card of the day');
  const card = await screen('card');
  check(card.includes('22.12.2026') && !/🐟|поспіль|серія/i.test(card), 'the card names the date and promises no reward or streak');
  await press(pg, 'play');
  check(await st(pg) === 'play', 'a tap starts the room');
  await pg.evaluate(() => { for (let i = 0; i < 60 * 68; i++) { const g = __pz.G(); g.bored = 0; __pz.upd(1 / 60); } }); // 65 s after the banner
  const hud = await screen('room');
  check(/^1:0[5-7]\.\d$/m.test(hud), `the clock on the screen runs (${(hud.match(/^\d+:\d\d\.\d$/m) || ['none'])[0]})`);
  await pg.evaluate(() => __pz.pause(true));
  const stopped = await pg.evaluate(() => { const a = [__pz.G().daily.ms, __pz.G().owner.t]; for (let i = 0; i < 60; i++) __pz.upd(1 / 60); return a.join() === [__pz.G().daily.ms, __pz.G().owner.t].join(); });
  check(stopped, 'pause stops the clock and the owner');
  const pause = await screen('pause');
  check(!/рибки|збережено/.test(pause), 'the pause screen does not promise fish or a saved run');
  await press(pg, 'leave');
  check(await st(pg) === 'daily' && await pg.evaluate(() => localStorage.getItem('pyrizhok_daily')) === null, 'leaving returns to the card and records nothing');
  await press(pg, 'menu');
  await pg.keyboard.press('Enter');
  check(await pg.evaluate(() => __pz.st() === 'play' && !__pz.G().daily && __pz.G().score) === 37, 'after leaving a paused room, Enter on the title continues the ordinary run');
  await pg.reload(); await ready(pg); // the reload saves that run again: put the first checkpoint back from the title
  await pg.evaluate((s) => localStorage.setItem('pyrizhok_run', s), RUN);
  await pg.reload(); await ready(pg);
  const idle = await pg.evaluate((d) => { __pz.day.start(d); __pz.G().banner = null; for (let i = 0; i < 60 * 120 && __pz.st() === 'play'; i++) __pz.upd(1 / 60); return [__pz.st(), __pz.day.result()]; }, dates[0]);
  const none = (await frameText(pg)).lines.join('\n');
  check(idle[0] === 'dayend' && idle[1].broken === 0 && !idle[1].record && await pg.evaluate(() => localStorage.getItem('pyrizhok_daily')) === null && !none.includes('НАЙКРАЩЕ'), 'nothing pushed off is not a best');
  const won = await pg.evaluate((d) => playDay(d, 'careful'), dates[0]);
  check(won.st === 'dayend' && won.done, 'the last thing broken ends the room');
  await pg.evaluate(() => { for (let i = 0; i < 70; i++) __pz.upd(1 / 60); });
  const end = await screen('result');
  check(end.includes(`${won.of} з ${won.of}`), 'the result shows how many things fell');
  check(end.includes('ПИРІЖОК ПЕРЕМІГ') && !end.includes('ГРАВІТАЦІЯ'), 'a win reads like a win');
  const bestOf = () => pg.evaluate(() => JSON.parse(localStorage.getItem('pyrizhok_daily') || 'null'));
  const b1 = await bestOf();
  check(b1 && b1.v === 1 && b1.date === '2026-12-22' && b1.best.ms === won.ms, `own best is kept for the date (${JSON.stringify(b1)})`);

  // share: the system sheet needs a user activation, which a touch gives only on release
  await pg.evaluate(() => { window.shared = []; Object.defineProperty(navigator, 'share', { configurable: true, value: (d) => { shared.push([d.text, navigator.userActivation.isActive]); return Promise.resolve(); } }); });
  await press(pg, 'share');
  const sh = await pg.evaluate(() => shared);
  check(sh.length === 1 && sh[0][1] && sh[0][0].includes('22.12.2026') && sh[0][0].includes(`${won.of}/${won.of}`), `one tap shares the result as text ${JSON.stringify(sh)}`);
  await pg.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }));
  await press(pg, 'share');
  await pg.waitForTimeout(200);
  check(await pg.evaluate(() => navigator.clipboard.readText()) === (sh[0] || [])[0], 'without a share sheet the text goes to the clipboard');

  const worse = await pg.evaluate((d) => playDay(d, 'masher'), dates[0]);
  check(!worse.done && JSON.stringify(await bestOf()) === JSON.stringify(b1), 'a worse try does not replace the best');
  check(JSON.stringify(await stored()) === before, 'the ordinary save, run and record are byte for byte the same');
  await pg.reload(); await ready(pg);
  check(await pg.evaluate(() => __pz.run() && __pz.run().score) === 37, 'the ordinary run is still offered');
  check((await pg.evaluate(() => __pz.day.best())).ms === won.ms, 'the best survives a reload');
  // broken or foreign data under the key must not break the title or the card
  for (const bad of ['{', '5', '{"v":1,"date":"2026-12-22","best":{"ms":"x"}}', '{"v":1,"date":"2026-12-22"}', '{"v":9}']) {
    await pg.evaluate((b) => localStorage.setItem('pyrizhok_daily', b), bad);
    if (await pg.evaluate(() => __pz.day.best()) !== null) check(false, `damaged data is ignored: ${bad}`);
  }
  await pg.evaluate((b) => localStorage.setItem('pyrizhok_daily', b), JSON.stringify(b1));
  // storage that can be read but not written (quota full): the best lasts for the session, a worse try is no record
  const full = await pg.evaluate((d) => { localStorage.removeItem('pyrizhok_daily'); const set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('quota'); };
    const a = playDay(d, 'careful'); playDay(d, 'masher'); const r = [a.ms, (__pz.day.best() || {}).ms, __pz.day.result().record]; Storage.prototype.setItem = set; return r; }, dates[0]);
  check(full[0] === full[1] && !full[2], `with full storage the best lasts for the session (${JSON.stringify(full)})`);
  await pg.evaluate((b) => localStorage.setItem('pyrizhok_daily', b), JSON.stringify(b1));
  await pg.reload(); await ready(pg);
  // yesterday's room finished after midnight: shown, but it is not today's best
  // the card and the result never start another room than the one they show
  await press(pg, 'daily');
  await pg.clock.setFixedTime(START + 24 * 36e5 + 5000);
  await press(pg, 'play');
  check(await st(pg) === 'daily' && (await frameText(pg)).lines.join().includes('23.12.2026'), 'a card left open past midnight shows the new day before it starts');
  await pg.evaluate((d) => { playDay(d, 'careful'); for (let i = 0; i < 70; i++) __pz.upd(1 / 60); }, dates[0]);
  await press(pg, 'again');
  check(await st(pg) === 'daily', '«ЩЕ РАЗ» on yesterday\'s result goes to today\'s card');
  await pg.evaluate((d) => __pz.day.start(d), dates[0]);
  await pg.clock.setFixedTime(START + 25 * 36e5);
  check(await pg.evaluate(() => __pz.day.best()) === null, 'the next day starts with no best');
  await pg.evaluate((d) => playDay(d, 'careful'), dates[0]);
  check(await pg.evaluate(() => __pz.day.best()) === null, 'yesterday\'s room does not become today\'s best');
  await p.ctx.close();

  // ---- a first-time player ----
  const n = await open();
  await n.page.goto(url); await ready(n.page);
  await press(n.page, 'daily'); await press(n.page, 'play');
  check(await st(n.page) === 'help', 'a first-time player sees the tutorial first');
  let help = '';
  for (let i = 0; i < 8 && await st(n.page) === 'help'; i++) { const f = await frameText(n.page); help += f.lines.join(' ') + ' '; if (f.hits.length) check(false, 'help: ' + f.hits.join(', ')); await n.page.keyboard.press('ArrowRight'); }
  check(help.includes('поверне') && !/рибк|КОМБО|бал|Смаколик|збереж|лазер/i.test(help), 'its own tutorial, without what this room does not have');
  check(await n.page.evaluate(() => __pz.st() === 'play' && !!__pz.G().daily), 'and then the room of the day, not the ordinary game');
  check(await n.page.evaluate(() => localStorage.getItem('pyrizhok_save')) === null && !await n.page.evaluate(() => __pz.SAVE().tut), 'the ordinary tutorial is still ahead');
  // ---- offline ----
  await n.page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((ok) => { navigator.serviceWorker.addEventListener('controllerchange', ok); setTimeout(ok, 5000); }); });
  await n.ctx.setOffline(true);
  await n.page.reload(); await ready(n.page);
  const off = await n.page.evaluate((d) => (__pz.SAVE().tut = 1, { room: JSON.stringify(__pz.day.make(d)), done: playDay(d, 'careful').done }), dates[7]);
  check(off.room === JSON.stringify(rooms[7]) && off.done, 'offline: the same room, and it can be finished');
  await n.ctx.close();
  check(!errors.length, `no console or page errors${errors.length ? ': ' + [...new Set(errors)].slice(0, 5).join(' | ').slice(0, 600) : ''}`);
} catch (e) {
  check(false, 'test crashed: ' + e.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
