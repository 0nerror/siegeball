// Dev helper: node scripts/shot.mjs "<query>" outDir t1,t2,... [WxH]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [query, out, times, size = '1600x900'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width, height } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) console.log(m.type(), m.text().slice(0, 800)); });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(`http://localhost:5199/dev.html?${query}`);
await p.waitForFunction(() => window.dbg, null, { timeout: 60000 });
console.log('load ms', await p.evaluate(() => Math.round(window.dbg.load)));
let at = 0;
for (const t of times.split(',').map(Number)) {
  console.log(t, JSON.stringify(await p.evaluate((d) => window.dbg.run(d), t - at)));
  at = t;
  await p.screenshot({ path: `${out}-${t}.png` });
}
await b.close();
