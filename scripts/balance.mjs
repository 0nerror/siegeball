// AI-vs-AI balance report. Usage: npm run balance [-- repeats [difficulty [siege|classic]]]
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';

const N = process.argv[2] ?? '2', DIFF = process.argv[3] ?? 'pro', RULES = process.argv[4] ?? 'siege';
const SHARDS = Math.max(1, Math.min(8, availableParallelism()));
const dir = mkdtempSync(join(tmpdir(), 'siegeball-'));
const rows = (await Promise.all(Array.from({ length: SHARDS }, (_, i) => new Promise((ok, no) => {
  const OUT = join(dir, `${i}.json`);
  const p = spawn('npx', ['vitest', 'run', '--config', 'vitest.balance.config.ts', 'report'], {
    env: { ...process.env, SHARD: String(i), SHARDS: String(SHARDS), N, DIFF, RULES, OUT }, stdio: ['ignore', 'ignore', 'inherit'],
  });
  p.on('exit', (c) => (c ? no(new Error(`shard ${i} failed`)) : ok(JSON.parse(readFileSync(OUT, 'utf8')))));
})))).flat();
rmSync(dir, { recursive: true });

const T = {}, ev = {};
let ot = 0, len = 0, unfinished = 0, margin = 0;
for (const r of rows) {
  if (r.w === null) unfinished++;
  ot += r.ot; len += r.len; margin += Math.abs(r.s[0] - r.s[1]);
  [r.h, r.a].forEach((id, s) => {
    const t = (T[id] ??= { g: 0, w: 0, f: 0, a: 0 });
    t.g++; t.w += r.w === s; t.f += r.s[s]; t.a += r.s[1 - s];
  });
  for (const k in r.ev) ev[k] = (ev[k] ?? 0) + r.ev[k];
}
const per = (x) => (x / rows.length).toFixed(1);
console.log(`${rows.length} ${RULES} matches (${DIFF}), ${ot} overtime, ${unfinished} unfinished, avg ${per(len)}s, avg margin ${per(margin)}`);
for (const [id, t] of Object.entries(T)) console.log(id.padEnd(11), `win ${String(Math.round((100 * t.w) / t.g)).padStart(3)}%  for ${(t.f / t.g).toFixed(1)}  against ${(t.a / t.g).toFixed(1)}`);
console.log(Object.entries(ev).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${per(v)}`).join(' | '));
