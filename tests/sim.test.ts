import { describe, expect, it } from 'vitest';
import { CFG, checksum, createGame, FRONT_ORDER, FRONTS, LAND_W, LAND_H, step, T_FAR, T_LAKE, T_SAND, T_SEA, type Command, type GameState } from '../src/sim';
import { bot } from './bot';

function play(st: GameState, brain: ((s: GameState) => Command[]) | null, maxTicks = 400000) {
  step(st, [{ t: 'start' }]);
  let n = 0;
  while (st.status === 'play' && n++ < maxTicks) {
    let c: Command[] = [];
    if (st.pending) c = [{ t: 'decide', i: brain && st.pending !== 'taarruz19' ? 0 : 1 }, { t: 'decide', i: 1 }];
    else if (brain && st.t % 10 === 0) c = brain(st);
    step(st, c);
  }
  return st;
}

describe('harita', () => {
  for (const f of FRONT_ORDER) it(`${f}: karargâh ve ikmal karada, koylardan karargâha yol var`, () => {
    const st = createGame(f, 1);
    expect(st.blds.find(b => b.k === 'karargah')).toBeTruthy();
    expect(st.nodes.find(n => n.kind === 'ikmal')).toBeTruthy();
    const F = FRONTS[f], w = st.map.w;
    for (const b of F.beaches) {
      let reach = false;
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (st.flow[y * w + x] < 1e9) reach = true;
      expect(reach, `${b.name} karargâha bağlı olmalı`).toBe(true);
    }
  });
  for (const f of FRONT_ORDER.filter(f => !FRONTS[f].naval)) it(`${f}: büyütülmüş harita (${LAND_W}×${LAND_H}) bozulmadı`, () => {
    const st = createGame(f, 1), F = FRONTS[f], { w, h, t } = st.map;
    expect([w, h]).toEqual([LAND_W, LAND_H]);
    const land = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && t[y * w + x] !== T_SEA && t[y * w + x] !== T_FAR && t[y * w + x] !== T_LAKE;
    for (const b of st.blds) { const D = CFG.B[b.k]; for (let y = b.ty; y < b.ty + D.h; y++) for (let x = b.tx; x < b.tx + D.w; x++) expect(land(x, y), `${b.k} karada`).toBe(true); }
    for (const k of ['zeytin', 'bogurtlen', 'koyun'] as const) for (const n of st.nodes.filter(n => n.kind === k)) expect(land(n.tx, n.ty), `${k} (${n.tx},${n.ty}) karada`).toBe(true);
    expect(st.nodes.filter(n => n.kind !== 'tree' && n.kind !== 'ikmal')).toHaveLength(F.food.length); // erzak kaynakları üst üste binmedi
    for (const b of F.beaches) {
      let sand = 0; for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (t[y * w + x] === T_SAND) sand++;
      expect(sand, `${b.name} kumsalı var`).toBeGreaterThan(2);
    }
  });
});

describe('determinizm', () => {
  it('aynı tohum + aynı komutlar = aynı oyun', () => {
    const a = createGame('ariburnu', 42), b = createGame('ariburnu', 42);
    for (const s of [a, b]) { step(s, [{ t: 'start' }]); for (let i = 0; i < 3000; i++) step(s, s.pending ? [{ t: 'decide', i: 1 }] : (s.t % 10 === 0 ? bot(s) : [])); }
    expect(checksum(a)).toBe(checksum(b));
  });
});

describe('denge', () => {
  for (const f of FRONT_ORDER) {
    it(`${f}: hiçbir şey yapmayan oyuncu kaybeder`, () => { expect(play(createGame(f, 9), null).status).toBe('lost'); });
    it(`${f}: makul oynayan bot kazanır`, () => {
      const wins = [1, 2, 3].map(seed => play(createGame(f, seed), bot)).filter(s => s.status === 'won').length;
      expect(wins).toBeGreaterThanOrEqual(2);
    });
  }
});
