// Basit bir yapay oyuncu: denge testleri için. Gerçek oyuncunun yapabileceğinden fazlasını yapmaz.
import { BOGAZ_DY, CFG, FRONTS, TS, canPlace, hq, isNight, nearestNode, popCap, popUsed, seaSpan, type Command, type GameState, type ResKind } from '../src/sim';

export function bot(st: GameState): Command[] {
  const c: Command[] = [];
  const ours = st.units.filter(u => !u.side), ws = ours.filter(u => u.k === 'isci'), H = hq(st);
  if (!H) return c;
  for (const u of ws.filter(u => u.s === 'idle' && !st.lagim.some(l => Math.hypot(u.x - l.x, u.y - l.y) < 44))) {
    const cnt = (r: ResKind) => ws.filter(w => w.s !== 'idle' && w.ck === r).length;
    const want: ResKind = FRONTS[st.front].naval // 18 Mart: asker yok, erzak yalnızca işçi için; kereste ve cephane önemli
      ? (st.res.erzak < 60 && cnt('erzak') < 2 ? 'erzak' : cnt('kereste') <= cnt('cephane') + 1 ? 'kereste' : 'cephane')
      : cnt('erzak') <= cnt('kereste') ? 'erzak' : (cnt('cephane') < cnt('kereste') - 1 ? 'cephane' : 'kereste');
    const n = nearestNode(st, u.x, u.y, want, 3000) || nearestNode(st, u.x, u.y, 'kereste', 3000);
    if (n) c.push({ t: 'gather', ids: [u.id], node: n.id });
  }
  if (st.t % 100 === 0 && !FRONTS[st.front].naval) {
    const mv = (from: ResKind, to: ResKind) => { const w = ws.find(u => u.s === 'gather' && u.ck === from); const n = w && nearestNode(st, w.x, w.y, to, 3000); if (w && n) c.push({ t: 'gather', ids: [w.id], node: n.id }); };
    if (st.res.cephane > 250) mv('cephane', st.res.erzak < st.res.kereste ? 'erzak' : 'kereste');
    if (st.res.kereste > 350) mv('kereste', 'erzak');
    if (st.res.erzak > 500) mv('erzak', 'kereste');
    const kc = ws.filter(u => u.s === 'gather' && u.ck === 'kereste').length;
    if (ws.length >= 8 && kc < 3 && st.res.kereste < 200) mv(st.res.erzak > st.res.cephane ? 'erzak' : 'cephane', 'kereste');
    if (st.res.cephane < 60) mv(st.res.erzak > st.res.kereste ? 'erzak' : 'kereste', 'cephane');
  }
  // insan oyuncu gibi: lağım haberi gelince en yakın işçiyi gönder
  for (const l of st.lagim) {
    if (ws.some(u => Math.hypot(u.x - l.x, u.y - l.y) < 40 || (u.s === 'move' && u.path.length && Math.hypot(u.path[u.path.length - 1].x - l.x, u.path[u.path.length - 1].y - l.y) < 40))) continue;
    const w = [...ws].sort((a, b) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y))[0];
    if (w) c.push({ t: 'move', ids: [w.id], x: l.x, y: l.y });
  }
  // tayın için erzak payı bırak
  const ration = Math.ceil(ours.filter(u => u.k !== 'isci' && u.k !== 'kagni').length * 0.25) * 4;
  if ((ws.length < 12 || st.res.erzak > 200) && ws.length < 24 && H.q.length < 1 && st.res.erzak >= 50 + ration) c.push({ t: 'train', bid: H.id, k: 'isci' });
  // insan oyuncu gibi: binalar arasında bir kare yürüme yolu bırak (yoksa karargâh duvarla çevrilir, işçiler teslim edemez)
  const roomy = (k: Parameters<typeof canPlace>[1], tx: number, ty: number) => {
    const D = CFG.B[k];
    return !st.blds.some(b => { const E = CFG.B[b.k]; return tx - 1 < b.tx + E.w && tx + D.w + 1 > b.tx && ty - 1 < b.ty + E.h && ty + D.h + 1 > b.ty; });
  };
  const place = (k: Parameters<typeof canPlace>[1]) => {
    for (let r = 3; r < 14; r++) for (let a = 0; a < 16; a++) {
      const tx = H.tx + Math.round(Math.cos(a / 16 * 6.28) * r), ty = H.ty + Math.round(Math.sin(a / 16 * 6.28) * r);
      if (canPlace(st, k, tx, ty) && (k === 'tarla' || roomy(k, tx, ty))) return [tx, ty] as const;
    }
    return null;
  };
  const builder = ws.find(u => u.s === 'gather' && u.ck === 'kereste') || ws[0];
  if (FRONTS[st.front].naval) { naval(st, c, builder?.id); return c; }
  if (builder && !st.blds.some(b => !b.done)) {
    const nb = st.nodes.filter(n => n.kind === 'zeytin' || n.kind === 'bogurtlen' || n.kind === 'koyun').length, nt = st.blds.filter(b => b.k === 'tarla').length;
    let k: Parameters<typeof canPlace>[1] | null = null;
    if (nb < 3 && nt < 6 && st.res.kereste >= 60) k = 'tarla';
    else if (popCap(st) - popUsed(st) < 3 && st.res.kereste >= 40) k = 'cadir';
    else if (!st.blds.some(b => b.k === 'kisla') && st.res.kereste >= 150) k = 'kisla';
    else if (st.blds.filter(b => b.k === 'kisla').length < 2 && st.res.kereste >= 150 && st.day > 20) k = 'kisla';
    else if (!st.blds.some(b => b.k === 'topcu') && st.res.cephane >= 120 && st.res.kereste >= 80 && st.day > 30) k = 'topcu';
    else if (!st.blds.some(b => b.k === 'sihhiye') && st.blds.some(b => b.k === 'topcu') && st.res.kereste >= 120 && st.res.erzak >= 160) k = 'sihhiye';
    else if (!st.blds.some(b => b.k === 'siginak') && st.blds.some(b => b.k === 'sihhiye') && st.res.kereste >= 200 && st.res.cephane >= 100) k = 'siginak';
    if (k) { const p = place(k); if (p) c.push({ t: 'build', ids: [builder.id], k, tx: p[0], ty: p[1] }); }
  }
  for (const ks of st.blds.filter(b => b.k === 'kisla' && b.done)) if (ks.q.length < 2) {
    if (st.res.cephane >= 100 && st.res.kereste >= 80) c.push({ t: 'train', bid: ks.id, k: 'mg' });
    else if (st.res.erzak >= 40 && st.res.cephane >= 15) c.push({ t: 'train', bid: ks.id, k: 'piyade' });
  }
  const hx = (H.tx + 1.5) * TS, hy = (H.ty + 1.5) * TS;
  if (st.bomb) { // insan oyuncu gibi: işaretli bölgedeki askerleri karargâha çek
    const inZone = ours.filter(u => u.k !== 'isci' && Math.hypot(u.x - st.bomb!.x, u.y - st.bomb!.y) < 160);
    if (inZone.length && st.t % 50 === 0) c.push({ t: 'move', ids: inZone.map(u => u.id), x: hx + (hx - st.bomb.x > 0 ? 3 : -3) * TS, y: hy });
  }
  const threats = st.units.filter(e => e.side && Math.hypot(e.x - hx, e.y - hy) < 650).sort((a, b) => Math.hypot(a.x - hx, a.y - hy) - Math.hypot(b.x - hx, b.y - hy));
  const sol = ours.filter(u => u.k !== 'isci' && (u.s === 'idle' || u.s === 'move'));
  if (threats.length) { if (sol.length) c.push({ t: 'attack', ids: sol.map(u => u.id), target: threats[0].id }); return c; }
  const army = sol.filter(u => u.s === 'idle' && Math.hypot(u.x - hx, u.y - hy) > 160);
  if (army.length) c.push({ t: 'move', ids: army.map(u => u.id), x: hx - 2 * TS, y: hy });
  return c;
}

