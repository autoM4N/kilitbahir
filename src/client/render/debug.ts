import { CFG, RES_NAME, bById, bRect, nById, nRect, nearestDrop, unitDef, type GameState, type Unit } from '../../sim';

/**
 * Hata ayıklama katmanı (F8). Simülasyonun iç verisini nesnelerin üzerine küçük yazılarla döker:
 * - Birim: id, tür, durum (u.s), hedef id'leri, yük, sayaçlar. Hedefine renkli bir çizgi, kalan yoluna kesik çizgi.
 * - Bina: id, inşaat ilerlemesi (prog/time), can, bırakma yeri mi.
 * - Kaynak: id, tür, kalan miktar.
 * Yalnızca okur; oyunun durumunu değiştirmez. Sis altındaki düşmanları da gösterir (test aracı).
 */

/** Durum renkleri: etiketin ilk satırı ve hedef çizgisi bu renkte çizilir. */
const COL: Record<string, string> = {
  idle: '#c8c8c8', move: '#6cc8ff', gather: '#7be07b', return: '#ffcc55',
  build: '#ff8cf0', repair: '#ff9a55', attack: '#ff5f5f',
};
/** İşçinin kendiliğinden iş aradığı yarıçaplar (units.ts ile aynı sayılar). */
const R_SITE = 256, R_NODE = 320;

type Pos = (u: Unit) => { x: number; y: number };

export function drawDebug(c: CanvasRenderingContext2D, st: GameState, z: number, pos: Pos, vis: (x: number, y: number) => boolean) {
  const fs = 10 / z; // yakınlaştırma ne olursa olsun ekranda ~10 piksel
  c.save();
  c.font = `${fs}px Consolas, monospace`; c.textAlign = 'left'; c.textBaseline = 'top';

  // 1) Kaynaklar
  for (const n of st.nodes) {
    const R = nRect(n); if (!vis(R.x0, R.y0)) continue;
    const amt = n.max >= 1e8 ? '∞' : `${Math.ceil(n.amt)}/${n.max}`;
    label(c, fs, R.x0, R.y1 + 1, '#a0e0ff', [`#${n.id} ${n.kind}`, `${RES_NAME[n.res]} ${amt}`]);
  }

  // 2) Binalar: bitmemişler kesik pembe çerçeveli
  for (const b of st.blds) {
    const R = bRect(b), D = CFG.B[b.k]; if (!vis(R.x0, R.y0)) continue;
    if (!b.done) { c.strokeStyle = COL.build; c.lineWidth = 2 / z; c.setLineDash([6 / z, 4 / z]); c.strokeRect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0); c.setLineDash([]); }
    const rows: string[] = [];
    rows.push(b.done ? `bitti · can ${Math.round(b.hp)}/${D.hp}` : `İNŞAAT prog ${b.prog}/${D.time} (%${Math.floor(b.prog / D.time * 100)})`);
    if (!b.done) rows.push(`can ${Math.round(b.hp)}/${D.hp} · işçi ${st.units.filter(u => u.s === 'build' && u.bid === b.id).length}`);
    if (b.q.length) rows.push(`kuyruk: ${b.q.map(q => q.k).join(',')} (${b.q[0].p}/${CFG.U[b.q[0].k].time})`);
    label(c, fs, R.x0, R.y0 - (rows.length + 1) * fs * 1.15 - 2, b.done ? '#ffe9a8' : COL.build, [`#${b.id} ${b.k}${D.drop ? ' [BIRAKMA]' : ''}`, ...rows]);
  }

  // 3) Birimler: önce çizgiler (etiketler üstte kalsın), sonra etiketler
  const list = st.units.filter(u => { const p = pos(u); return vis(p.x, p.y); });
  for (const u of list) lines(c, st, u, pos(u), z);
  for (const u of list) {
    const p = pos(u), col = COL[u.s] ?? '#fff';
    label(c, fs, p.x - 14, p.y + 12, col, [`#${u.id} ${u.k} · ${u.s}`, ...unitRows(st, u)]);
  }
  c.restore();
}

