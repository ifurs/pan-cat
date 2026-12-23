/* The save code on its own, in Node: the lines are taken out of index.html as they are, so nothing is copied. About 0.1 s.
 *  - today's best (`day`): what is better than what, only today's, damaged data, blocked and full storage, midnight;
 *  - the wardrobe save (`migrate`): old and damaged saves keep their fish and clothes;
 *  - the run in progress (`loadRun`), and what it pays (`payout`); a purchase (`buy`).
 * smoke.mjs and daily.mjs check the same in the real page. Run: node tests/saves.test.mjs */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const part = (from, to) => { // from the line that starts with `from` to the end of the line that starts with `to`
  const a = html.indexOf('\n' + from); assert.ok(a >= 0 && html.indexOf('\n' + from, a + 1) < 0, `one line starts with ${from}`);
  const b = to === from ? a : html.indexOf('\n' + to, a + 1); assert.ok(b >= 0, `${to} comes after ${from}`);
  return html.slice(a + 1, html.indexOf('\n', b + 1));
};
const SRC = [part('let SAVE=', 'function persist()'), part('const day=', '})();'), part("window.addEventListener('storage'", '}catch(_){}});'), part('const gameUrl=', 'const gameUrl='), part('function loadRun()', 'function loadRun()'),
  part('function clearRun()', 'function clearRun()'), part('function payout(g)', '  if(!g.retired)'), part('function owned(', 'function owned('), part('function buy(sl)', '}')].join('\n');

function page(stored = {}, { blocked = false, full = false } = {}) {
  const m = new Map(Object.entries(stored));
  const no = () => { throw new Error('SecurityError'); };
  const clock = { now: Date.parse('2026-12-22T10:00:00Z') };
  class At extends Date { constructor(...a) { super(...(a.length ? a : [clock.now])); } static now() { return clock.now; } }
  const localStorage = blocked ? { getItem: no, setItem: no, removeItem: no }
    : { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: full ? no : (k, v) => { m.set(k, String(v)); }, removeItem: (k) => m.delete(k) };
  const on = {}, location = { protocol: 'https:', hostname: 'games.kadryk.app', origin: 'https://games.kadryk.app', pathname: '/pan-cat/' };
  const box = vm.createContext({ location, window: { addEventListener: (n, f) => { on[n] = f; } }, localStorage, Date: At, Math, JSON, console });
  const lists = 'const ROOMS=Array.from({length:4},(_,i)=>({id:"r"+i})),IT={},GRAVS=[],MOODS={},WP={},uiSparks=[],G={cat:{}},sfx={party(){},nope(){},trill(){}};let best=0,newBest=false,savedRun=null,toast=null,muted=false;function music(){}function later(){}function sparkle(){}';
  vm.runInContext(`${lists}\n${SRC}\nglobalThis.out={day,get SAVE(){return SAVE},migrate,persist,loadRun,payout,buy,WP,get best(){return best},set best(v){best=v},get muted(){return muted},get savedRun(){return savedRun},gameUrl};`, box);
  const plain = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  return { m, clock, location, other: (key, newValue) => { if (key === null) m.clear(); else if (newValue === null) m.delete(key); else m.set(key, newValue); on.storage({ key, newValue }); }, day: { best: () => plain(box.out.day.best()), keep: (d, r) => box.out.day.keep(d, r), key: () => box.out.day.key() }, get save() { return plain(box.out.SAVE); }, persist: () => box.out.persist(), u: (...k) => box.out.day.u(...k), loadRun: () => plain(box.out.loadRun()), game: box.out };
}
const TODAY = '2026-12-22';
const win = (ms, lives = 2) => ({ done: true, broken: 8, of: 8, ms, lives }), loss = (broken, ms = 30000) => ({ done: false, broken, of: 8, ms, lives: 0 });

test('a finished room beats an unfinished one, then time decides, then the number of things pushed', () => {
  const p = page();
  assert.equal(p.day.best(), null);
  const steps = [[loss(3), true], [loss(3, 10), false], [loss(2), false], [loss(5), true], [win(60000), true], [loss(7), false], [win(60000), false], [win(60001), false], [win(41000, 1), true], [win(52000, 3), false]];
  let best = null;
  for (const [r, better] of steps) {
    assert.equal(p.day.keep(TODAY, r), better, JSON.stringify(r));
    if (better) best = r;
    assert.deepEqual(p.day.best(), best);
    assert.deepEqual(JSON.parse(p.m.get('pyrizhok_daily')), { v: 1, date: TODAY, best });
  }
  assert.equal(page().day.keep(TODAY, loss(0)), false, 'nothing pushed is no result');
});

