import { CFG } from './config';
import { dayLen } from './daily';
import { addNode, bRect, end, hq, log, mkUnit, unitDef } from './world';
import type { GameState, TanriOp } from './types';

/**
 * God modu (test için hileler). Her işlem st.flags.tanri’yi açar:
 * bu oyunun sonucu harekât ilerlemesine ve madalyalara yazılmaz.
 */
export function tanri(st: GameState, op: TanriOp) {
  st.flags.tanri = true;
  switch (op) {
    case 'kaynak':
      st.res.erzak += 1000; st.res.kereste += 1000; st.res.cephane += 1000;
      log(st, 'God modu: +1000 erzak, kereste ve cephane.'); break;
    case 'olumsuz':
      st.flags.olumsuz = !st.flags.olumsuz;
      log(st, `God modu: ölümsüzlük ${st.flags.olumsuz ? 'açık' : 'kapalı'}.`); break;
    case 'hizli':
      st.flags.hizli = !st.flags.hizli;
      log(st, `God modu: anında inşa ve eğitim ${st.flags.hizli ? 'açık' : 'kapalı'}.`); break;
    case 'asker': {
      const H = hq(st); if (!H) break; const R = bRect(H);
      for (let i = 0; i < 5; i++) mkUnit(st, 'piyade', 0, R.x1 + 20 + (i % 3) * 18, R.y1 + 10 + Math.floor(i / 3) * 18);
      log(st, 'God modu: karargâhın yanına 5 piyade geldi.'); break;
    }
    case 'temizle': {
      let n = 0; for (const u of st.units) if (u.side) { u.hp = 0; n++; }
      for (const s of st.ships) { s.hp = 0; n++; }
      log(st, `God modu: ${n} düşman birimi ve gemisi yok edildi.`); break;
    }
    case 'gun': st.t = (st.day + 1) * dayLen(st) - 1; log(st, 'God modu: sonraki güne geçiliyor.'); break;
    case 'gece': {
      // döngü takvim gününden bağımsız: saati ileri sarmak yerine gün sayacı korunarak döngünün yerine atlanır
      const c0 = Math.floor(st.t / CFG.CYCLE) * CFG.CYCLE, nightAt = c0 + Math.ceil(CFG.NIGHT_FROM * CFG.CYCLE);
      // bir sonraki adımda gece (ya da şafak) başlar. Gün sayacı saatle birlikte ilerler (day = t / DAY); atlanan günlerin olayları sonraki günde işlenir
      st.t = (st.t < nightAt ? nightAt : c0 + CFG.CYCLE) - 1; st.day = Math.max(st.day, Math.floor(st.t / dayLen(st)));
      break;
    }
    case 'kazan': end(st, 'won', 'God modu ile cephe tutuldu (test).'); break;
    case 'kaybet': end(st, 'lost', 'God modu ile cephe bırakıldı (test).'); break;
  }
}

/** Her tick sonunda, ölümler işlenmeden önce: açık hileleri uygular. */
export function tanriTick(st: GameState) {
  if (st.flags.olumsuz) {
    for (const u of st.units) if (!u.side && !u.retreat) u.hp = Math.max(u.hp, unitDef(u.k).hp);
    for (const b of st.blds) b.hp = Math.max(b.hp, CFG.B[b.k].hp * (b.done ? 1 : .2));
  }
  if (st.flags.hizli) {
    for (const b of st.blds) {
      const B = CFG.B[b.k];
      if (!b.done) {
        b.done = true; b.prog = B.time; b.hp = B.hp; st.dirty = true; st.stats.built++;
        if (b.k === 'tarla') addNode(st, 'tarla', b.tx, b.ty, b.id);
        const R = bRect(b); st.fx.push({ t: 'built', bx: (R.x0 + R.x1) / 2, by: (R.y0 + R.y1) / 2 });
      }
      if (b.q.length) b.q[0].p = Math.max(b.q[0].p, CFG.U[b.q[0].k].time - 1);
    }
  }
}
