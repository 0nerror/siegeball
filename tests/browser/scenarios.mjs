import assert from 'node:assert/strict';

const press = async (p, ...keys) => { for (const k of keys) await p.keyboard.press(k); };
const text = (p, sel) => p.locator(sel).first().innerText();
const state = (p) => p.evaluate(() => { const m = siegeball.debug.match; return m && { phase: m.phase, now: m.now, clock: m.clock, score: [...m.score], period: m.period, controlled: [...m.controlled], holder: m.ball.holder, winner: m.winner }; });
const inMatch = (p) => p.waitForFunction(() => siegeball.inMatch && document.querySelector('.hud'), null, { timeout: 45000 });
/** Runs the real session loop without drawing, so a full match takes seconds. */
const fast = (p, seconds, until = 'false') => p.evaluate(([sec, cond]) => {
  const stop = new Function('m', `return ${cond}`), none = { render() {} };
  for (let i = 0; i < sec * 20; i++) { const s = siegeball.debug.session; if (!s || s.paused || stop(s.match)) return; s.frame(none, 0.05); }
}, [seconds, until]);
const menu = (p, name) => p.getByRole('button', { name }).first().click();
const open = async (p, url) => { await p.goto(url); await p.waitForSelector('.screen.title'); await p.evaluate(() => document.fonts.ready); };
/** Fake gamepads the page can poll; state is set from the test. */
const mockPads = (p) => p.addInitScript(() => {
  window.__pads = [];
  navigator.getGamepads = () => window.__pads.map((x) => x && ({ ...x, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: x.b.includes(i), value: x.b.includes(i) ? 1 : 0 })) }));
  window.__pad = (i, axes = [0, 0], b = []) => { window.__pads[i] = { index: i, id: `Mock ${i}`, connected: true, mapping: 'standard', axes: [...axes, 0, 0], b }; };
});
/** Wait for rendered frames rather than wall-clock time, so slow machines behave the same. */
const frames = (p, n = 3) => p.evaluate((k) => new Promise((done) => { let i = 0; const f = () => (++i > k ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const padTap = async (p, b, axes = [0, 0]) => { await p.evaluate(([x, a]) => __pad(0, a, x), [b, axes]); await frames(p); await p.evaluate(() => __pad(0)); await frames(p); };

export const scenarios = {
  /** Break wards, open the gate and breach it with a real key press, in the rendered game. */
  async siege({ page: p, url, shot, log }) {
    await open(p, url); await press(p, 'Enter'); await p.waitForSelector('.picker');
    await press(p, 'Enter'); await frames(p); await press(p, 'ArrowRight', 'Enter'); await p.waitForSelector('.setup');
    assert.equal(await p.getByRole('radio', { name: /^Siege/ }).getAttribute('aria-checked'), 'true');
    await p.getByRole('button', { name: 'Kick off' }).click(); await inMatch(p);
    await fast(p, 6, 'm.phase==="play"');
    assert.equal(await p.locator('.wards i').count(), 6);
    // Clear the pitch of everyone but one thrower at the edge of the ring, so the test is about the rules and not luck.
    await p.evaluate(() => { const m = siegeball.debug.match; for (const a of m.athletes) if (a.id !== 4) m.out.add(a.id); m.controlled[0] = 4; });
    const line = (x) => p.evaluate((x) => { const m = siegeball.debug.match, a = m.athletes[4]; a.state = 'move'; a.pos.x = x; a.pos.z = -8.5; a.vx = a.vz = 0; a.noCatchUntil = 0; m.controlled[0] = 4; m.gift(4); }, x);
    const hurl = async (steer) => {
      if (steer) await p.keyboard.down(steer);
      await p.keyboard.down('KeyJ');
      await p.waitForFunction(() => siegeball.debug.match.athletes[4].charge > 0.5, null, { timeout: 15000 });
      await p.keyboard.up('KeyJ'); if (steer) await p.keyboard.up(steer);
      await p.waitForFunction(() => siegeball.debug.match.ball.holder < 0, null, { timeout: 15000 });
    };
    const fort = () => p.evaluate(() => { const f = siegeball.debug.match.forts[1]; return { standing: f.standing, open: f.open, left: f.left }; });
    for (const [want, x, key] of [[2, 6, 'KeyS'], [1, -6, 'KeyW']]) {
      for (let k = 0; k < 6 && (await fort()).standing > want; k++) { await line(x); await hurl(key); await fast(p, 1.2, `m.forts[1].standing<=${want}`); }
      assert.equal((await fort()).standing, want);
      await frames(p, 4); await shot(`ward-${want}`);
    }
    assert.ok((await fort()).open, 'gate opened after two wards');
    await p.waitForSelector('.countdown:not([hidden])'); assert.ok(await p.locator('.booth').isVisible());
    await shot('gate');
    for (let k = 0; k < 8 && (await state(p)).score[0] === 0; k++) { await p.evaluate(() => { const f = siegeball.debug.match.forts[1]; if (!f.open) f.jam(); }); await line(0); await hurl(); await fast(p, 1.5, 'm.score[0]>0'); }
    assert.equal((await state(p)).score[0], 1, 'breach is one point'); await frames(p, 6); await shot('breach');
    await fast(p, 6, 'm.phase==="play"');
    assert.equal((await fort()).standing, 3, 'fortress rebuilt');
    log('two wards, one gate, one breach, all thrown with the keyboard');
  },

  /** The default layout: left click passes, right click throws, middle click switches, space tackles. */
  async mouse({ page: p, url, shot }) {
    await open(p, url); await press(p, 'Enter', 'Enter', 'Enter', 'Enter'); await inMatch(p);
    await fast(p, 6, 'm.phase==="play"');
    await p.evaluate(() => { window.menus = 0; window.addEventListener('contextmenu', (e) => { if (!e.defaultPrevented) window.menus++; }); });
    await p.mouse.move(480, 300);
    // Our side only, so nobody interferes.
    const alone = (id) => p.evaluate((id) => { const m = siegeball.debug.match; for (const a of m.athletes) if (a.side === 1) m.out.add(a.id); const a = m.athletes[id]; a.state = 'move'; a.noCatchUntil = 0; m.controlled[0] = id; m.gift(id); }, id);
    await alone(4); await frames(p, 4); assert.match(await text(p, '.prompts'), /Left click\s*Pass.*Right click\s*Hold to throw.*Space\s*Dodge/s); await shot('prompts');
    await p.mouse.click(480, 300); await p.waitForFunction(() => siegeball.debug.match.ball.holder !== 4, null, { timeout: 5000 });
    assert.equal(await p.evaluate(() => siegeball.debug.match.ball.thrower), 4, 'left click passes');
    await fast(p, 3, 'm.ball.holder>=0'); await alone(4);
    await p.mouse.down({ button: 'right' }); await p.waitForFunction(() => siegeball.debug.match.athletes[4].state === 'charge' && siegeball.debug.match.athletes[4].charge > 0.3, null, { timeout: 15000 });
    await p.mouse.up({ button: 'right' }); await p.waitForFunction(() => siegeball.debug.match.ball.holder < 0, null, { timeout: 15000 });
    assert.equal(await p.evaluate(() => window.menus), 0, 'no browser menu over the pitch');
    // Give the stone to the other side, far away, then swap and tackle.
    await p.evaluate(() => { const m = siegeball.debug.match; m.out.delete(9); const h = m.athletes[9]; h.state = 'move'; h.noCatchUntil = 0; m.gift(9); m.controlled[0] = 1; for (const a of m.side(0)) a.state = 'move'; });
    await p.mouse.click(480, 300, { button: 'middle' }); await p.waitForFunction(() => siegeball.debug.match.controlled[0] !== 1, null, { timeout: 5000 });
    await p.evaluate(() => { const m = siegeball.debug.match, a = m.athletes[m.controlled[0]]; a.state = 'move'; window.swung = false; const e = m.emit.bind(m); m.emit = (x) => { if (x.type === 'windup' && x.who === m.controlled[0]) window.swung = true; e(x); }; });
    await p.keyboard.down('Space'); await p.waitForFunction(() => window.swung, null, { timeout: 5000 }); await p.keyboard.up('Space');
    assert.equal(await p.locator('.pause').count(), 0);
  },

  /** A phone: thumbs only, from the title screen to a throw, a pause, a turned screen and a borrowed gamepad. */
  async touch({ page: desk, url, ctx, shot, log }) {
    await open(desk, url);
    assert.equal(await desk.evaluate(() => siegeball.input.local), 'keyboard', 'a desktop is not a phone');
    const phone = await ctx.browser().newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    const p = await phone.newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message));
    const snap = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/touch-${n}.png` }); };
    await mockPads(p); await open(p, url);
    const cdp = await phone.newCDPSession(p);
    const touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    const spot = async (sel) => { const b = await p.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const me = () => p.evaluate(() => { const m = siegeball.debug.match, a = m.athletes[4]; return { state: a.state, charge: a.charge, x: a.pos.x, z: a.pos.z, sprinting: a.sprinting, has: m.hasBall(a), mine: m.controlled[0] }; });
    const pad = p.locator('.touchpad');
    assert.equal(await p.locator('.notes').count(), 0, 'no warning about phones');
    for (const b of await p.locator('.pennant').all()) { const r = await b.boundingBox(); assert.ok(r.y + r.height <= 390, 'every menu entry fits on a phone'); }
    await p.locator('.pennant').first().tap(); await p.locator('.btn.primary').tap(); await p.locator('.btn.primary').tap();
    await p.getByRole('button', { name: 'Kick off' }).tap(); await inMatch(p); await frames(p);
    assert.ok(await pad.isVisible()); assert.ok(!(await p.locator('.prompts').isVisible()), 'no key names on a phone'); assert.ok(!(await p.locator('.tp-btn.special').isVisible()));
    await fast(p, 6, 'm.phase==="play"');
    // One runner alone on the pitch, so this is about the thumbs and not luck.
    await p.evaluate(() => { const m = siegeball.debug.match; for (const a of m.athletes) if (a.id !== 4) m.out.add(a.id); const a = m.athletes[4]; a.state = 'move'; a.pos.x = 0; a.pos.z = 6; a.vx = a.vz = 0; m.controlled[0] = 4; m.gift(4); });
    await frames(p);
    // The stick appears where the thumb lands. Inside the ring runs, past it sprints.
    await touch('touchStart', [180, 280, 1]); await touch('touchMove', [215, 280, 1]);
    await p.waitForFunction(() => siegeball.debug.match.athletes[4].pos.z < 5.5, null, { timeout: 15000 });
    assert.equal((await me()).sprinting, false);
    await touch('touchMove', [262, 280, 1]); await p.waitForFunction(() => siegeball.debug.match.athletes[4].sprinting, null, { timeout: 15000 }); await snap('sprint');
    // Second thumb: hold to charge, let go to throw, while the first keeps steering.
    const main = await spot('.tp-btn.main');
    await touch('touchStart', [262, 280, 1], [...main, 2]);
    await p.waitForFunction(() => siegeball.debug.match.athletes[4].charge > 0.4, null, { timeout: 15000 }); await snap('throw');
    await touch('touchEnd', [262, 280, 1]); await p.waitForFunction(() => siegeball.debug.match.ball.holder < 0, null, { timeout: 15000 });
    await touch('touchEnd'); await frames(p);
    assert.deepEqual(await p.evaluate(() => { const s = siegeball.input.sample('auto'); return [s.x, s.y, s.shoot, s.sprint]; }), [0, 0, false, false], 'nothing stuck down');
    // A tap on the bare pitch is not a left click.
    await p.evaluate(() => { const m = siegeball.debug.match; m.athletes[4].state = 'move'; m.gift(4); }); await frames(p);
    await touch('touchStart', [440, 200, 3]); await touch('touchEnd'); await frames(p, 6);
    assert.equal(await p.evaluate(() => siegeball.input.held('pass')), false); assert.ok((await me()).has, 'still holding the stone');
    assert.equal(await p.evaluate(() => siegeball.input.lastDevice), 'touch');
    // A button renamed under a finger still lets go of what it pressed.
    await touch('touchStart', [...main, 4]); await p.evaluate(() => { const m = siegeball.debug.match; m.out.delete(6); m.gift(6); }); await frames(p);
    assert.equal(await p.locator('.tp-btn.main b').textContent(), 'Switch');
    await touch('touchEnd'); await frames(p); assert.equal(await p.evaluate(() => siegeball.input.held('shoot') || siegeball.input.held('switch')), false);
    await p.evaluate(() => { siegeball.debug.match.momentum[0] = 100; }); await frames(p); assert.ok(await p.locator('.tp-btn.special').isVisible()); await snap('special');
    // Pausing hides the controls and lets go of them.
    await touch('touchStart', [180, 280, 5]); await touch('touchMove', [230, 280, 5]);
    await touch('touchStart', [230, 280, 5], [...(await spot('.tp-pause')), 6]); await p.waitForSelector('.pause'); await frames(p);
    assert.ok(!(await pad.isVisible())); assert.equal(await p.evaluate(() => siegeball.input.sample('auto').x), 0);
    await touch('touchEnd'); await p.getByRole('button', { name: 'Resume' }).tap(); await frames(p); assert.ok(await pad.isVisible());
    // Turned upright it waits; turned back it carries on.
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForSelector('.pause .warn'); await snap('upright');
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForFunction(() => !document.querySelector('.pause'));
    // Halftime moves on with a tap anywhere.
    await p.evaluate(() => { siegeball.debug.match.clock = 0.05; }); await fast(p, 8, 'm.phase==="halftime"'); await fast(p, 1); await p.waitForSelector('.halftime'); await frames(p); await snap('halftime');
    assert.match(await text(p, '.halftime .foot'), /Tap/); assert.ok(!(await p.locator('.tp-btn.main').isVisible())); assert.ok(await p.locator('.tp-pause').isVisible()); await touch('touchStart', [420, 200, 7]); await touch('touchEnd');
    await p.waitForFunction(() => siegeball.debug.match.phase !== 'halftime', null, { timeout: 3000 });
    // A gamepad takes over, and the screen takes it back.
    await padTap(p, [], [1, 0]); assert.ok(!(await pad.isVisible()), 'hidden while a gamepad is in use');
    await touch('touchStart', [440, 200, 8]); await touch('touchEnd'); await frames(p); assert.ok(await pad.isVisible());
    await press(p, 'KeyW'); await frames(p); assert.ok(!(await pad.isVisible()), 'hidden for a keyboard');
    await p.evaluate(() => siegeball.title()); await p.locator('.pennant', { hasText: 'Practice' }).tap(); await p.locator('.poster', { hasText: 'Lessons' }).tap(); await inMatch(p); await fast(p, 6, 'm.phase==="play"'); await frames(p);
    assert.match(await text(p, '.lesson'), /Left thumb/i); await snap('lesson');
    await p.getByRole('button', { name: 'Skip lesson' }).tap(); await frames(p, 6); assert.match(await text(p, '.lesson'), /past the edge of the ring/);
    assert.deepEqual(errors, []);
    await phone.close(); void shot;
    log('title to throw, pause, rotation, halftime and lessons with thumbs only');
  },

  /** Every team's drawn motion reaches a real match, and the match survives without it. */
  async art({ page: p, url, ctx, shot, log }) {
    const start = async (home, away) => {
      await open(p, url); await press(p, 'Enter'); await p.waitForSelector('.picker');
      for (const i of [home, away]) { await p.locator('.slice').nth(i).focus(); await press(p, 'Enter'); await frames(p); }
      await p.waitForSelector('.setup');
      await p.getByRole('button', { name: 'Kick off' }).click(); await inMatch(p); await fast(p, 6, 'm.phase==="play"'); await frames(p, 6);
    };
    const drawn = () => p.evaluate(() => { const { view, match } = siegeball.debug; return [0, 5].map((i) => { const s = view.athletes[i].sprites.anims; const id = match.cfg.teams[i ? 1 : 0].id, own = ['ironjaw', 'scrapheap'].includes(id); // lopsided armour: both sides drawn
      return [id, ['run', 'windup', 'throw', 'tackle', 'stagger', 'fall', 'knockout', 'getup', 'fall2', 'knockout2', 'getup2', 'shock', 'catch', 'dodge', 'leap', 'special'].filter((a) => s.has(a, 'E') && (!own || a === 'run' || (s.has(a, 'W') && !s.resolve(a, 'W', 'W', -1).mirror))).length + ['celebrate', 'victory', 'sulk', 'defeat'].filter((a) => s.has(a, 'S')).length + ['windup', 'throw', 'tackle'].filter((a) => s.has(a, 'S') && s.has(a, 'N')).length]; }); });
    const seen = {};
    for (const [h, a] of [[0, 1], [2, 3], [4, 5]]) { await start(h, a); for (const [t, n] of await drawn()) seen[t] = n; await shot(`${h}${a}`); }
    assert.equal(Object.keys(seen).length, 6); assert.ok(Object.values(seen).every((n) => n === 23), JSON.stringify(seen));
    // A knockout: up in the air, down on the ground, and back up at the end. Then the final whistle.
    const showing = (id) => p.evaluate((id) => siegeball.debug.view.athletes[id].anim.current.replace('2', ''), id);
    await p.evaluate(() => { const m = siegeball.debug.match; for (const a of m.athletes) if (a.id !== 7) m.out.add(a.id); m.stagger(m.athletes[7], 0, 1, 5, true); siegeball.debug.session.paused = false; });
    const till = async (t) => { await p.evaluate((t) => { const s = siegeball.debug.session, a = s.match.athletes[7]; for (let i = 0; i < 400 && a.state === 'down' && a.t < t; i++) s.frame({ render() {} }, 1 / 60); }, t); };
    await till(0.4); assert.equal(await showing(7), 'fall'); assert.ok(await p.evaluate(() => siegeball.debug.match.athletes[7].pos.y > 0.3));
    await till(1.6); assert.equal(await showing(7), 'knockout'); await till(3.7); assert.equal(await showing(7), 'getup');
    // Catch, dodge, leap and special move: each shows its drawings in order, and the stone sits in the drawn hands.
    const moves = await p.evaluate(() => {
      const s = siegeball.debug.session, m = s.match, v = siegeball.debug.view, a = m.athletes[7], c = m.athletes[6], got = {};
      const calm = { mx: 0, mz: 0, pass: 'none', shoot: false, tackle: false, sprint: false, special: false, leap: false };
      const reset = (q, z) => { q.state = 'move'; q.t = 0; q.vx = q.vz = q.vy = 0; q.pos.x = 3; q.pos.y = 0; q.pos.z = z; q.noCatchUntil = 0; };
      m.out.delete(6);
      const film = (name, ready, go, n, vz = null, as = name) => {
        // Facing right: towards -z.
        for (let i = 0; i < 6; i++) { reset(a, 4); reset(c, -5); a.facing = Math.PI; c.facing = 0; ready(); s.frame({ render() {} }, 1 / 60); }
        reset(a, 4); reset(c, -5); a.facing = Math.PI; ready(); go(); const list = []; let far = 0;
        for (let i = 0; i < n; i++) { if (vz !== null && (vz === 0 || m.ball.holder === 7)) { a.vx = 0; a.vz = vz; } s.frame({ render() {} }, 1 / 60); const A = v.athletes[7].anim; if (A.current !== name) { if (list.length) break; continue; } if (list.at(-1) !== A.index) list.push(A.index); if (m.ball.holder === 7) far = v.athletes[7].hand ? Math.max(far, v.athletes[7].hand.distanceTo(v.athletes[7].world)) : 99; }
        got[as] = [list.join(''), far > 0 && far < 5];
      };
      const pass = () => m.pass(c, { ...calm, pass: 'flat', mz: 1 });
      film('catch', () => m.gift(6), pass, 90, 0); film('catch', () => m.gift(6), pass, 90, -7, 'grab');
      film('dodge', () => m.gift(7), () => m.tryDodge(a, { ...calm, mz: -1 }), 40);
      film('special', () => { m.gift(7); m.momentum[1] = 100; }, () => m.trySpecial(a), 90);
      film('leap', () => m.gift(6), () => m.act(a, { ...calm, leap: true }), 90);
      return got;
    });
    assert.ok(moves.grab[0].endsWith('2') && moves.grab[1], `a runner only makes a quick grab: ${moves.grab}`); // standing drawings would slide
    assert.deepEqual([moves.catch, moves.dodge, moves.leap[0], moves.special], [['0123', true], ['0123', true], '0123', ['0123', true]], JSON.stringify(moves));
    // Straight toward the viewer and straight away: the front and rear drawings, with contact on the real hit.
    const ends = await p.evaluate(() => {
      const s = siegeball.debug.session, m = s.match, a = m.athletes[7], F = siegeball.debug.view.athletes[7], step = () => s.frame({ render() {} }, 1 / 60), got = {};
      const calm = { mx: 0, mz: 0, pass: 'none', shoot: false, tackle: false, sprint: false, special: false, leap: false };
      m.out.add(6);
      for (const [d, x] of [['S', 1], ['N', -1]]) {
        const which = (act) => { const i = F.sprites.anims.get(act, d).frames.findIndex((f) => f.frame === F.frame); return i < 0 ? '' : i; };
        const stand = () => { a.state = 'move'; a.t = 0; a.vx = a.vz = a.vy = 0; a.pos.x = 0; a.pos.y = 0; a.pos.z = 4; a.facing = x * Math.PI / 2; };
        const film = (n, act) => { let list = ''; for (let i = 0; i < n; i++) { step(); const k = which(act); if (k !== '' && !list.endsWith(k)) list += k; if (a.state === 'recover' && !got[`${d} hit`]) got[`${d} hit`] = which('tackle'); } return list; };
        for (let i = 0; i < 6; i++) { stand(); step(); }
        m.startTackle(a, { ...calm, mx: x }); got[`${d} tackle`] = film(60, 'tackle');
        for (let i = 0; i < 6; i++) { stand(); m.gift(7); step(); }
        stand(); m.gift(7); a.state = 'charge'; a.charge = 0; let list = '';
        for (let i = 0; i < 40; i++) { a.state = 'charge'; a.charge = Math.min(1, i / 36); a.vx = a.vz = 0; a.facing = x * Math.PI / 2; m.fuse = 0; const act = m.act; m.act = () => {}; step(); m.act = act; const k = which('windup'); if (k !== '' && !list.endsWith(k)) list += k; if (!F.hand) list += '!'; }
        got[`${d} windup`] = list;
      }
      return got;
    });
    for (const d of ['S', 'N']) assert.deepEqual([ends[`${d} tackle`], ends[`${d} hit`], ends[`${d} windup`]], ['01234567', 4, '0123'], JSON.stringify(ends));
    await p.evaluate(() => { const m = siegeball.debug.match; m.out.clear(); m.stagger(m.athletes[8], 0, 1, 5, true); m.concede(1); }); await fast(p, 1);
    assert.deepEqual([await showing(0), await showing(1), await showing(5), await showing(6)], ['victory', 'celebrate', 'defeat', 'sulk']); await shot('whistle');
    await fast(p, 4); assert.equal(await showing(8), 'sulk', 'whoever was out cold joins in');
    p.removeAllListeners('console'); p.removeAllListeners('response'); // the failures below are ours
    await ctx.route('**/animation-*/**', (r) => r.abort());
    await start(0, 4); assert.deepEqual((await drawn()).map((x) => x[1]), [0, 0]);
    await fast(p, 20); await frames(p, 4); assert.ok((await state(p)).now > 10); await ctx.unroute('**/animation-*/**');
    log('six teams with drawn runs, throws and tackles from every side, falls, wins, losses, catches, dodges, leaps and special moves; plays on with key poses when they fail to load');
  },

  /** The original rules still play through, with the gate mouths always open and no wards. */
  async classic({ page: p, url, shot, log }) {
    await open(p, url); await press(p, 'Enter'); await p.waitForSelector('.picker');
    await press(p, 'Enter'); await frames(p); await press(p, 'ArrowRight', 'Enter'); await p.waitForSelector('.setup');
    await p.getByRole('radio', { name: /^Classic/ }).click(); await p.getByRole('radio', { name: '1 min' }).click();
    await p.getByRole('button', { name: 'Kick off' }).click(); await inMatch(p);
    await fast(p, 8, 'm.phase==="play"'); await frames(p, 4); await shot('play');
    assert.equal(await p.evaluate(() => siegeball.debug.match.siege), false);
    assert.equal(await p.locator('.wards i').count(), 0);
    await fast(p, 200, 'm.phase==="halftime"'); await press(p, 'Space'); await fast(p, 900, 'm.phase==="finished"');
    const end = await state(p); assert.equal(end.phase, 'finished'); log(`classic final ${end.score.join(' to ')}`);
    await fast(p, 4); await p.waitForSelector('.results');
  },

  /** Sound starts from a real key press, is audible, and never outlives the match. */
  async sound({ page: p, url, log }) {
    await open(p, url);
    const mix = (f) => p.evaluate(`(() => { const x = siegeball.debug.mixer; return ${f}; })()`);
    const loud = () => p.evaluate(async () => { const x = siegeball.debug.mixer; x.level(); let top = 0; for (let i = 0; i < 24; i++) { await new Promise((r) => setTimeout(r, 25)); top = Math.max(top, x.level()); } return top; });
    assert.equal(await mix('x.running'), false, 'silent until the player does something');
    await press(p, 'Enter'); await p.waitForFunction(() => siegeball.debug.mixer.running && siegeball.debug.mixer.clipCount > 0, null, { timeout: 15000 });
    assert.equal(await mix('x.clipCount'), 16); assert.equal(await mix('x.activeLoops'), 0);
    // Start straight away with the loop requested before anything else.
    await p.waitForSelector('.picker'); await press(p, 'Enter'); await frames(p); await press(p, 'ArrowRight', 'Enter');
    await p.getByRole('button', { name: 'Kick off' }).click(); await inMatch(p);
    await p.waitForFunction(() => siegeball.debug.mixer.activeLoops === 1, null, { timeout: 10000 });
    await fast(p, 6, 'm.phase==="play"');
    // Hold play still and let the kickoff cheer fade, so only the crowd bed is left.
    await p.evaluate(() => { const m = siegeball.debug.match; window.__step = m.step; m.step = () => {}; });
    await p.waitForTimeout(6000);
    const bed = await loud(); assert.ok(bed > 0.002, `crowd audible (${bed.toFixed(4)})`);
    // The heaviest tackle in the game against a quiet moment.
    await p.evaluate(() => { const { match: m, session: s } = siegeball.debug; s.hooks.onEvent({ type: 'hit', who: 1, target: 6, big: true, dislodged: true }); s.hooks.onEvent({ type: 'knockout', who: 1, target: 6 }); void m; });
    const hit = await loud(); assert.ok(hit > bed * 1.8, `big hit (${hit.toFixed(3)}) stands out from the crowd (${bed.toFixed(3)})`);
    await p.evaluate(() => { delete siegeball.debug.match.step; });
    await press(p, 'Escape'); await p.waitForSelector('.pause'); await p.waitForTimeout(700);
    const paused = await loud(); assert.ok(paused < 0.0005, `paused is quiet (${paused})`);
    await menu(p, 'Settings'); await p.getByRole('tab', { name: 'Sound' }).click();
    await p.getByRole('radiogroup', { name: /Mute/ }).getByRole('radio', { name: 'On' }).click();
    await press(p, 'Escape', 'Escape'); await p.waitForFunction(() => !siegeball.debug.session.paused); await p.waitForTimeout(500);
    const muted = await loud(); assert.ok(muted < 0.0005, `muted is silent (${muted})`);
    await p.evaluate(() => { siegeball.settings.muted = false; siegeball.settings.crowd = 0.1; siegeball.applySettings(); }); await p.waitForTimeout(400);
    assert.equal(await mix('x.activeLoops'), 1, 'still exactly one crowd');
    await p.evaluate(() => siegeball.rematch()); await p.waitForFunction(() => siegeball.debug.match?.now < 3, null, { timeout: 45000 }); await p.waitForTimeout(700);
    assert.equal(await mix('x.activeLoops'), 1, 'one crowd after a rematch');
    await p.evaluate(() => siegeball.title()); await p.waitForTimeout(900);
    const left = await loud(); assert.ok(left < 0.0005 && await mix('x.activeLoops') === 0, `nothing plays on the title screen (${left})`);
    log(`crowd ${bed.toFixed(3)}, big hit ${hit.toFixed(3)}, paused ${paused.toFixed(4)}, muted ${muted.toFixed(4)}`);
  },

  /** Keyboard only, from the title to a result and into a rematch. */
  async exhibition({ page: p, url, shot, log }) {
    await open(p, url); await shot('1-title');
    await press(p, 'Enter'); await p.waitForSelector('.picker');
    await press(p, 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Enter');
    await p.waitForSelector('.slice:disabled');
    assert.equal(await text(p, '.slice:disabled'), 'Your team');
    await press(p, 'ArrowRight', 'Enter'); await p.waitForSelector('.setup');
    await p.getByRole('radio', { name: '1 min' }).click();
    await p.getByRole('radio', { name: /Silverbough/ }).click();
    await shot('2-setup');
    await p.getByRole('button', { name: 'Kick off' }).click(); await inMatch(p);
    await fast(p, 5, 'm.phase==="play"');
    // Real key presses drive the athlete.
    const before = await p.evaluate(() => { const m = siegeball.debug.match; return m.athletes[m.controlled[0]].pos.z; });
    // Everyone starts facing right, so turn left. Wait for the turn: counting frames lets a slow machine play on into a tackle.
    const facesLeft = () => { const m = siegeball.debug.match; return Math.abs(m.athletes[m.controlled[0]].facing) < 0.3; };
    assert.equal(await p.evaluate(facesLeft), false);
    await p.keyboard.down('KeyA'); await p.waitForFunction(facesLeft, null, { timeout: 8000 }); await p.keyboard.up('KeyA');
    log(`first athlete started at z ${before.toFixed(1)}`);
    // Charge and release a shot.
    await p.evaluate(() => { const m = siegeball.debug.match; if (m.phase === 'play') m.gift(4); });
    await p.keyboard.down('KeyJ');
    await p.waitForFunction(() => siegeball.debug.match.athletes.slice(0, 5).some((a) => a.state === 'charge') || siegeball.debug.match.ball.holder !== 4, null, { timeout: 8000 });
    await shot('3-charge');
    await p.keyboard.up('KeyJ');
    await fast(p, 200, 'm.phase==="halftime"');
    await p.waitForSelector('.halftime'); await shot('4-halftime');
    assert.equal((await state(p)).period, 2);
    await fast(p, 1); await press(p, 'Space');
    await fast(p, 12, 'm.phase==="play"'); assert.equal(await p.locator('.halftime').count(), 0);
    await fast(p, 900, 'm.phase==="finished"');
    const end = await state(p); assert.equal(end.phase, 'finished'); assert.notEqual(end.score[0], end.score[1]);
    log(`final ${end.score.join(' to ')} in period ${end.period}`);
    await fast(p, 4); await p.waitForSelector('.results'); await shot('5-results');
    assert.equal(await text(p, '.results h1'), end.score[0] > end.score[1] ? 'Victory' : 'Defeat');
    // The teams stand either side of the sheet, each on the side of its own score, and neither covers a button.
    await p.waitForFunction(() => { const i = [...document.querySelectorAll('.aftermath .outcome')]; return i.length === 2 && i.every((x) => x.complete && x.naturalWidth === 1024); }, null, { timeout: 15000 });
    const [homeWon, art] = [end.score[0] > end.score[1], await p.evaluate(() => { const ids = siegeball.debug.match.cfg.teams.map((t) => t.id); return ['.left', '.right'].map((s, i) => document.querySelector(`.aftermath ${s}`).src.split('/').pop() === `${ids[i]}-victory.webp` ? 'won' : document.querySelector(`.aftermath ${s}`).src.split('/').pop() === `${ids[i]}-defeat.webp` ? 'lost' : 'wrong'); })];
    assert.deepEqual(art, homeWon ? ['won', 'lost'] : ['lost', 'won']);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage['siegeball.save']).records.played), 1);
    await press(p, 'Enter'); await p.waitForFunction(() => siegeball.debug.match?.now < 5 && siegeball.debug.match.phase === 'warmup', null, { timeout: 45000 });
    assert.deepEqual((await state(p)).score, [0, 0]);
    await press(p, 'Escape'); await p.waitForSelector('.pause');
    await menu(p, 'Leave match'); await menu(p, 'Leave without'); await p.waitForSelector('.screen.title');
    assert.equal(await p.evaluate(() => siegeball.inMatch), false);
  },

  /** Pause, blur, resize, live settings, rebinding and persistence. */
  async settings({ page: p, url, shot }) {
    await open(p, url);
    await menu(p, 'Settings'); await p.waitForSelector('.settings'); await shot('sound');
    await p.getByRole('tab', { name: 'Video' }).click();
    const row = (n) => p.locator('.row', { hasText: n });
    await row('Reduced motion').getByRole('radio', { name: 'On' }).click();
    await row('Graphics').getByRole('radio', { name: 'Low' }).click();
    await p.getByRole('tab', { name: 'Controls' }).click(); await shot('controls');
    assert.deepEqual([await text(p, '[data-action=pass]'), await text(p, '[data-action=shoot]'), await text(p, '[data-action=switch]')], ['Left click or L', 'Right click or J', 'Middle click or Q']);
    // Mouse buttons can be bound too, and the click that binds one must not start listening again.
    const special = p.locator('[data-action=special]');
    await special.click(); assert.match(await special.innerText(), /Press a key/); await special.click({ button: 'middle' }); await p.waitForTimeout(120);
    assert.equal(await special.innerText(), 'Middle click'); assert.equal(await text(p, '[data-action=switch]'), 'Q');
    await special.click(); await special.click(); await p.waitForTimeout(120);
    assert.equal(await special.innerText(), 'Left click');
    await p.getByRole('button', { name: 'Restore default controls' }).click(); assert.equal(await special.innerText(), 'E');
    await p.locator('[data-action=tackle]').click(); await press(p, 'KeyL');
    assert.equal(await text(p, '[data-action=tackle]'), 'L or K');
    await press(p, 'Escape'); await p.waitForSelector('.screen.title'); await p.waitForTimeout(100);
    await p.reload(); await p.waitForSelector('.screen.title');
    const s = await p.evaluate(() => siegeball.settings);
    assert.deepEqual([s.reducedMotion, s.quality, s.keys.tackle[0]], [true, 'low', 'KeyL']);

    await press(p, 'Enter', 'Enter', 'Enter', 'Enter'); await inMatch(p);
    assert.equal(await p.evaluate(() => siegeball.debug.view.timeScale), 1);
    await fast(p, 6, 'm.phase==="play"'); await frames(p);
    assert.match(await text(p, '.prompts'), /L\s*Tackle|Left click/);
    await p.setViewportSize({ width: 720, height: 900 }); await frames(p);
    const c = await p.evaluate(() => { const b = document.querySelector('.stage').getBoundingClientRect(); return [b.width, b.height, siegeball.debug.view.camera.aspect]; });
    assert.deepEqual([c[0], c[1]], [720, 900]); assert.ok(Math.abs(c[2] - 0.8) < 0.01); await shot('portrait');
    await p.setViewportSize({ width: 960, height: 540 });
    await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await p.waitForSelector('.pause');
    const t0 = (await state(p)).now; await frames(p, 6); assert.equal((await state(p)).now, t0, 'time stops while paused');
    await shot('paused');
    await menu(p, 'Settings'); await p.waitForSelector('.settings'); await press(p, 'Escape'); await p.waitForSelector('.pause');
    await press(p, 'Escape'); await frames(p, 6); assert.ok((await state(p)).now > t0, 'resumes');
  },

  /** Corrupt and old saves in a real browser. */
  async saves({ page: p, url }) {
    await p.addInitScript(() => { if (!sessionStorage.seen) { sessionStorage.seen = 1; localStorage['siegeball.save'] = '{"version":2,"sett'; } });
    await open(p, url);
    assert.match(await text(p, '.notes'), /could not be read/);
    await p.evaluate(() => { localStorage['siegeball.save'] = JSON.stringify({ version: 1, settings: { volume: 0.4 }, records: { played: 3 } }); });
    await p.reload(); await p.waitForSelector('.screen.title');
    assert.equal(await p.locator('.notes').count(), 0);
    assert.equal(await p.evaluate(() => siegeball.settings.master), 0.4);
    await menu(p, 'Settings'); await p.getByRole('tab', { name: 'Save data' }).click();
    await menu(p, 'Erase progress'); await menu(p, 'Erase everything');
    assert.deepEqual(await p.evaluate(() => { const d = JSON.parse(localStorage['siegeball.save']); return [d.version, d.records.played, d.settings.master]; }), [3, 0, 0.4]);
  },

  /** Whole menu path by gamepad, then a pulled cable. */
  async gamepad({ page: p, url, shot }) {
    await mockPads(p); await open(p, url); await p.evaluate(() => __pad(0)); await frames(p);
    await padTap(p, [0]); await p.waitForSelector('.picker');
    await padTap(p, [], [1, 0]); await padTap(p, [0]); await p.waitForSelector('.slice:disabled');
    await padTap(p, [0]); await p.waitForSelector('.setup');
    await padTap(p, [1]); await p.waitForSelector('.picker'); await padTap(p, [0]); await p.waitForSelector('.setup');
    await padTap(p, [0]); await inMatch(p);
    await fast(p, 6, 'm.phase==="play"');
    await p.evaluate(() => __pad(0, [1, 0])); await frames(p, 8);
    assert.match(await text(p, '.prompts'), /[ABX]\s*(Tackle|Pass|Leap)/);
    assert.ok(await p.evaluate(() => siegeball.debug.match.athletes.slice(0, 5).some((a) => a.vz < -2)), 'stick right runs right');
    await shot('match');
    await p.evaluate(() => { __pads.length = 0; const e = new Event('gamepaddisconnected'); e.gamepad = { index: 0 }; window.dispatchEvent(e); });
    await p.waitForSelector('.pause'); assert.match(await text(p, '.pause .warn'), /disconnected/);
  },

  /** Two humans on one screen. */
  async versus({ page: p, url, shot }) {
    await mockPads(p); await open(p, url);
    await menu(p, 'Two players'); await press(p, 'Enter', 'Enter'); await p.waitForSelector('.setup');
    assert.equal(await p.getByRole('button', { name: 'Kick off' }).isDisabled(), true);
    await p.evaluate(() => __pad(0)); await press(p, 'Escape'); await p.waitForSelector('.picker'); await press(p, 'Enter'); await p.waitForSelector('.setup');
    await p.getByRole('button', { name: 'Kick off' }).click(); await inMatch(p);
    assert.equal(await p.locator('.athlete').count(), 2);
    await fast(p, 6, 'm.phase==="play"');
    await p.keyboard.down('KeyW'); await p.evaluate(() => __pad(0, [0, 1])); await frames(p, 8);
    // Control may pass to a better-placed teammate who is still running the other way, so allow a moment to turn.
    await p.waitForFunction(() => { const m = siegeball.debug.match, [a, b] = m.controlled.map((id) => m.athletes[id].vx); return a < -0.5 && b > 0.5; }, null, { timeout: 4000 });
    await shot('match'); await p.keyboard.up('KeyW');
    assert.match(await text(p, '.athlete.s0 .prompts'), /Space|click/); assert.match(await text(p, '.athlete.s1 .prompts'), /[ABX]/);
    // Nobody wants to watch two idle athletes, so mash both controllers.
    const keys = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyJ', 'Space', 'KeyL'];
    for (let i = 0; i < 60 && (await state(p)).phase !== 'finished'; i++) {
      const k = keys[(i * 5) % 7]; await p.keyboard.down(k); await p.evaluate((n) => __pad(0, [Math.sin(n * 2), Math.cos(n * 3)], n % 3 ? [n % 4] : []), i);
      await fast(p, 6, 'm.phase==="finished"'); await p.keyboard.up(k);
      if (i === 24) await p.evaluate(() => siegeball.debug.match.concede(0));
    }
    await p.evaluate(() => __pad(0)); await fast(p, 4); await p.waitForSelector('.results');
    assert.match(await text(p, '.results h1'), /Player (one|two) wins/);
  },

  /** A whole championship: one played match, forfeits, reload in the middle, ceremony. */
  async championship({ page: p, url, shot, log }) {
    await open(p, url);
    await menu(p, 'Championship'); await p.waitForSelector('.picker'); await press(p, 'Enter');
    await p.getByRole('radio', { name: '1 min' }).click(); await menu(p, 'Begin');
    await p.waitForSelector('.league'); await shot('hub');
    await menu(p, 'Play match'); await inMatch(p);
    // Tilt the pitch: a comfortable win keeps the playoffs in reach.
    await fast(p, 900, 'm.phase==="play"'); await p.evaluate(() => { siegeball.debug.match.score[0] += 40; });
    await fast(p, 900, 'm.phase==="finished"'); await fast(p, 4); await p.waitForSelector('.results'); await menu(p, 'Continue');
    assert.match(await text(p, '.bar h1'), /Round 2/);
    assert.match(await text(p, '.league .me'), /1\s+1\s+0/);
    await p.reload(); await p.waitForSelector('.screen.title');
    assert.match(await p.getByRole('button', { name: 'Championship' }).innerText(), /in progress/);
    await menu(p, 'Championship');
    for (let i = 0; i < 8 && !(await p.locator('.ceremony').count()); i++) {
      if (await p.getByRole('button', { name: 'Watch the results' }).count()) { await menu(p, 'Watch the results'); continue; }
      await menu(p, 'Play match'); await inMatch(p);
      if (i === 0) { await press(p, 'Escape'); await p.waitForSelector('.pause'); await menu(p, 'Forfeit'); await menu(p, 'Forfeit?'); }
      else await p.evaluate(() => siegeball.debug.match.concede(1));
      await fast(p, 5); await p.waitForSelector('.results'); await menu(p, 'Continue');
    }
    await p.waitForSelector('.ceremony'); await p.waitForTimeout(900); await shot('ceremony');
    log(`${await text(p, '.ceremony h1')}, trophies ${await p.evaluate(() => siegeball.store.data.records.trophies)}`);
  },

  /** Earn gold, train, sign, promote, buy a stone, reload. */
  async career({ page: p, url, shot }) {
    await open(p, url);
    await menu(p, 'Career'); await p.waitForSelector('.picker'); await press(p, 'Enter'); await p.waitForSelector('.next'); await shot('next');
    await menu(p, 'Play match'); await inMatch(p); await fast(p, 1);
    await p.evaluate(() => siegeball.debug.match.concede(1)); await fast(p, 5); await p.waitForSelector('.reward'); await shot('reward');
    await menu(p, 'Back to the club'); await p.waitForSelector('.next');
    const gold = await p.evaluate(() => siegeball.store.data.career.gold); assert.ok(gold > 200, `gold ${gold}`);
    await p.getByRole('tab', { name: 'Squad' }).click(); await menu(p, '+1 speed'); await shot('squad');
    assert.equal(await p.evaluate(() => siegeball.store.data.career.gold), gold - 40);
    await p.evaluate(() => { siegeball.store.data.career.gold = 5000; });
    await p.getByRole('tab', { name: 'Signings' }).click(); await shot('signings'); await p.getByRole('button', { name: /^Sign for/ }).first().click();
    await p.getByRole('tab', { name: 'Squad' }).click(); await p.locator('.athlete-row.pick').nth(5).click(); await p.getByRole('button', { name: /^Striker:/ }).click();
    await p.getByRole('tab', { name: 'Stones' }).click(); await p.getByRole('button', { name: 'Buy for 150' }).first().click(); await shot('stones');
    const want = await p.evaluate(() => [siegeball.store.data.career.squad[4].name, siegeball.store.data.cosmetics.stone]);
    await p.reload(); await p.waitForSelector('.screen.title');
    assert.deepEqual(await p.evaluate(() => [siegeball.store.data.career.squad[4].name, siegeball.store.data.cosmetics.stone]), want);
    assert.equal(want[1], 'ember');
    await menu(p, 'Career'); await menu(p, 'Play match'); await inMatch(p);
    assert.equal(await p.evaluate(() => siegeball.debug.match.athletes[4].def.name), want[0]);
  },

  /** First lessons with real keys, then the helper keys. */
  async training({ page: p, url, shot }) {
    await open(p, url);
    await menu(p, 'Practice'); await p.waitForSelector('.poster'); await shot('choose'); await p.locator('.poster').first().click(); await inMatch(p);
    await fast(p, 5, 'm.phase==="play"');
    assert.match(await text(p, '.lesson'), /Lesson 1 of 11/i); await shot('lesson');
    await p.keyboard.down('KeyD'); await fast(p, 4, 'siegeball.debug.tutorial.index>0');
    await p.keyboard.down('ShiftLeft'); await fast(p, 4, 'siegeball.debug.tutorial.index>1'); await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyD');
    assert.equal(await p.evaluate(() => siegeball.debug.tutorial.index), 2);
    await press(p, 'Digit3'); assert.equal(await p.evaluate(() => siegeball.debug.tutorial.index), 3);
    await press(p, 'Digit2'); assert.equal(await p.evaluate(() => siegeball.debug.match.momentum[0]), 100);
    await press(p, 'Digit1'); assert.ok(await p.evaluate(() => siegeball.debug.match.ball.holder >= 0));
    for (let i = 0; i < 8; i++) await press(p, 'Digit3');
    await frames(p); assert.match(await text(p, '.lesson'), /Fully trained/);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage['siegeball.save']).tutorialDone), true);
    await press(p, 'Escape'); await p.waitForSelector('.pause'); await menu(p, 'Finish practice'); await p.waitForSelector('.screen.title');
  },

  /** Files that fail to load give a way out instead of a blank page. */
  async offline({ page: p, url, ctx }) {
    await open(p, url);
    // Expected failures here are ours, so listen for the friendly screen only.
    p.removeAllListeners('console'); p.removeAllListeners('response');
    await ctx.route('**/characters/**', (r) => r.abort());
    await press(p, 'Enter', 'Enter', 'Enter', 'Enter');
    await p.waitForSelector('text=never arrived'); await ctx.unroute('**/characters/**');
    await menu(p, 'Try again'); await inMatch(p);
  },
};
