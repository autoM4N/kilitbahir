import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { CFG, createGame, step, type Command, type GameState } from '../src/sim';
import { bot } from './bot';
function play(st: GameState) {
  step(st, [{ t: 'start' }]); let n = 0, hungry = 0;
  while (st.status === 'play' && n++ < 400000) {
    let c: Command[] = []; if (st.pending) c = [{ t: 'decide', i: st.pending !== 'taarruz19' ? 0 : 1 }, { t: 'decide', i: 1 }]; else if (st.t % 10 === 0) c = bot(st);
    step(st, c); if (st.t % CFG.DAY === 0 && st.flags.hungry) hungry++;
  }
  return { won: st.status === 'won', hungry };
}
it('ölçüm', () => {
  const out: string[] = [], C = CFG as any;
  for (const g of [1.2, 1.3]) {
    C.ECO = { gather: g, ikmal: 2 }; C.RATION_STORY = .5;
    for (const f of ['ariburnu', 'seddulbahir', 'anafartalar'] as const) for (const z of [1, 2]) {
      const rs = [1, 2, 3, 4].map(s => { const st = createGame(f, s); st.zor = z as 1; return play(st); });
      out.push(`toplama${g} ${f} zor${z}: ${rs.filter(x => x.won).length}/4 açgün~${Math.round(rs.reduce((a, x) => a + x.hungry, 0) / 4)}`);
    }
  }
  writeFileSync('C:/Users/iSA_A/AppData/Local/Temp/claude/s/572263526595/scratchpad/olcum.txt', out.join('\n'));
}, 1800000);