/** 18 Mart: kıyıya (Gelibolu yakası) tabya ve ışıldak kur; Nusret ile geceleri kanala mayın dök, gündüz dar boğazın ardında saklan. */
function naval(st: GameState, c: Command[], builder: number | undefined) {
  const H = hq(st)!, count = (k: string) => st.blds.filter(b => b.k === k).length;
  if (builder != null && !st.blds.some(b => !b.done)) {
    let k: 'tabya' | 'isildak' | 'cadir' | null = null;
    if (popCap(st) - popUsed(st) < 2 && st.res.kereste >= 40) k = 'cadir';
    else if (count('isildak') < Math.min(2, count('tabya') - 2) && st.res.kereste >= 50 && st.res.cephane >= 30) k = 'isildak';
    else if (count('tabya') < 12 && st.res.kereste >= 80 && st.res.cephane >= 100 + 50) k = 'tabya';
    if (k) {
      let best: [number, number] | null = null, bd = 1e9;
      for (let y = 0; y < st.map.h; y++) for (let x = 0; x < st.map.w; x++) {
        if (!canPlace(st, k, x, y)) continue;
        const d = k === 'cadir' ? Math.hypot(x - H.tx, y - H.ty) : k === 'isildak' ? Math.hypot(x - 46, y - 12 - BOGAZ_DY) : Math.hypot((x - 46) * .8, (y - 13 - BOGAZ_DY) * 1.4); // dar boğaza yakın
        if (d < bd) { bd = d; best = [x, y]; }
      }
      if (best) c.push({ t: 'build', ids: [builder], k, tx: best[0], ty: best[1] });
    }
  }
  const nu = st.units.find(u => u.k === 'nusret'); if (!nu || nu.s === 'move') return;
  // gece kısa: Nusret gündüzden bir sonraki mayın noktasına gidip geceyi bekler; zırhlı yakındaysa dar boğazın ardına saklanır
  const night = isNight(st), danger = st.ships.some(s => s.k === 'zirhli' && Math.hypot(s.x - nu.x, s.y - nu.y) < 14 * TS);
  const [hx0, hy0] = FRONTS.bogaz.naval!.nusret, hide = () => { if (Math.hypot(nu.x - hx0 * TS, nu.y - hy0 * TS) > 40) c.push({ t: 'move', ids: [nu.id], x: hx0 * TS, y: hy0 * TS }); };
  if ((!night && danger) || st.res.cephane < 25 + 60) { if (!night) hide(); return; }
  for (let col = 44; col <= 54; col += 2) for (const lane of [-.4, 0, .4]) { // mayınlar dar boğazda: kanal orada dar
    const [y0, y1] = seaSpan(st, col), y = ((y0 + y1 + 1) / 2 + lane * (y1 - y0 + 1) / 2) * TS, x = (col + .5) * TS;
    if (st.mines.some(m => Math.hypot(m.x - x, m.y - y) < 44)) continue;
    if (Math.hypot(nu.x - x, nu.y - y) < 10) { if (night) c.push({ t: 'mine', ids: [nu.id] }); } else c.push({ t: 'move', ids: [nu.id], x, y });
    return;
  }
}
