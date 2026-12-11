import { CFG, TS, bById, bRect, canPay, canPlace, damaged, nRect, type Building, type Command, type Unit } from '../sim';
import { audio } from './audio';
import type { Renderer } from './render/world';
import type { ClientState } from './state';
/** Sağ tık önizlemesi: imleç türü. */
export type HoverKind = '' | 'attack' | 'build' | 'repair' | 'heal' | 'gather' | 'drop' | 'rally' | 'select';

/** Fare, dokunma ve klavye. Oyuncu niyetini Command’lara çevirir; simülasyonu doğrudan değiştirmez. */
export class Input {
  keys = new Set<string>();
  private drag: { sx: number; sy: number; cx: number; cy: number; touch: boolean; moved: boolean; shift: boolean; pan?: boolean; mm?: boolean } | null = null;
  private mouseIn = false;
  private lastClick = { t: 0, id: 0 };
  private lastGroup = { t: 0, n: 0 };
  constructor(private cv: HTMLCanvasElement, private cs: ClientState, private r: Renderer, private send: (c: Command) => void, private hooks: { pause: () => void; glob: (g: string) => void; mute: () => void; demolish: () => void; hotkey: (k: string, shift: boolean) => boolean }) {
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => this.down(e));
    cv.addEventListener('pointermove', e => this.move(e));
    cv.addEventListener('pointerup', e => this.up(e));
    cv.addEventListener('pointerleave', () => { this.mouseIn = false; r.hover = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); const p = this.pt(e), z = cs.cam.z; cs.cam.z = Math.max(.45, Math.min(1.7, z * (e.deltaY < 0 ? 1.1 : .9))); cs.cam.x = p.x - p.sx / cs.cam.z; cs.cam.y = p.y - p.sy / cs.cam.z; this.clamp(); }, { passive: false });
    document.addEventListener('keydown', e => this.key(e));
    document.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }
  pt(e: { clientX: number; clientY: number }) { const b = this.cv.getBoundingClientRect(), sx = e.clientX - b.left, sy = e.clientY - b.top, { cam } = this.cs; return { sx, sy, x: cam.x + sx / cam.z, y: cam.y + sy / cam.z }; }
  clamp() {
    const { cam, view, st } = this.cs, ww = st.map.w * TS, wh = st.map.h * TS, vw = view.w / cam.z, vh = view.h / cam.z;
    cam.x = vw >= ww ? (ww - vw) / 2 : Math.max(0, Math.min(ww - vw, cam.x)); cam.y = vh >= wh ? (wh - vh) / 2 : Math.max(0, Math.min(wh - vh, cam.y));
  }
  centerOn(x: number, y: number) { const { cam, view } = this.cs; cam.x = x - view.w / cam.z / 2; cam.y = y - view.h / cam.z / 2; this.clamp(); }
  /** Kamera: klavye ve ekran kenarı kaydırma. Her karede çağrılır. */
  tick(dt: number) {
    const { cam, view } = this.cs, k = this.keys, s = 640 * dt / 1000 / cam.z;
    if (k.has('a') || k.has('arrowleft')) cam.x -= s; if (k.has('d') || k.has('arrowright')) cam.x += s;
    if (k.has('w') || k.has('arrowup')) cam.y -= s; if (k.has('s') || k.has('arrowdown')) cam.y += s;
    const h = this.r.hover;
    if (this.mouseIn && h && !this.drag) { const e = 14; if (h.sx < e) cam.x -= s; else if (h.sx > view.w - e) cam.x += s; if (h.sy < e) cam.y -= s; else if (h.sy > view.h - e) cam.y += s; }
    this.clamp();
  }
  /** Siste görünmeyen düşman tıklanamaz. */
  private unitAt(x: number, y: number, side?: 0 | 1) { let best: Unit | null = null, bd = 16; for (const u of this.cs.st.units) { if (side != null && u.side !== side) continue; if (u.side && !this.r.fog.seen(u.x, u.y)) continue; const d = Math.hypot(u.x - x, u.y - 4 - y); if (d < bd) { bd = d; best = u; } } return best; }
  private bldAt(x: number, y: number) { return this.cs.st.blds.find(b => { const R = bRect(b); return x >= R.x0 && x <= R.x1 && y >= R.y0 && y <= R.y1; }); }
  private nodeAt(x: number, y: number) { return this.cs.st.nodes.find(n => { const R = nRect(n); return x >= R.x0 - 4 && x <= R.x1 + 4 && y >= R.y0 - 4 && y <= R.y1 + 4; }); }
  private own() { return [...this.cs.sel].map(id => this.cs.st.uIdx.get(id)).filter((u): u is Unit => !!u && !u.side); }
  select(list: Unit[], add = false) { const cs = this.cs; if (!add) cs.sel.clear(); cs.selB = 0; cs.selN = 0; for (const u of list) cs.sel.add(u.id); cs.placing = null; cs.amove = false; if (list.length) audio.play('click', .6); }
  /** Seçili birlikleri sıhhiye çadırının önüne yollar (çadır verilmezse en yakın bitmiş çadır). */
  toMedic(tent?: Building) {
    const us = this.own(); if (!us.length) return false;
    const cx = us.reduce((s, u) => s + u.x, 0) / us.length, cy = us.reduce((s, u) => s + u.y, 0) / us.length;
    if (!tent) { let bd = Infinity; for (const b of this.cs.st.blds) if (b.done && CFG.B[b.k].heal) { const R = bRect(b), d = Math.hypot((R.x0 + R.x1) / 2 - cx, (R.y0 + R.y1) / 2 - cy); if (d < bd) { bd = d; tent = b; } } }
    if (!tent) return false;
    const R = bRect(tent), x = (R.x0 + R.x1) / 2, y = R.y1 + 22;
    this.send({ t: 'move', ids: us.map(u => u.id), x, y }); this.mark(x, y, '#78dc78'); return true;
  }
  /** Seçili askerler arasında işçi olmayan var mı (hücumla ilerle için). */
  hasSoldiers() { return this.own().some(u => u.k !== 'isci'); }
  /** Kontrol grubu: ata (Ctrl/Shift + rakam) ya da çağır (rakam; iki kez basınca kamera gider). */
  private group(n: number, assign: boolean) {
    const cs = this.cs;
    if (assign) { const ids = this.own().map(u => u.id); if (!ids.length) return; cs.groups[n] = ids; audio.play('click', .6); return; }
    const list = (cs.groups[n] ?? []).map(id => cs.st.uIdx.get(id)).filter((u): u is Unit => !!u && !u.side && u.hp > 0);
    cs.groups[n] = list.map(u => u.id); if (!list.length) return;
    const now = performance.now();
    if (now - this.lastGroup.t < 350 && this.lastGroup.n === n) this.centerOn(list.reduce((s, u) => s + u.x, 0) / list.length, list.reduce((s, u) => s + u.y, 0) / list.length);
    else this.select(list);
    this.lastGroup = { t: now, n };
  }
  private mark(x: number, y: number, c: string) { this.r.marks.push({ x, y, c, t: performance.now() }); }
  /** Fare altındaki şeye sağ tıklanırsa ne olur: imleç bunu gösterir. Sıralama command() ile aynıdır. */
  hoverKind(): HoverKind {
    const h = this.r.hover, cs = this.cs; if (!h || this.drag || this.inMM(h)) return '';
    const own = this.own();
    if (own.length) {
      if (this.unitAt(h.x, h.y, 1)) return 'attack';
      const b = this.bldAt(h.x, h.y);
      if (b && !b.done && own.some(u => u.k === 'isci')) return 'build';
      if (b && damaged(b) && own.some(u => u.k === 'isci')) return 'repair';
      if (b && CFG.B[b.k].heal) return 'heal';
      const n = this.nodeAt(h.x, h.y); if (n && own.some(u => u.k === 'isci' || u.k === 'kagni')) return 'gather';
      if (b && CFG.B[b.k].drop && own.some(u => u.carry)) return 'drop';
    } else if (cs.selB && CFG.B[bById(cs.st, cs.selB)?.k ?? 'karargah'].trains) return 'rally';
    if (this.unitAt(h.x, h.y, 0) || this.bldAt(h.x, h.y) || this.nodeAt(h.x, h.y)) return 'select';
    return '';
  }
  private command(p: { x: number; y: number }) {
    const ids = [...this.cs.sel]; if (!ids.length) return;
    audio.play('click', .35);
    const en = this.unitAt(p.x, p.y, 1); if (en) { this.send({ t: 'attack', ids, target: en.id }); this.mark(en.x, en.y, '#e0303f'); return; }
    const b = this.bldAt(p.x, p.y); if (b && !b.done) { this.send({ t: 'help', ids, bid: b.id }); this.mark(p.x, p.y, '#f0d060'); return; }
    if (b && damaged(b) && this.own().some(u => u.k === 'isci')) { this.send({ t: 'repair', ids, bid: b.id }); this.mark(p.x, p.y, '#f0d060'); audio.play('hammer', .5); return; }
    if (b && CFG.B[b.k].heal) { this.toMedic(b); return; }
    const n = this.nodeAt(p.x, p.y); if (n) { this.send({ t: 'gather', ids, node: n.id }); this.mark(p.x, p.y, '#f0d060'); return; }
    if (b && CFG.B[b.k].drop && this.own().some(u => u.carry)) { this.send({ t: 'dropoff', ids }); return; }
    this.send({ t: 'move', ids, x: p.x, y: p.y }); this.mark(p.x, p.y, '#9fe07a');
  }
  private right(p: { x: number; y: number }) {
    const cs = this.cs; audio.unlock();
    if (cs.placing) { cs.placing = null; return; }
    if (cs.selB) { const n = this.nodeAt(p.x, p.y); this.send({ t: 'rally', bid: cs.selB, x: p.x, y: p.y, node: n ? n.id : 0 }); this.mark(p.x, p.y, '#f0d060'); return; }
    this.command(p);
  }
  private place(p: { x: number; y: number }, shift: boolean) {
    const cs = this.cs, k = cs.placing!, D = CFG.B[k], tx = Math.round(p.x / TS - D.w / 2), ty = Math.round(p.y / TS - D.h / 2);
    const ws = this.own().filter(u => u.k === 'isci'); if (!ws.length) { cs.placing = null; return; }
    if (canPlace(cs.st, k, tx, ty) && canPay(cs.st, D.cost)) { this.send({ t: 'build', ids: ws.map(u => u.id), k, tx, ty }); audio.play('hammer', .7); if (!shift) cs.placing = null; }
  }
  private left(p: { x: number; y: number }, touch: boolean, shift: boolean) {
    const cs = this.cs, own = this.unitAt(p.x, p.y, 0);
    if (own) {
      const now = performance.now();
      if (now - this.lastClick.t < 350 && this.lastClick.id === own.id) {
        const { cam, view } = cs, vw = view.w / cam.z, vh = view.h / cam.z;
        this.select(cs.st.units.filter(u => !u.side && u.k === own.k && u.x > cam.x && u.x < cam.x + vw && u.y > cam.y && u.y < cam.y + vh));
      } else if (shift && cs.sel.has(own.id)) cs.sel.delete(own.id); else this.select([own], shift);
      this.lastClick = { t: now, id: own.id }; return;
    }
    if (touch && cs.sel.size) { this.command(p); return; }
    const b = this.bldAt(p.x, p.y);
    if (b) { const n = b.k === 'tarla' ? cs.st.nodes.find(n => n.bid === b.id) : undefined; cs.sel.clear(); cs.selB = n ? 0 : b.id; cs.selN = n ? n.id : 0; cs.placing = null; audio.play('click', .5); return; }
    const n = this.nodeAt(p.x, p.y);
    if (n) { cs.sel.clear(); cs.selB = 0; cs.selN = n.id; audio.play('click', .5); return; }
    cs.sel.clear(); cs.selB = 0; cs.selN = 0;
  }
  private inMM(p: { sx: number; sy: number }) { const m = this.r.mmRect(); return p.sx >= m.x && p.sx <= m.x + m.w && p.sy >= m.y && p.sy <= m.y + m.h; }
  private mmJump(p: { sx: number; sy: number }) { const m = this.r.mmRect(); this.centerOn((p.sx - m.x) / m.s * TS, (p.sy - m.y) / m.s * TS); }
  private down(e: PointerEvent) {
    audio.unlock(); const p = this.pt(e); this.cv.setPointerCapture(e.pointerId);
    if (e.button === 2) { if (this.cs.amove) { this.cs.amove = false; return; } this.right(p); return; }
    if (this.cs.amove && e.button === 0 && !this.inMM(p)) {
      const ids = [...this.cs.sel]; this.cs.amove = false;
      if (ids.length) { this.send({ t: 'amove', ids, x: p.x, y: p.y }); this.mark(p.x, p.y, '#c8102e'); audio.play('click', .6); }
      return;
    }
    if (this.inMM(p)) { this.mmJump(p); this.drag = { sx: 0, sy: 0, cx: 0, cy: 0, touch: false, moved: false, shift: false, mm: true }; return; }
    if (e.button === 1) { this.drag = { sx: p.sx, sy: p.sy, cx: this.cs.cam.x, cy: this.cs.cam.y, touch: false, moved: false, shift: false, pan: true }; return; }
    if (this.cs.placing) { this.place(p, e.shiftKey); return; }
    this.drag = { sx: p.sx, sy: p.sy, cx: this.cs.cam.x, cy: this.cs.cam.y, touch: e.pointerType !== 'mouse', moved: false, shift: e.shiftKey };
  }
  private move(e: PointerEvent) {
    const p = this.pt(e); this.r.hover = p; this.mouseIn = e.pointerType === 'mouse';
    const d = this.drag; if (!d) return;
    if (d.mm) { this.mmJump(p); return; }
    const dx = p.sx - d.sx, dy = p.sy - d.sy; if (Math.hypot(dx, dy) > 6) d.moved = true;
    if (d.pan || d.touch) { this.cs.cam.x = d.cx - dx / this.cs.cam.z; this.cs.cam.y = d.cy - dy / this.cs.cam.z; this.clamp(); }
    else if (d.moved) this.r.box = { x0: d.sx, y0: d.sy, x1: p.sx, y1: p.sy };
  }
  private up(e: PointerEvent) {
    const p = this.pt(e), d = this.drag; this.drag = null; const box = this.r.box; this.r.box = null;
    if (!d || d.mm || d.pan) return;
    if (!d.moved) { this.left(p, d.touch, d.shift); return; }
    if (!d.touch && box) {
      const { cam } = this.cs, x0 = cam.x + Math.min(box.x0, box.x1) / cam.z, x1 = cam.x + Math.max(box.x0, box.x1) / cam.z, y0 = cam.y + Math.min(box.y0, box.y1) / cam.z, y1 = cam.y + Math.max(box.y0, box.y1) / cam.z;
      const list = this.cs.st.units.filter(u => !u.side && u.x >= x0 && u.x <= x1 && u.y >= y0 && u.y <= y1);
      if (list.length) this.select(list, d.shift); else if (!d.shift) { this.cs.sel.clear(); this.cs.selB = 0; this.cs.selN = 0; }
    }
  }
  private key(e: KeyboardEvent) {
    const t = e.target as HTMLElement; if (t.closest('input,textarea')) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey || e.altKey;
    // kontrol grupları: e.code klavye düzeninden bağımsız (Shift+1 = "!" olsa da Digit1)
    const dg = /^(Digit|Numpad)([1-9])$/.exec(e.code);
    if (dg) { e.preventDefault(); this.group(+dg[2], e.ctrlKey || e.metaKey || e.shiftKey); return; }
    if (mod) return; // tarayıcı kısayollarına (Ctrl+C vb.) dokunma
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { this.keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); }
    if (e.code === 'Space' && !t.closest('button')) { e.preventDefault(); this.hooks.pause(); }
    else if (k === 'escape') { if (this.cs.amove) this.cs.amove = false; else if (this.cs.placing) this.cs.placing = null; else { this.cs.sel.clear(); this.cs.selB = 0; this.cs.selN = 0; } }
    else if (k === 'f') { if (this.hasSoldiers()) { this.cs.amove = !this.cs.amove; this.cs.placing = null; } }
    else if (e.code.startsWith('Key') && this.hooks.hotkey(e.code.slice(3).toLowerCase(), e.shiftKey)) e.preventDefault(); // fiziksel tuş: Shift ve TR "ı/İ" sorunu olmaz
    else if (k === '.') this.hooks.glob('idle'); else if (k === 'h') this.hooks.glob('hq'); else if (k === 'q') this.hooks.glob('army'); else if (k === 'm') this.hooks.mute(); else if (k === 'delete' || k === 'backspace') { if (this.cs.selB) { e.preventDefault(); this.hooks.demolish(); } }
  }
}