test('only today counts, by UTC', () => {
  const p = page({ pyrizhok_daily: JSON.stringify({ v: 1, date: '2026-12-21', best: win(1000) }) });
  assert.equal(p.day.best(), null, 'yesterday’s best is not today’s');
  assert.equal(p.day.keep(TODAY, loss(1)), true, 'and stands in nobody’s way');
  p.clock.now = Date.parse('2026-12-22T23:59:59Z'); assert.equal(p.day.key(), TODAY); assert.deepEqual(p.day.best(), loss(1));
  p.clock.now = Date.parse('2026-12-23T00:00:00Z'); assert.equal(p.day.best(), null);
  assert.equal(p.day.keep(TODAY, win(5)), false, 'a room begun before midnight does not become the new day’s best');
  assert.equal(JSON.parse(p.m.get('pyrizhok_daily')).date, TODAY, 'and nothing is written over');
});

test('the numbers a room is drawn from never change: two players on two versions get the same room', () => {
  const { u } = page();
  assert.deepEqual([u(TODAY, 'grav'), u(TODAY, 'fake', 3), u('Пиріжок')].map((x) => Math.round(x * 2 ** 32)), [169339535, 3369824949, 3303099220]);
});

test('damaged data counts as none, whichever field it is', () => {
  const ok = { v: 1, date: TODAY, best: win(41000) };
  assert.deepEqual(page({ pyrizhok_daily: JSON.stringify(ok) }).day.best(), win(41000));
  const edge = [{ of: 1, broken: 1 }, { of: 99, broken: 99 }, { broken: 0 }, { ms: 0 }, { ms: 1e8 }, { lives: 0 }, { lives: 3 }];
  for (const b of edge) assert.ok(page({ pyrizhok_daily: JSON.stringify({ ...ok, best: { ...ok.best, ...b } }) }).day.best(), 'a possible result: ' + JSON.stringify(b));
  const bad = [{ of: 0, broken: 0 }, { of: 100 }, { broken: -1 }, { broken: 9 }, { ms: -1 }, { ms: 1e8 + 1 }, { ms: '5' }, { ms: null }, { lives: -1 }, { lives: 4 }, { done: 1 }, { done: null }];
  for (const b of bad) assert.equal(page({ pyrizhok_daily: JSON.stringify({ ...ok, best: { ...ok.best, ...b } }) }).day.best(), null, JSON.stringify(b));
  for (const text of ['', '{', '5', 'null', '[]', '{"v":2}', JSON.stringify({ ...ok, v: 2 }), JSON.stringify({ ...ok, best: null })]) assert.equal(page({ pyrizhok_daily: text }).day.best(), null, text);
});

test('with blocked or full storage the best lasts for the session; a better one from another tab still wins', () => {
  for (const how of [{ blocked: true }, { full: true }]) {
    const p = page({}, how);
    assert.equal(p.day.keep(TODAY, win(50000)), true);
    assert.equal(p.day.keep(TODAY, win(60000)), false);
    assert.deepEqual(p.day.best(), win(50000));
  }
  const p = page(); p.day.keep(TODAY, win(50000));
  p.m.set('pyrizhok_daily', JSON.stringify({ v: 1, date: TODAY, best: win(30000) })); // the other tab
  assert.deepEqual(p.day.best(), win(30000));
  assert.equal(p.day.keep(TODAY, win(40000)), false);
  p.m.set('pyrizhok_daily', JSON.stringify({ v: 1, date: TODAY, best: loss(2) }));
  assert.deepEqual(p.day.best(), win(50000), 'this tab remembers its own');
});

test('an old or damaged save keeps the fish and the wardrobe', () => {
  const load = (s) => page({ pyrizhok_save: typeof s === 'string' ? s : JSON.stringify(s) }).save;
  const fresh = page().save;
  assert.deepEqual([fresh.v, fresh.fish, fresh.owned, fresh.coat], [1, 0, [], 'ginger']);
  const old = { fish: 137, coat: 'black', eyes: 'blue', head: 'santa', neck: 'bow', owned: ['coat:black', 'head:santa'], skill: 0.7, tut: 1, muted: true };
  assert.deepEqual(load(old), { ...fresh, ...old, v: 1 }, 'a save from before versions');
  for (const [fish, want] of [['12', 12], [12.9, 12], [0, 0], [-1, 0], [null, 0], ['', 0], ['  ', 0], ['x', 0], [true, 0], [[5], 0], ['1e999', 0]]) assert.equal(load({ ...old, fish }).fish, want, 'fish ' + JSON.stringify(fish));
  for (const [skill, want] of [[0, 0], [1, 1], [1.01, 0.4], [-0.1, 0.4], [null, 0.4], ['0.5', 0.4]]) assert.equal(load({ ...old, skill }).skill, want, 'skill ' + skill);
  for (const owned of [null, 'coat:black', { 0: 'coat:black' }]) { const s = load({ ...old, owned }); assert.deepEqual([s.owned, s.fish], [[], 137]); }
  for (const text of ['', '{', 'null', '5', '"x"']) assert.deepEqual(load(text), fresh, text);
  const p = page({ pyrizhok_save: JSON.stringify(old) }); p.persist();
  assert.deepEqual(JSON.parse(p.m.get('pyrizhok_save')), p.save, 'what is written is what is read');
  assert.doesNotThrow(() => page({}, { full: true }).persist());
});

