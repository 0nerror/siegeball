// Browser tests against the production build, served from a sub-path like GitHub Pages.
//   npm run build && npm run test:browser [-- scenario ...]
// SLOW=5 throttles the CPU to imitate a weak machine; SHOTS=dir saves screenshots.
// Needs Playwright with Chromium: a global install, or `npm i --no-save playwright && npx playwright install chromium`.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { scenarios } from './scenarios.mjs';

const root = join(import.meta.dirname, '../..');
function playwright() {
  try { return createRequire(import.meta.url)('playwright'); } catch { /* fall through to a global copy */ }
  return createRequire(join(execSync('npm root -g').toString().trim(), '/'))('playwright');
}
const { chromium } = playwright();
const BASE = '/siegeball/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg' };
const server = createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const rel = normalize(p.slice(BASE.length) || 'index.html');
  if (!p.startsWith(BASE) || rel.startsWith('..')) { res.writeHead(404).end(); return; }
  try { const b = await readFile(join(root, 'dist', rel)); res.writeHead(200, { 'content-type': types[extname(rel)] ?? 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}${BASE}`;

const only = process.argv.slice(2);
const shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
async function run(name, fn) {
  const t0 = Date.now(), problems = [];
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  // SLOW=6 imitates a weak machine.
  if (process.env.SLOW) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) problems.push(`console ${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()} ${r.url()}`); });
  page.on('request', (r) => {
    if (/assets\/(characters|previews)\/|assets\/ui\//.test(r.url())) problems.push(`legacy art requested: ${r.url()}`);
    if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) problems.push(`external request: ${r.url()}`);
  });
  const log = [];
  try { await fn({ page, url, ctx, log: (s) => log.push(s), shot: (n) => shots ? page.screenshot({ path: join(shots, `${name}-${n}.png`) }) : null }); } catch (e) { problems.push(String(e.stack ?? e).split('\n').slice(0, 6).join('\n    ')); }
  if (problems.length && shots) await page.screenshot({ path: join(shots, `${name}-FAILED.png`) }).catch(() => {});
  if (problems.length) failed++;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  for (const l of log) console.log(`     ${l}`);
  for (const p of problems) console.log(`   ! ${p}`);
  await ctx.close();
}
const list = Object.entries(scenarios).filter(([n]) => !only.length || only.includes(n));
const jobs = [...list];
await Promise.all(Array.from({ length: 3 }, async () => { for (let j; (j = jobs.shift());) await run(...j); }));
await browser.close(); server.close();
console.log(failed ? `${failed} of ${list.length} failed` : `all ${list.length} passed`);
process.exit(failed ? 1 : 0);
