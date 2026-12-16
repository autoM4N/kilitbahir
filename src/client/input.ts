import { CFG, TS, actor, bById, bRect, bSide, canPay, canPlace, damaged, mineB, mineU, nRect, type Building, type Command, type Side, type Unit } from '../sim';
import { audio } from './audio';
import type { Renderer } from './render/world';
import type { ClientState } from './state';
/** Sağ tık önizlemesi: imleç türü. */
export type HoverKind = '' | 'attack' | 'build' | 'repair' | 'heal' | 'gather' | 'drop' | 'rally' | 'select';
/** Yakınlaştırma sınırları. */
const Z_MIN = .45, Z_MAX = 1.7;

/** Fare, dokunma ve klavye. Oyuncu niyetini Command’lara çevirir; simülasyonu doğrudan değiştirmez. */
export class Input {
  keys = new Set<string>();
  private drag: { sx: number; sy: number; cx: number; cy: number; touch: boolean; moved: boolean; shift: boolean; pan?: boolean; mm?: boolean } | null = null;
  private mouseIn = false;
  private lastClick = { t: 0, id: 0 };
  private lastGroup = { t: 0, n: 0 };
  /** Ekrana değen parmaklar (ekran koordinatı). İki parmak olunca kıstırarak yakınlaştırma başlar. */
  private ptrs = new Map<number, { sx: number; sy: number }>();
  /** Kıstırma: başlangıçtaki parmak aralığı, zoom ve iki parmağın ortasındaki dünya noktası (parmakların altında sabit kalır). */
  private pinch: { d0: number; z0: number; wx: number; wy: number } | null = null;
  /** Dokunmatik yerleştirme: ilk dokunuşun yeri (önizleme). Aynı yere ikinci dokunuş onaylar. */
  private ghost: { x: number; y: number; k: string } | null = null;
  /** Son dokunuş parmakla mı yapıldı (ipucu metni buna göre değişir). */
  touchMode = false;
  constructor(private cv: HTMLCanvasElement, private cs: ClientState, private r: Renderer, private send: (c: Command) => void, private hooks: { pause: () => void; glob: (g: string) => void; mute: () => void; demolish: () => void; hotkey: (k: string, shift: boolean) => boolean }) {
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => this.down(e));
    cv.addEventListener('pointermove', e => this.move(e));
    cv.addEventListener('pointerup', e => this.up(e));
    cv.addEventListener('pointercancel', e => { this.ptrs.delete(e.pointerId); if (this.ptrs.size < 2) this.pinch = null; this.drag = null; this.r.box = null; });
    cv.addEventListener('pointerleave', e => { this.mouseIn = false; if (e.pointerType === 'mouse') r.hover = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); const p = this.pt(e); this.zoomAt(p.sx, p.sy, e.deltaY < 0 ? 1.1 : .9); }, { passive: false });
    document.addEventListener('keydown', e => this.key(e));
    document.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }
  pt(e: { clientX: number; clientY: number }) { const b = this.cv.getBoundingClientRect(), sx = e.clientX - b.left, sy = e.clientY - b.top, { cam } = this.cs; return { sx, sy, x: cam.x + sx / cam.z, y: cam.y + sy / cam.z }; }
  clamp() {
    const { cam, view, st } = this.cs, ww = st.map.w * TS, wh = st.map.h * TS, vw = view.w / cam.z, vh = view.h / cam.z;
    cam.x = vw >= ww ? (ww - vw) / 2 : Math.max(0, Math.min(ww - vw, cam.x)); cam.y = vh >= wh ? (wh - vh) / 2 : Math.max(0, Math.min(wh - vh, cam.y));
  }
  /** Ekrandaki (sx, sy) noktası yerinde kalacak şekilde yakınlaştır (f > 1) ya da uzaklaştır. */
  zoomAt(sx: number, sy: number, f: number) {
    const { cam } = this.cs, wx = cam.x + sx / cam.z, wy = cam.y + sy / cam.z;
    cam.z = Math.max(Z_MIN, Math.min(Z_MAX, cam.z * f)); cam.x = wx - sx / cam.z; cam.y = wy - sy / cam.z; this.clamp();
  }
  /** Ekranın ortasına göre yakınlaştır (+/− düğmeleri). */
  zoomBy(f: number) { this.zoomAt(this.cs.view.w / 2, this.cs.view.h / 2, f); }
  /** Esc ve İptal düğmesi: önce hücum modunu, sonra yerleştirmeyi, en son seçimi bırakır. */
  cancel() {
    const cs = this.cs; this.ghost = null;
    if (cs.recon) cs.recon = false;
    else if (cs.rallying) cs.rallying = false;
    else if (cs.amove) cs.amove = false;
    else if (cs.placing) { cs.placing = null; if (this.touchMode) this.r.hover = null; }
    else { cs.sel.clear(); cs.selB = 0; cs.selN = 0; }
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
  /** Karşı taraf (hikâyede düşman, çok oyunculuda karşı takım). */
  private get foe(): Side { return this.cs.team ? 0 : 1; }
  private unitAt(x: number, y: number, side?: Side) { let best: Unit | null = null, bd = 16; for (const u of this.cs.st.units) { if (side != null && u.side !== side) continue; if (u.side !== this.cs.team && !this.r.fog.seen(u.x, u.y)) continue; const d = Math.hypot(u.x - x, u.y - 4 - y); if (d < bd) { bd = d; best = u; } } return best; }
  /** Düelloda rakibin binası ancak sis kalkmış (keşfedilmiş) yerdeyse tıklanır. */
  private bldAt(x: number, y: number) { return this.cs.st.blds.find(b => { const R = bRect(b); return x >= R.x0 && x <= R.x1 && y >= R.y0 && y <= R.y1 && (bSide(b) === this.cs.team || this.r.fog.known((R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2)); }); }
  /** Emir verebildiğimiz bina (kendimizin ya da yönettiğimiz takım arkadaşınınki). */
  private mine(b: Building | undefined): boolean { return !!b && mineB(this.cs.st, this.cs.me, b); }
  /** Karşı takımın binası. */
  private enemyB(b: Building | undefined): boolean { return !!b && bSide(b) !== this.cs.team; }
  private nodeAt(x: number, y: number) { return this.cs.st.nodes.find(n => { const R = nRect(n); return x >= R.x0 - 4 && x <= R.x1 + 4 && y >= R.y0 - 4 && y <= R.y1 + 4; }); }
  private own() { return [...this.cs.sel].map(id => this.cs.st.uIdx.get(id)).filter((u): u is Unit => !!u && mineU(this.cs.st, this.cs.me, u)); }
  select(list: Unit[], add = false) { const cs = this.cs; if (!add) cs.sel.clear(); cs.selB = 0; cs.selN = 0; for (const u of list) cs.sel.add(u.id); cs.placing = null; cs.amove = false; cs.rallying = false; if (list.length) audio.play('click', .6); }
  /** Seçili birlikleri sıhhiye çadırının önüne yollar (çadır verilmezse en yakın bitmiş çadır). */
  toMedic(tent?: Building) {
    const us = this.own(); if (!us.length) return false;
    const cx = us.reduce((s, u) => s + u.x, 0) / us.length, cy = us.reduce((s, u) => s + u.y, 0) / us.length;
    if (!tent) { let bd = Infinity; for (const b of this.cs.st.blds) if (b.done && CFG.B[b.k].heal && bSide(b) === this.cs.team) { const R = bRect(b), d = Math.hypot((R.x0 + R.x1) / 2 - cx, (R.y0 + R.y1) / 2 - cy); if (d < bd) { bd = d; tent = b; } } }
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
    const list = (cs.groups[n] ?? []).map(id => cs.st.uIdx.get(id)).filter((u): u is Unit => !!u && mineU(cs.st, cs.me, u) && u.hp > 0);
    cs.groups[n] = list.map(u => u.id); if (!list.length) return;
    const now = performance.now();
    if (now - this.lastGroup.t < 350 && this.lastGroup.n === n) this.centerOn(list.reduce((s, u) => s + u.x, 0) / list.length, list.reduce((s, u) => s + u.y, 0) / list.length);
    else this.select(list);
    this.lastGroup = { t: now, n };
  }
  private mark(x: number, y: number, c: string) { this.r.marks.push({ x, y, c, t: performance.now() }); }
  /** Fare altındaki şeye sağ tıklanırsa ne olur: imleç bunu gösterir. Sıralama command() ile aynıdır. */
  hoverKind(): HoverKind {
    const h = this.r.hover; if (!h || this.drag || this.inMM(h)) return '';
    return this.kindAt(h);
  }
  /** Verilen noktaya komut verilirse ne olur (hoverKind ve dokunmatik seçim kuralı için). */
  private kindAt(h: { x: number; y: number }): HoverKind {
    const cs = this.cs;
    const own = this.own();
    if (own.length) {
      if (this.unitAt(h.x, h.y, this.foe)) return 'attack';
      const fb = this.bldAt(h.x, h.y); if (fb && this.enemyB(fb)) return own.some(u => u.k !== 'isci') ? 'attack' : 'select';
      const b = this.mine(fb) || (fb && CFG.B[fb.k].heal) ? fb : undefined; // takım arkadaşının binasına yalnızca yaralı götürülür
      if (b && !b.done && own.some(u => u.k === 'isci')) return 'build';
      if (b && damaged(b) && own.some(u => u.k === 'isci')) return 'repair';
      if (b && CFG.B[b.k].heal) return 'heal';
      const n = this.nodeAt(h.x, h.y); if (n && own.some(u => u.k === 'isci' || u.k === 'kagni')) return 'gather';
      if (b && CFG.B[b.k].drop && own.some(u => u.carry)) return 'drop';
    } else if (cs.selB && this.mine(bById(cs.st, cs.selB)) && CFG.B[bById(cs.st, cs.selB)!.k].trains) return 'rally';
    if (this.unitAt(h.x, h.y, cs.team) || this.bldAt(h.x, h.y) || this.nodeAt(h.x, h.y)) return 'select';
    return '';
  }
  private command(p: { x: number; y: number }) {
    const ids = [...this.cs.sel]; if (!ids.length) return;
    audio.play('click', .35);
    const en = this.unitAt(p.x, p.y, this.foe); if (en) { this.send({ t: 'attack', ids, target: en.id }); this.mark(en.x, en.y, '#e0303f'); return; }
    const fb = this.bldAt(p.x, p.y);
    if (fb && this.enemyB(fb)) { this.send({ t: 'attack', ids, target: -fb.id }); this.mark(p.x, p.y, '#e0303f'); return; } // çok oyunculu: karşı takımın binası
    const b = this.mine(fb) || (fb && CFG.B[fb.k].heal) ? fb : undefined; if (b && !b.done) { this.send({ t: 'help', ids, bid: b.id }); this.mark(p.x, p.y, '#f0d060'); return; }
    if (b && damaged(b) && this.own().some(u => u.k === 'isci')) { this.send({ t: 'repair', ids, bid: b.id }); this.mark(p.x, p.y, '#f0d060'); audio.play('hammer', .5); return; }
    if (b && CFG.B[b.k].heal) { this.toMedic(b); return; }
    const n = this.nodeAt(p.x, p.y); if (n) { this.send({ t: 'gather', ids, node: n.id }); this.mark(p.x, p.y, '#f0d060'); return; }
    if (b && CFG.B[b.k].drop && this.own().some(u => u.carry)) { this.send({ t: 'dropoff', ids }); return; }
    this.send({ t: 'move', ids, x: p.x, y: p.y }); this.mark(p.x, p.y, '#9fe07a');
  }
  private right(p: { x: number; y: number }) {
    const cs = this.cs; audio.unlock();
    if (cs.placing) { cs.placing = null; return; }
    if (cs.selB && !this.mine(bById(cs.st, cs.selB))) { cs.selB = 0; this.command(p); return; } // rakibin binası seçiliydi: emir yok
    if (cs.selB) { const n = this.nodeAt(p.x, p.y); this.send({ t: 'rally', bid: cs.selB, x: p.x, y: p.y, node: n ? n.id : 0 }); this.mark(p.x, p.y, '#f0d060'); return; }
    this.command(p);
  }
  private place(p: { x: number; y: number }, shift: boolean) {
    const cs = this.cs, k = cs.placing!, D = CFG.B[k], tx = Math.round(p.x / TS - D.w / 2), ty = Math.round(p.y / TS - D.h / 2);
    const ws = this.own().filter(u => u.k === 'isci'); if (!ws.length) { cs.placing = null; return; }
    if (canPlace(cs.st, k, tx, ty) && canPay(cs.st, D.cost, actor(cs.st, cs.me))) { this.send({ t: 'build', ids: ws.map(u => u.id), k, tx, ty }); audio.play('hammer', .7); if (!shift) cs.placing = null; }
  }
  private left(p: { x: number; y: number }, touch: boolean, shift: boolean) {
    const cs = this.cs, hit = this.unitAt(p.x, p.y, cs.team), own = hit && mineU(cs.st, cs.me, hit) ? hit : null; // takım arkadaşının askeri seçilmez
    if (own) {
      const now = performance.now();
      if (now - this.lastClick.t < 350 && this.lastClick.id === own.id) {
        const { cam, view } = cs, vw = view.w / cam.z, vh = view.h / cam.z;
        this.select(cs.st.units.filter(u => mineU(cs.st, cs.me, u) && u.k === own.k && u.x > cam.x && u.x < cam.x + vw && u.y > cam.y && u.y < cam.y + vh));
      } else if (shift && cs.sel.has(own.id)) cs.sel.delete(own.id); else this.select([own], shift);
      this.lastClick = { t: now, id: own.id }; return;
    }
    if (touch && cs.rallying && cs.selB) { this.right(p); cs.rallying = false; return; } // toplanma noktası: sağ tıkla aynı
    // parmakla: seçim varken dokunmak komuttur. Ama komut anlamı olmayan kendi binamıza dokunmak (ör. askerler seçiliyken kışla) o binayı seçer;
    // böylece önce seçimi bırakmak gerekmez.
    if (touch && cs.sel.size && !(this.bldAt(p.x, p.y) && this.kindAt(p) === 'select')) { this.command(p); return; }
    const b = this.bldAt(p.x, p.y);
    if (b) { const n = b.k === 'tarla' ? cs.st.nodes.find(n => n.bid === b.id) : undefined; cs.sel.clear(); cs.selB = n ? 0 : b.id; cs.selN = n ? n.id : 0; cs.placing = null; audio.play('click', .5); return; }
    const n = this.nodeAt(p.x, p.y);
    if (n) { cs.sel.clear(); cs.selB = 0; cs.selN = n.id; audio.play('click', .5); return; }
    cs.sel.clear(); cs.selB = 0; cs.selN = 0;
  }
  private inMM(p: { sx: number; sy: number }) { if (!this.r.minimapOn) return false; const m = this.r.mmRect(); return p.sx >= m.x && p.sx <= m.x + m.w && p.sy >= m.y && p.sy <= m.y + m.h; }
  private mmJump(p: { sx: number; sy: number }) { const m = this.r.mmRect(); this.centerOn((p.sx - m.x) / m.s * TS, (p.sy - m.y) / m.s * TS); }
  /** Dokunmatik yerleştirme: ilk dokunuş önizleme koyar; önizlemenin üstüne ikinci dokunuş inşa ettirir, başka yere dokunmak önizlemeyi taşır. */
  private touchPlace(p: { sx: number; sy: number; x: number; y: number }) {
    const cs = this.cs, D = CFG.B[cs.placing!], g = this.ghost;
    if (g && g.k === cs.placing) {
      const tx = Math.round(g.x / TS - D.w / 2), ty = Math.round(g.y / TS - D.h / 2), m = TS / 2;
      if (p.x >= tx * TS - m && p.x <= (tx + D.w) * TS + m && p.y >= ty * TS - m && p.y <= (ty + D.h) * TS + m) {
        this.place(g, false);
        if (!cs.placing) { this.ghost = null; this.r.hover = null; }
        return;
      }
    }
    this.ghost = { x: p.x, y: p.y, k: cs.placing! }; this.r.hover = { sx: p.sx, sy: p.sy, x: p.x, y: p.y }; audio.play('click', .4);
  }
  /** İki parmak değdi: kıstırmayı başlat, tek parmakla başlamış sürüklemeyi bırak. */
  private startPinch() {
    const [a, b] = [...this.ptrs.values()], { cam } = this.cs, mx = (a.sx + b.sx) / 2, my = (a.sy + b.sy) / 2;
    this.pinch = { d0: Math.max(10, Math.hypot(a.sx - b.sx, a.sy - b.sy)), z0: cam.z, wx: cam.x + mx / cam.z, wy: cam.y + my / cam.z };
    this.drag = null; this.r.box = null;
  }
  private down(e: PointerEvent) {
    audio.unlock(); const p = this.pt(e); this.cv.setPointerCapture(e.pointerId);
    const touch = e.pointerType !== 'mouse'; this.touchMode = touch;
    if (touch) {
      this.ptrs.set(e.pointerId, { sx: p.sx, sy: p.sy });
      if (this.ptrs.size === 2) { this.startPinch(); return; }
      if (this.ptrs.size > 2) return;
    }
    if (e.button === 2) { if (this.cs.amove || this.cs.recon) { this.cs.amove = this.cs.recon = false; return; } this.right(p); return; }
    if (this.cs.recon && e.button === 0) { // keşif uçuşu: haritada ya da küçük haritada hedefe tıkla
      let x = p.x, y = p.y; if (this.inMM(p)) { const m = this.r.mmRect(); x = (p.sx - m.x) / m.s * TS; y = (p.sy - m.y) / m.s * TS; }
      this.cs.recon = false; this.send({ t: 'recon', x, y }); this.mark(x, y, '#e8c45a'); audio.play('click', .6); return;
    }
    if (this.cs.amove && e.button === 0 && !this.inMM(p)) {
      const ids = [...this.cs.sel]; this.cs.amove = false;
      if (ids.length) { this.send({ t: 'amove', ids, x: p.x, y: p.y }); this.mark(p.x, p.y, '#c8102e'); audio.play('click', .6); }
      return;
    }
    if (this.inMM(p)) { this.mmJump(p); this.drag = { sx: 0, sy: 0, cx: 0, cy: 0, touch: false, moved: false, shift: false, mm: true }; return; }
    if (e.button === 1) { this.drag = { sx: p.sx, sy: p.sy, cx: this.cs.cam.x, cy: this.cs.cam.y, touch: false, moved: false, shift: false, pan: true }; return; }
    if (this.cs.placing && !touch) { this.place(p, e.shiftKey); return; } // parmakta yerleştirme dokunuşta (up) yapılır, böylece sürükleyip kamera kaydırılabilir
    this.drag = { sx: p.sx, sy: p.sy, cx: this.cs.cam.x, cy: this.cs.cam.y, touch, moved: false, shift: e.shiftKey };
  }
  private move(e: PointerEvent) {
    const p = this.pt(e), touch = e.pointerType !== 'mouse';
    if (!touch) { this.r.hover = p; this.mouseIn = true; } // parmakta "gezinme" yok: önizleme dokunulan yerde kalır
    if (touch && this.ptrs.has(e.pointerId)) this.ptrs.set(e.pointerId, { sx: p.sx, sy: p.sy });
    if (this.pinch && this.ptrs.size >= 2) {
      const [a, b] = [...this.ptrs.values()], P = this.pinch, { cam } = this.cs, mx = (a.sx + b.sx) / 2, my = (a.sy + b.sy) / 2;
      cam.z = Math.max(Z_MIN, Math.min(Z_MAX, P.z0 * Math.hypot(a.sx - b.sx, a.sy - b.sy) / P.d0));
      cam.x = P.wx - mx / cam.z; cam.y = P.wy - my / cam.z; this.clamp(); // iki parmak birlikte kayarsa harita da kayar
      return;
    }
    const d = this.drag; if (!d) return;
    if (d.mm) { this.mmJump(p); return; }
    const dx = p.sx - d.sx, dy = p.sy - d.sy; if (Math.hypot(dx, dy) > 6) d.moved = true;
    if (d.pan || d.touch) { this.cs.cam.x = d.cx - dx / this.cs.cam.z; this.cs.cam.y = d.cy - dy / this.cs.cam.z; this.clamp(); }
    else if (d.moved) this.r.box = { x0: d.sx, y0: d.sy, x1: p.sx, y1: p.sy };
  }
  private up(e: PointerEvent) {
    this.ptrs.delete(e.pointerId);
    if (this.pinch) { if (this.ptrs.size < 2) this.pinch = null; this.drag = null; return; } // kıstırmadan kalkan parmak dokunuş sayılmaz
    const p = this.pt(e), d = this.drag; this.drag = null; const box = this.r.box; this.r.box = null;
    if (!d || d.mm || d.pan) return;
    if (!d.moved) { if (d.touch && this.cs.placing) this.touchPlace(p); else this.left(p, d.touch, d.shift); return; }
    if (!d.touch && box) {
      const { cam } = this.cs, x0 = cam.x + Math.min(box.x0, box.x1) / cam.z, x1 = cam.x + Math.max(box.x0, box.x1) / cam.z, y0 = cam.y + Math.min(box.y0, box.y1) / cam.z, y1 = cam.y + Math.max(box.y0, box.y1) / cam.z;
      const list = this.cs.st.units.filter(u => mineU(this.cs.st, this.cs.me, u) && u.x >= x0 && u.x <= x1 && u.y >= y0 && u.y <= y1);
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
    else if (k === 'escape') this.cancel();
    else if (k === 'f') { if (this.hasSoldiers()) { this.cs.amove = !this.cs.amove; this.cs.placing = null; } }
    else if (e.code.startsWith('Key') && this.hooks.hotkey(e.code.slice(3).toLowerCase(), e.shiftKey)) e.preventDefault(); // fiziksel tuş: Shift ve TR "ı/İ" sorunu olmaz
    else if (k === '.') this.hooks.glob('idle'); else if (k === 'h') this.hooks.glob('hq'); else if (k === 'q') this.hooks.glob('army'); else if (k === 'm') this.hooks.mute(); else if (k === 'delete' || k === 'backspace') { if (this.cs.selB) { e.preventDefault(); this.hooks.demolish(); } }
  }
}
