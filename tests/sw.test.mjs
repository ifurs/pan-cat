#!/usr/bin/env node
// Unit checks for sw.js, run in a fake worker scope (no browser needed).
// The game shares its origin with other games (ifurs.github.io, the arcade at /pan-cat/), so the worker must
// answer only requests under its own folder and delete only its own older caches ("pan-cat-…").
//   node tests/sw.test.mjs      (part of npm test)
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { SHIP } from '../tools/build-site.mjs';

const src = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const own = src.match(/^const CACHE = '([^']+)';$/m)[1];
const core = vm.runInNewContext(src.match(/^const CORE = (\[[\s\S]*?\]);$/m)[1]);
const SW_URL = 'https://ifurs.github.io/pan-cat/sw.js';

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? '  ok  ' : '  FAIL'} ${msg}`); if (!ok) failed++; };

class FakeRequest {
  constructor(url, init = {}) { this.url = new URL(url, SW_URL).href; this.mode = init.mode || 'cors'; this.method = init.method || 'GET'; }
}
class FakeCache {
  constructor() { this.entries = new Map(); }
  key(k, ignoreSearch) { const u = new URL(typeof k === 'string' ? k : k.url, SW_URL); if (ignoreSearch) u.search = ''; return u.href; }
  async put(k, res) { this.entries.set(this.key(k), res); }
  async addAll(reqs) { for (const r of reqs) this.entries.set(this.key(r), { body: new URL(r.url).pathname }); }
  async match(k, o = {}) {
    const want = this.key(k, o.ignoreSearch);
    for (const [u, res] of this.entries) if (this.key(u, o.ignoreSearch) === want) return res;
  }
}
function loadWorker(names, online, answer) {
  const store = new Map(names.map((k) => [k, new FakeCache()]));
  const on = {};
  const self = { addEventListener: (t, fn) => { on[t] = fn; }, clients: { claim: async () => {} }, skipWaiting: async () => {}, location: new URL(SW_URL) };
  const caches = { keys: async () => [...store.keys()], delete: async (k) => store.delete(k), open: async (k) => { if (!store.has(k)) store.set(k, new FakeCache()); return store.get(k); } };
  const fetch = async (req) => { if (answer) return answer(req); if (!online) throw new Error('offline'); return { ok: true, status: 200, body: new URL(req.url).pathname, clone() { return this; } }; };
  vm.runInNewContext(src, { self, caches, URL, Request: FakeRequest, Response: class { constructor(b, i) { this.body = b; this.status = i && i.status; } }, fetch, setTimeout: (fn, ms, v) => setTimeout(fn, ms / 100, v) });
  return { store, on };
}
const lifecycle = async (w, type) => { let p; w.on[type]({ waitUntil: (x) => { p = x; } }); await p; };
// Returns undefined when the worker leaves the request to the browser (no respondWith).
const request = async (w, url, init) => {
  let res; const later = [];
  w.on.fetch({ request: new FakeRequest(url, init), respondWith: (p) => { res = p; }, waitUntil: (p) => later.push(p) });
  const out = res && await res; await Promise.all(later); return out;
};

// Activation deletes only this game's older caches.
{
  const w = loadWorker([own, 'pan-cat-v0', 'slovo-zakon-v8', 'kit-abc123', 'pan-catalog-1'], true);
  await lifecycle(w, 'activate');
  const left = [...w.store.keys()].sort();
  check(JSON.stringify(left) === JSON.stringify([own, 'kit-abc123', 'pan-catalog-1', 'slovo-zakon-v8'].sort()), `activate keeps other games' caches and drops pan-cat-v0 (${left.join(', ')})`);
  check(/^pan-cat-/.test(own), `the cache name keeps the pan-cat- prefix the cleanup relies on (${own})`);
}
// Requests outside /pan-cat/ (other games, other origins, POST) are not answered by this worker.
{
  const w = loadWorker([own], true);
  const foreign = ['/slovo-zakon/', '/slovo-zakon/index.html', '/', '/pan-cat-old/index.html', 'https://example.com/pan-cat/'];
  const answered = [];
  for (const u of foreign) if (await request(w, new URL(u, SW_URL).href, { mode: 'navigate' })) answered.push(u);
  if (await request(w, './', { method: 'POST' })) answered.push('POST ./');
  check(!answered.length, `requests outside its folder are left alone${answered.length ? ': answered ' + answered.join(', ') : ''}`);
  check(w.store.get(own).entries.size === 0, 'and nothing of theirs is cached');
}
// Online: the game is stored once as "./"; offline it opens from that copy, with or without a query string.
{
  const w = loadWorker([], true);
  await lifecycle(w, 'install');
  await request(w, './index.html', { mode: 'navigate' });
  const cached = await w.store.get(own).match('./');
  check(cached && cached.body === '/pan-cat/index.html', 'opening ./index.html refreshes the cached start page "./"');
  const off = loadWorker([], false);
  off.store.set(own, w.store.get(own));
  const a = await request(off, './?from=home', { mode: 'navigate' }), b = await request(off, './index.html', { mode: 'navigate' });
  check(a && a.body === '/pan-cat/index.html' && b && b.body === '/pan-cat/index.html', 'offline, ./?from=home and ./index.html get the cached game');
  const miss = await request(off, './nothing.txt');
  check(miss && miss.status === 503, 'offline, an uncached file gets a 503 instead of a network error');
}
// A server error or a connection that never answers opens the saved copy; without a copy the server's answer is shown.
{
  const saved = loadWorker([], true);
  await lifecycle(saved, 'install');
  const down = async () => ({ ok: false, status: 503, body: 'server error', clone() { return this; } });
  const err = loadWorker([], true, down); err.store.set(own, saved.store.get(own));
  const a = await request(err, './', { mode: 'navigate' });
  check(a && a.body === '/pan-cat/', 'a 503 from the server opens the saved game');
  const b = await request(loadWorker([], true, down), './', { mode: 'navigate' });
  check(b && b.body === 'server error', "with no saved copy the server's own error is shown");
  const hang = loadWorker([], true, () => new Promise(() => {})); hang.store.set(own, saved.store.get(own));
  let res; hang.on.fetch({ request: new FakeRequest('./', { mode: 'navigate' }), respondWith: (p) => { res = p; }, waitUntil: () => {} });
  const c = await Promise.race([res, new Promise((r) => setTimeout(r, 1000, null))]);
  check(c && c.body === '/pan-cat/', 'a connection that never answers opens the saved game');
}
// Every file the worker pre-caches exists and is published.
{
  const missing = core.filter((f) => f !== './' && !existsSync(new URL('../' + f, import.meta.url)));
  const unshipped = core.filter((f) => f !== './' && !SHIP.some((s) => f === s || f.startsWith(s + '/')));
  check(!missing.length && !unshipped.length, `pre-cached files exist and are in SHIP${missing.length ? '; missing ' + missing : ''}${unshipped.length ? '; not shipped ' + unshipped : ''}`);
  const man = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  const icons = man.icons.map((i) => i.src);
  check(man.start_url === './' && man.scope === './' && icons.every((i) => core.includes(i)) && man.icons.some((i) => i.purpose === 'maskable'), `manifest: relative start_url and scope, its icons are pre-cached, one maskable (${icons.join(', ')})`);
}
console.log(failed ? `\n${failed} sw check(s) failed` : '\nall sw checks passed');
process.exit(failed ? 1 : 0);
