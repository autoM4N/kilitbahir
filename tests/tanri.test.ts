import { describe, expect, it } from 'vitest';
import { applyCmd, createGame, step } from '../src/sim/game';
import { CFG } from '../src/sim/config';
import { isNight } from '../src/sim/daily';

const start = (f: Parameters<typeof createGame>[0] = 'ariburnu') => { const st = createGame(f, 7); applyCmd(st, { t: 'start' }); return st; };

describe('god modu', () => {
  it('kaynak ekler ve oyunu hileli işaretler', () => {
    const st = start(), e = st.res.erzak;
    step(st, [{ t: 'tanri', op: 'kaynak' }]);
    expect(st.res.erzak).toBeGreaterThanOrEqual(e + 1000 - 5);
    expect(st.flags.tanri).toBe(true);
  });
  it('ölümsüzlükte karargâh ve askerler ölmez', () => {
    const st = start();
    step(st, [{ t: 'tanri', op: 'olumsuz' }]);
    const n = st.units.filter(u => !u.side).length;
    for (const u of st.units) u.hp = -5;
    for (const b of st.blds) b.hp = -5;
    step(st, []);
    expect(st.status).toBe('play');
    expect(st.units.filter(u => !u.side).length).toBe(n);
  });
  it('anında inşa binayı işçisiz bitirir', () => {
    const st = start(), hq = st.blds.find(b => b.k === 'karargah')!;
    step(st, [{ t: 'tanri', op: 'hizli' }, { t: 'tanri', op: 'kaynak' }]);
    const w = st.units.find(u => u.k === 'isci')!;
    let placed = false;
    for (let dy = 3; dy < 10 && !placed; dy++) for (let dx = -8; dx < 8 && !placed; dx++) {
      const before = st.blds.length; applyCmd(st, { t: 'build', ids: [w.id], k: 'cadir', tx: hq.tx + dx, ty: hq.ty + dy }); placed = st.blds.length > before;
    }
    expect(placed).toBe(true);
    step(st, [{ t: 'stop', ids: [w.id] }]);
    expect(st.blds.every(b => b.done)).toBe(true);
  });
  it('gece ve gün atlar, düşmanları siler, kazandırır', () => {
    const st = start('bogaz');
    step(st, [{ t: 'tanri', op: 'gece' }]); expect(isNight(st)).toBe(true);
    st.pending = null; // gece birkaç gün sonraya düşebilir: aradaki karar penceresi kapatılır
    const d = st.day; step(st, [{ t: 'tanri', op: 'gun' }]); expect(st.day).toBe(d + 1); expect(st.t % CFG.DAY).toBe(0);
    step(st, [{ t: 'tanri', op: 'temizle' }]);
    expect(st.units.some(u => u.side)).toBe(false);
    step(st, [{ t: 'tanri', op: 'kazan' }]); expect(st.status).toBe('won');
  });
});
