// Cepheden hikâyeler: senaryoda doğru yerde, oyunu durdurur, “Devam” ile sürer.
import { describe, expect, it } from 'vitest';
import { FRONTS, STORIES, createGame, step, applyCmd } from '../src/sim';

describe('cepheden hikâyeler', () => {
  it('her hikâye kendi cephesinin senaryosunda bir kez, gün sırasına uygun yerde', () => {
    for (const [id, s] of Object.entries(STORIES)) {
      const sc = FRONTS[s.front].script, at = sc.findIndex(e => e.type === 'story' && e.id === id);
      expect(sc.filter(e => e.type === 'story' && e.id === id), id).toHaveLength(1);
      expect(s.d, id).toBeLessThan(FRONTS[s.front].endDay);
      expect(sc.slice(0, at).every(e => e.d <= s.d), `${id}: önündeki olaylar daha erken`).toBe(true);
      expect(s.text.length).toBeGreaterThan(0);
    }
  });
  it('mevcut olayların sırası bozulmadı (Boğaz: Seyit Onbaşı kararı 28. gün filosundan sonra)', () => {
    const sc = FRONTS.bogaz.script;
    const seyit = sc.findIndex(e => e.type === 'decision' && e.id === 'seyit'), fleet28 = sc.findIndex(e => e.type === 'fleet' && e.d === 28);
    expect(seyit).toBeGreaterThan(fleet28);
  });
  it('hikâye oyunu durdurur, herhangi bir “decide” ile kapanır ve telgraflara düşer', () => {
    const st = createGame('ariburnu', 2); step(st, [{ t: 'start' }]);
    let guard = 0;
    while (st.pending !== 'story:olmeyi' && guard++ < 200000) step(st, st.pending ? [{ t: 'decide', i: 1 }] : []);
    expect(st.pending).toBe('story:olmeyi');
    const t = st.t; step(st, []); expect(st.t).toBe(t); // durdu
    applyCmd(st, { t: 'decide', i: 0 });
    expect(st.pending === null || !st.pending.startsWith('story:olmeyi')).toBe(true);
    expect(st.log.some(l => l.from === 'Cepheden hikâye' && l.text.startsWith(STORIES.olmeyi.title))).toBe(true);
  });
});