test('only a run that can go on is offered', () => {
  const run = { v: 1, lives: 2, room: 0, score: 97 }, load = (r) => page({ pyrizhok_run: typeof r === 'string' ? r : JSON.stringify(r) }).loadRun();
  assert.deepEqual(load(run), run); assert.ok(load({ ...run, room: 3, lives: 1 }));
  for (const bad of [{ ...run, lives: 0 }, { ...run, room: -1 }, { ...run, room: 4 }, { ...run, room: undefined }, { ...run, v: 2 }, '{', 'null', '']) assert.equal(load(bad), null, JSON.stringify(bad));
});

test('a purchase takes its price once, and only when there is enough', () => {
  const p = page({ pyrizhok_save: JSON.stringify({ fish: 30 }) }), hats = { key: 'head', list: [{ id: 'none', price: 0 }, { id: 'santa', price: 30 }, { id: 'crown', price: 1 }] };
  const buy = (id) => { p.game.WP.head = id; p.game.buy(hats); const s = JSON.parse(p.m.get('pyrizhok_save')); return [s.fish, s.head, (s.owned || []).join()]; };
  assert.deepEqual(buy('santa'), [0, 'santa', 'head:santa'], 'the last fish are enough');
  assert.deepEqual(buy('santa'), [0, 'santa', 'head:santa'], 'what is owned is not paid for again');
  assert.deepEqual(buy('crown'), [0, 'santa', 'head:santa'], 'one fish short is short');
  assert.equal(p.save.fish, 0);
});

test('a run pays its fish once, also when it is paid again at the end, and never from the room of the day', () => {
  const p = page({ pyrizhok_save: JSON.stringify({ fish: 100, skill: 0.5 }), pyrizhok_run: '{"v":1,"lives":1,"room":0}' }), g = { score: 150, broken: 4, skill: 1 };
  p.game.payout(g);
  assert.deepEqual([p.save.fish, g.fishGain, p.m.get('pyrizhok_best'), p.m.has('pyrizhok_run')], [114, 14, '150', false]);
  assert.ok(Math.abs(p.save.skill - 0.8) < 1e-9);
  p.m.set('pyrizhok_run', 'another tab'); g.score = 180; p.game.payout(g);
  assert.deepEqual([p.save.fish, p.m.get('pyrizhok_best'), p.m.get('pyrizhok_run')], [116, '180', 'another tab'], 'only the difference');
  assert.ok(Math.abs(p.save.skill - 0.8) < 1e-9, 'the skill moves once a run');
  p.game.payout({ score: 60, broken: 0, skill: 0.8 }); assert.equal(p.m.get('pyrizhok_best'), '180', 'a worse run is no record');
  const before = p.save; p.game.payout({ daily: {}, score: 9999, broken: 9, skill: 0 }); assert.deepEqual([p.save, p.m.get('pyrizhok_best')], [before, '180']);
});

test('what another tab saved is taken over: fish, clothes, sound, the record, the run', () => {
  const p = page({ pyrizhok_save: JSON.stringify({ fish: 5, coat: 'ginger' }) }), g = p.game;
  p.other('pyrizhok_save', JSON.stringify({ v: 1, fish: 40, coat: 'black', owned: ['coat:black'], muted: true }));
  assert.deepEqual([p.save.fish, p.save.coat, p.save.owned, g.muted], [40, 'black', ['coat:black'], true]);
  for (const bad of ['{', '5', 'null', '']) { p.other('pyrizhok_save', bad); assert.equal(p.save.fish, 40, 'damaged: ' + bad); }
  g.best = 90; p.other('pyrizhok_best', '120'); assert.equal(g.best, 120);
  p.other('pyrizhok_best', '70'); assert.equal(g.best, 120, 'a record never goes down');
  p.other('pyrizhok_run', '{"v":1,"lives":2,"room":1}'); assert.equal(g.savedRun.room, 1);
  p.m.set('pyrizhok_run', '{"v":1,"lives":2,"room":2}'); p.other('something-else', 'x'); assert.equal(g.savedRun.room, 1, 'a key of another game changes nothing');
  p.other('pyrizhok_run', null); assert.equal(g.savedRun, null);
  p.other('pyrizhok_run', '{"v":1,"lives":2,"room":1}'); p.other(null, null); assert.equal(g.savedRun, null, 'everything was cleared');
});

test('the shared text links to the copy being played when it is public, else to the main one', () => {
  const p = page(), at = (protocol, hostname) => { Object.assign(p.location, { protocol, hostname, origin: protocol + '//' + hostname }); return p.game.gameUrl(); }, main = 'https://ifurs.github.io/pan-cat/';
  assert.equal(at('https:', 'games.kadryk.app'), 'https://games.kadryk.app/pan-cat/'); assert.equal(at('https:', 'ifurs.github.io'), main);
  for (const [a, b] of [['http:', 'games.kadryk.app'], ['http:', 'localhost'], ['file:', ''], ['https:', 'preview.example'], ['https:', 'kadryk.app.evil.example'], ['https:', 'notkadryk.app']]) assert.equal(at(a, b), main, a + b);
});