/** Birimin türüne göre gösterilecek satırlar. */
function unitRows(st: GameState, u: Unit): string[] {
  const out: string[] = [], hp = `can ${Math.ceil(u.hp)}/${unitDef(u.k).hp}`;
  if (u.k === 'isci' || u.k === 'kagni') {
    const cap = (CFG.U[u.k] as { carry?: number }).carry ?? CFG.CARRY;
    out.push(`yük ${u.carry}/${cap}${u.ck ? ' ' + RES_NAME[u.ck] : ''}`);
    const ids: string[] = [];
    if (u.node) ids.push(`node #${u.node}${nById(st, u.node) ? '' : ' (YOK)'}`);
    if (u.bid) ids.push(`bid #${u.bid}${bById(st, u.bid) ? '' : ' (YOK)'}`);
    if (ids.length) out.push(ids.join(' · '));
    if (u.s === 'return') { const d = nearestDrop(st, u); out.push(d ? `bırakma → #${d.id} ${d.k}` : 'bırakma yeri YOK'); }
    if (u.s === 'idle') out.push(`boşta ${(u.gt * CFG.TICK_MS / 1000).toFixed(1)} sn${u.gt >= 20 ? ' (iş arıyor)' : ''}`);
    else out.push(`gt ${u.gt} · re ${u.re} · yol ${u.path.length}`);
  } else if (u.side) {
    out.push(`${hp} · ${u.tgt > 0 ? `hedef birim #${u.tgt}` : u.tgt < 0 ? `hedef bina #${-u.tgt}` : 'karargâha yürüyor'}${u.retreat ? ' · TAHLİYE' : ''}`);
  } else {
    out.push(`${hp} · moral ${Math.round(u.mor)}`);
    if (u.tgt) out.push(`hedef #${u.tgt}${u.auto ? ' (kendi seçti)' : ' (emir)'}`);
    if (u.am) out.push(`hücumla ilerle → ${Math.round(u.am.x)},${Math.round(u.am.y)}`);
  }
  return out;
}

/** Birimden hedefine düz çizgi, kalan yoluna kesik çizgi; boştaki işçiye arama yarıçapı. */
function lines(c: CanvasRenderingContext2D, st: GameState, u: Unit, p: { x: number; y: number }, z: number) {
  const col = COL[u.s] ?? '#fff';
  // kalan yol (A* sonucu)
  if (u.path.length) {
    c.strokeStyle = col; c.globalAlpha = .45; c.lineWidth = 1 / z; c.setLineDash([3 / z, 3 / z]);
    c.beginPath(); c.moveTo(p.x, p.y); for (const q of u.path) c.lineTo(q.x, q.y); c.stroke();
    c.setLineDash([]); c.globalAlpha = 1;
  }
  // hedef
  let tx: number | null = null, ty = 0;
  const center = (R: { x0: number; y0: number; x1: number; y1: number }) => { tx = (R.x0 + R.x1) / 2; ty = (R.y0 + R.y1) / 2; };
  if (u.s === 'gather') { const n = nById(st, u.node); if (n) center(nRect(n)); }
  else if (u.s === 'return') { const d = nearestDrop(st, u); if (d) center(bRect(d)); }
  else if (u.s === 'build' || u.s === 'repair') { const b = bById(st, u.bid); if (b) center(bRect(b)); }
  else if (u.tgt > 0) { const t = st.uIdx.get(u.tgt); if (t) { tx = t.x; ty = t.y; } }
  else if (u.tgt < 0) { const b = bById(st, -u.tgt); if (b) center(bRect(b)); }
  if (tx !== null) {
    c.strokeStyle = col; c.globalAlpha = .8; c.lineWidth = 1.5 / z;
    c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(tx, ty); c.stroke();
    c.beginPath(); c.arc(tx, ty, 3 / z, 0, 7); c.fillStyle = col; c.fill(); c.globalAlpha = 1;
  }
  // boştaki işçi: şantiye arama yarıçapı (bu çemberin içinde bitmemiş bina varsa 2 sn sonra gidip yapar)
  if (u.k === 'isci' && u.s === 'idle') {
    c.strokeStyle = COL.build; c.globalAlpha = .25; c.lineWidth = 1 / z; c.setLineDash([8 / z, 6 / z]);
    c.beginPath(); c.arc(p.x, p.y, R_SITE, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }
  // toplayan işçinin kaynağı silindiyse: aynı türden yeni kaynak aradığı yarıçap
  if (u.s === 'gather' && !nById(st, u.node)) {
    c.strokeStyle = COL.gather; c.globalAlpha = .3; c.lineWidth = 1 / z; c.setLineDash([8 / z, 6 / z]);
    c.beginPath(); c.arc(p.x, p.y, R_NODE, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }
}

/** Yarı saydam koyu kutu içinde satırlar. İlk satır başlıktır, verilen renkte çizilir. */
function label(c: CanvasRenderingContext2D, fs: number, x: number, y: number, color: string, rows: string[]) {
  const lh = fs * 1.15, pad = fs * .3;
  let w = 0; for (const r of rows) w = Math.max(w, c.measureText(r).width);
  c.fillStyle = 'rgba(0,0,0,.62)'; c.fillRect(x - pad, y - pad, w + pad * 2, rows.length * lh + pad * 2);
  rows.forEach((r, i) => { c.fillStyle = i ? '#eee' : color; c.fillText(r, x, y + i * lh); });
}
