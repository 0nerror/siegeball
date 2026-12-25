/** Turns a human's raw pad into intents, and decides which athlete they are steering. */
import { DT, PASS } from './constants';
import { dist2d, hypot } from './math';
import type { Match } from './match';
import { attackDir, gateZ, other } from './rules';
import { emptyIntent, type Athlete, type Intent, type PadState, type Side } from './types';

export class HumanControl {
  private last = { pass: false, shoot: false, tackle: false, switch: false, special: false };
  private passHeld = 0;
  private passArmed = false;
  private lastTurnover = -99;
  private downFor = 0;

  constructor(private m: Match, private side: Side) {}

  intent(a: Athlete, pad: PadState | null): Intent {
    const it = emptyIntent();
    if (!pad) return it;
    const m = this.m;
    // Screen right is world -z, screen down is world +x.
    it.mx = pad.y;
    it.mz = -pad.x;
    it.sprint = pad.sprint;
    const has = m.hasBall(a);
    const edge = (k: keyof HumanControl['last']) => pad[k] && !this.last[k];

    if (edge('special')) it.special = true;
    if (edge('tackle')) it.tackle = true;

    if (has) {
      // Tap passes flat, hold lobs. Released passes fire on key up; a held lob fires as soon as it is clear.
      if (edge('pass')) { this.passArmed = true; this.passHeld = 0; }
      if (this.passArmed) {
        if (pad.pass) this.passHeld += DT;
        if (!pad.pass || this.passHeld >= PASS.lobHold) {
          it.pass = this.passHeld >= PASS.lobHold ? 'lob' : 'flat';
          this.passArmed = false;
        }
      }
      // Once charging, keep the intent alive until the button is let go.
      it.shoot = pad.shoot && (a.state === 'charge' || !this.last.shoot || this.shootHeldFresh);
      if (pad.shoot && !this.last.shoot) this.shootHeldFresh = true;
      if (pad.aim) this.mouseAim(a, pad.aim, it);
    } else {
      this.passArmed = false;
      if (edge('pass')) it.leap = true;
      this.receiveAssist(a, it);
    }
    if (!pad.shoot) this.shootHeldFresh = false;
    return it;
  }
  private shootHeldFresh = false;

  private mouseAim(a: Athlete, aim: { x: number; z: number }, it: Intent) {
    if (this.m.siege && it.pass === 'none') { it.aimDir = { x: aim.x - a.pos.x, z: aim.z - a.pos.z }; return; }
    if (a.state === 'charge') {
      const gz = gateZ(this.side);
      // Project the line from athlete through cursor onto the gate.
      const dz = aim.z - a.pos.z;
      const x = Math.abs(dz) > 0.5 && Math.sign(dz) === attackDir(this.side)
        ? a.pos.x + ((aim.x - a.pos.x) * (gz - a.pos.z)) / dz : aim.x;
      it.aim = Math.max(-1, Math.min(1, x / 2.75));
    } else if (it.pass !== 'none') {
      const to = this.m.pickReceiver(a, aim.x - a.pos.x, aim.z - a.pos.z);
      it.passTo = to?.id ?? -1;
    }
  }

  /** While a pass is on its way to us, run onto it for the player. */
  private receiveAssist(a: Athlete, it: Intent) {
    const b = this.m.ball;
    if (b.mode !== 'pass' || b.receiver !== a.id) return;
    const dx = b.landX - a.pos.x, dz = b.landZ - a.pos.z, d = hypot(dx, dz);
    if (d < 0.35) { it.mx *= 0.2; it.mz *= 0.2; return; }
    it.mx = (dx / d) * 0.85 + it.mx * 0.15;
    it.mz = (dz / d) * 0.85 + it.mz * 0.15;
    it.sprint = it.sprint || d > 3;
  }

  /** Runs after intents were gathered: handles switching and button history. */
  afterStep(pad: PadState | null) {
    const m = this.m;
    if (pad) {
      if (pad.switch && !this.last.switch) this.switch();
      this.last = { pass: pad.pass, shoot: pad.shoot, tackle: pad.tackle, switch: pad.switch, special: pad.special };
    }
    const cur = m.athletes[m.controlled[this.side]];
    // Never leave a player stuck steering someone who is flat on the floor.
    this.downFor = cur?.state === 'down' ? this.downFor + DT : 0;
    if (this.downFor > 0.45 && !(cur!.team.special.id === 'seconddeath' && m.canSpecial(cur!) && this.downFor < 1.2)) this.switch();
  }

  switch() {
    const m = this.m;
    const h = m.holder;
    if (h && h.side === this.side) { m.controlled[this.side] = h.id; return; }
    const cur = m.controlled[this.side];
    const b = m.ball;
    // Aim for where the stone is going, not where it was.
    const px = b.pos.x + b.vel.x * 0.35, pz = b.pos.z + b.vel.z * 0.35;
    let best = -1, bd = Infinity;
    for (const a of m.side(this.side)) {
      if (a.id === cur || a.state === 'down' || a.role === 'keeper') continue;
      const d = hypot(a.pos.x - px, a.pos.z - pz);
      if (d < bd) { bd = d; best = a.id; }
    }
    if (best >= 0) { m.controlled[this.side] = best; this.downFor = 0; }
  }

  onGain(a: Athlete) { this.m.controlled[this.side] = a.id; this.passArmed = false; }

  onPass(receiver: number) {
    if (receiver >= 0) this.m.controlled[this.side] = receiver;
    else this.switch();
  }

  /** The other side just took the stone. */
  onLost() {
    const m = this.m;
    if (m.cfg.autoSwitch === false || m.now - this.lastTurnover < 1.2) return;
    this.lastTurnover = m.now;
    const cur = m.athletes[m.controlled[this.side]];
    const h = m.holder;
    if (!cur || !h || h.side !== other(this.side)) return;
    if (cur.role === 'keeper' || cur.state === 'down' || dist2d(cur.pos, h.pos) > 11) this.switch();
  }
}
