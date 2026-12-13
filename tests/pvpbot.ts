// Düello için basit yapay oyuncu: kaynak toplar, kışla kurar, piyade yetiştirir, yeterince birikince karşı karargâha yürür.
// Yalnızca testler için. Dönen komutlarda p yok; onu (online’da olduğu gibi) çağıran yazar.
import { CFG, TS, bSide, canPlace, hq, nearestNode, popCap, popUsed, resOf, type BuildingKind, type CommandBody, type GameState, type ResKind, type Side } from '../src/sim';

export function pvpBot(st: GameState, me: Side): CommandBody[] {
  const c: CommandBody[] = [], H = hq(st, me), E = hq(st, me ? 0 : 1), r = resOf(st, me);
  if (!H || !E) return c;
  const ours = st.units.filter(u => u.side === me), ws = ours.filter(u => u.k === 'isci');
  const mine = st.blds.filter(b => bSide(b) === me), has = (k: BuildingKind) => mine.filter(b => b.k === k);
  // boştaki işçi: en az toplanan kaynağa
  for (const u of ws.filter(u => u.s === 'idle')) {
    const cnt = (k: ResKind) => ws.filter(w => w.s !== 'idle' && w.ck === k).length;
    const want: ResKind = cnt('kereste') <= cnt('erzak') ? 'kereste' : cnt('cephane') * 2 < cnt('erzak') ? 'cephane' : 'erzak';
    const n = nearestNode(st, u.x, u.y, want, 4000, me) || nearestNode(st, u.x, u.y, 'kereste', 4000, me);
    if (n) c.push({ t: 'gather', ids: [u.id], node: n.id });
  }
  if (ws.length < 10 && !H.q.length && r.erzak >= 50) c.push({ t: 'train', bid: H.id, k: 'isci' });
  // bina: karargâhın arkasında ya da yanlarında, başka binaya bitişik olmayan boş yer (yürüme yolu kalsın)
  const roomy = (k: BuildingKind, tx: number, ty: number) => {
    const D = CFG.B[k];
    return !st.blds.some(b => { const F = CFG.B[b.k]; return tx - 1 < b.tx + F.w && tx + D.w + 1 > b.tx && ty - 1 < b.ty + F.h && ty + D.h + 1 > b.ty; });
  };
  const place = (k: BuildingKind) => {
    const back = me ? 1 : -1;
    for (let d = 4; d < 14; d++) for (let o = -d; o <= d; o++)
      for (const [tx, ty] of [[H.tx + back * d, H.ty + o], [H.tx + o, H.ty - d], [H.tx + o, H.ty + d]])
        if (canPlace(st, k, tx, ty) && roomy(k, tx, ty)) return [tx, ty] as const;
    return null;
  };
  const builder = ws.find(u => u.s === 'gather' && u.ck === 'kereste');
  if (builder && !mine.some(b => !b.done)) {
    let k: BuildingKind | null = null;
    if (popCap(st, me) - popUsed(st, me) < 3 && r.kereste >= 40) k = 'cadir';
    else if (has('kisla').length < 2 && r.kereste >= CFG.B.kisla.cost!.kereste!) k = 'kisla';
    if (k) { const p = place(k); if (p) c.push({ t: 'build', ids: [builder.id], k, tx: p[0], ty: p[1] }); }
  }
  for (const k of has('kisla').filter(b => b.done && b.q.length < 2)) if (r.erzak >= 40 && r.cephane >= 15) c.push({ t: 'train', bid: k.id, k: 'piyade' });
  // ordu: 12 asker birikince hücum; karşı karargâhın yanına hücumla ilerle, varınca karargâha saldır
  const army = ours.filter(u => u.k === 'piyade'), ex = (E.tx + 1.5) * TS, ey = (E.ty + 1.5) * TS;
  const idle = army.filter(u => u.s === 'idle');
  if (army.length >= 12 && idle.length) {
    const near = idle.filter(u => Math.hypot(u.x - ex, u.y - ey) < 260);
    if (near.length) c.push({ t: 'attack', ids: near.map(u => u.id), target: -E.id });
    const far = idle.filter(u => !near.includes(u));
    if (far.length) c.push({ t: 'amove', ids: far.map(u => u.id), x: ex, y: ey });
  }
  return c;
}
