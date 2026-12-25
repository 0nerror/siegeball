import { describe, expect, it } from 'vitest';
import { newCareer } from '../src/modes/career';
import { newSeason } from '../src/modes/season';
import { BACKUP_KEY, SAVE_KEY, SAVE_VERSION, Store, defaultSave, migrate } from '../src/save/store';

function mem(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe('save data', () => {
  it('round-trips settings, championship and career', () => {
    const io = mem(), s = new Store(io);
    s.data.settings.master = 0.25;
    s.data.season = newSeason('redhorn', 'pro', 120, 9);
    s.data.career = newCareer('scrapheap', 4);
    s.save();
    expect(new Store(io).data).toEqual(s.data);
  });
  it('migrates a version 1 save', () => {
    const d = migrate({ version: 1, settings: { volume: 0.3, shake: false }, unlocked: ['ember', 7], records: { played: 12, won: 5 } });
    expect(d.version).toBe(SAVE_VERSION);
    expect(d.settings.master).toBe(0.3);
    expect(d.settings.shake).toBe(false);
    expect(d.cosmetics.owned).toEqual(['arcane', 'ember']);
    expect(d.records).toMatchObject({ played: 12, won: 5, trophies: 0 });
  });
  it('moves untouched version 2 controls to the mouse, and leaves changed ones alone', () => {
    const v2 = { up: ['KeyW', 'ArrowUp'], pass: ['Space'], shoot: ['KeyJ'], tackle: ['KeyK'], switch: ['KeyQ'], special: ['KeyL'] };
    const k = migrate({ version: 2, settings: { keys: v2 } }).settings.keys;
    expect([k.pass, k.shoot, k.tackle, k.switch, k.special]).toEqual([['Mouse0'], ['Mouse2', 'KeyJ'], ['Space', 'KeyK'], ['Mouse1', 'KeyQ'], ['KeyL']]);
    const own = migrate({ version: 2, settings: { keys: { ...v2, pass: ['KeyP'] } } }).settings.keys;
    expect([own.pass, own.shoot, own.tackle]).toEqual([['KeyP'], ['KeyJ'], ['KeyK']]);
  });
  it('fills gaps and rejects wrong types', () => {
    const d = migrate({ version: 2, settings: { master: 'loud', quality: 'low', keys: { pass: ['KeyP'], shoot: 3 } }, season: { rounds: 'no' }, career: 5 });
    expect(d.settings.master).toBe(defaultSave().settings.master);
    expect(d.settings.quality).toBe('low');
    expect(d.settings.keys.pass).toEqual(['KeyP']);
    expect(d.settings.keys.shoot).toEqual(['Mouse2', 'KeyJ']);
    expect(d.season).toBeNull(); expect(d.career).toBeNull();
  });
  for (const [name, text] of [['truncated JSON', '{"version":2,'], ['a newer version', '{"version":99}'], ['a non-object', '"hello"']] as const) {
    it(`recovers from ${name} and keeps the original aside`, () => {
      const io = mem({ [SAVE_KEY]: text }), s = new Store(io);
      expect(s.recovered).toBe(true);
      expect(s.data).toEqual(defaultSave());
      expect(io.m.get(BACKUP_KEY)).toBe(text);
    });
  }
  it('keeps working without storage', () => {
    const s = new Store({ getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); }, removeItem: () => {} });
    s.save();
    expect(s.persistent).toBe(false);
  });
  it('reset clears progress but not settings', () => {
    const s = new Store(mem());
    s.data.settings.muted = true; s.data.records.won = 4; s.data.career = newCareer('ironjaw', 1);
    s.resetProgress();
    expect(s.data.settings.muted).toBe(true);
    expect(s.data.records.won).toBe(0); expect(s.data.career).toBeNull();
  });
});
