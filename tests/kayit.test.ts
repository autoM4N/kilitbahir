import { describe, expect, it } from 'vitest';
import { createGame, FRONT_ORDER, loadGame, saveGame, step, type GameState } from '../src/sim';
import { bot } from './bot';

const run = (s: GameState, n: number) => { for (let i = 0; i < n; i++) step(s, s.pending ? [{ t: 'decide', i: 0 }] : (s.t % 10 === 0 ? bot(s) : [])); };

describe('oyun kaydı', () => {
  for (const f of FRONT_ORDER) it(`${f}: kaydedilip yüklenen oyun aynen devam eder`, () => {
    const a = createGame(f, 7); step(a, [{ t: 'start' }]); run(a, 1800);
    const b = loadGame(saveGame(a));
    expect(b.uIdx.size).toBe(b.units.length);
    expect(b.block).toEqual(a.block);
    run(a, 1500); run(b, 1500);
    expect(saveGame(b)).toBe(saveGame(a));
  });
  it('uyumsuz kayıt reddedilir', () => {
    expect(() => loadGame('{"v":0}')).toThrow();
    expect(() => loadGame('bozuk')).toThrow();
  });
});
