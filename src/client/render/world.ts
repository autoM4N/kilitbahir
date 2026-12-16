import { bRect, bSide, CFG, FRONTS, TS, canPay, canPlace, unitDef, westOf, type Building, type BuildingKind, type Fx, type GameState, type NodeKind, type ResNode, type Unit, type UnitKind } from './simview';
import { audio, type Sfx } from '../audio';
import type { ClientState } from '../state';
import { renderTerrain } from './terrain';
import { ProceduralSkin, type AnimInfo, type UnitSkin } from './skins';
import { sprites, type SpriteName } from './sprites';
import { T_LAKE, T_SEA, actor, bOwn, isNight, lit, mineB, mineU, nightLevel, rainAt, type Nation, type Ship } from '../../sim';
import { tabyaRange } from '../../sim/naval';
import { Fog } from './fog';
import { topShip } from './ships';
import { drawPlane, planeShadow } from './plane';
import { heroOf } from '../../sim/hero';
import { runway } from '../../sim/air';
import { drawDebug } from './debug';
import { BAKED_FLAG, medFlag, natFlag, natOf } from '../nations';
import { sx, t as tr } from '../../i18n';

interface Particle extends Fx { born: number }
interface Corpse { x: number; y: number; k: UnitKind; side: 0 | 1; o: number; born: number }
interface Track { px: number; py: number; cx: number; cy: number; dist: number; step: number; mt: number }
export interface Mark { x: number; y: number; c: string; t: number }
/** İkonu çizilecek şey: bina, kaynak ya da birim türü. */
export type IconSubject = { b: BuildingKind } | { n: NodeKind } | { u: UnitKind };
/** İkon için uydurulan nesnelerin kimliği: gerçek nesnelerle (ve seçimle) asla çakışmaz. */
const ICON_ID = 1e9;
/** Ateş eden ya da isabet alan gemi sisin içinde bu kadar süre görünür (ms). */
const SHIP_FLASH_MS = 4000;
/** Uçakların çizim ölçeği (1 ≈ 52 px kanat açıklığı). */
const PLANE_S = 1.35, PARK_S = 1; // uçuşta ve pistte tayyare ölçeği

/** Türk bayrağı (menü ve hikâye). Düelloda binalar natFlag ile tarafın bayrağını taşır. */
export const flagImg = (c: CanvasRenderingContext2D, x: number, y: number, s = 1) => natFlag(c, 'tr', x, y, s);
const hpBar =(c: CanvasRenderingContext2D, x: number, y: number, w: number, f: number) => {
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x - w / 2, y, w, 4);
  c.fillStyle = f > .5 ? '#7bc34f' : f > .25 ? '#e0b030' : '#d8323c'; c.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, f)), 4);
};

export class Renderer {
  terrain!: { big: HTMLCanvasElement; mini: HTMLCanvasElement };
  skin: UnitSkin = new ProceduralSkin();
  private fx: Particle[] = [];
  private corpses: Corpse[] = [];
  private tracks = new Map<number, Track>();
  marks: Mark[] = [];
  hover: { sx: number; sy: number; x: number; y: number } | null = null;
  box: { x0: number; y0: number; x1: number; y1: number } | null = null;
  private decals: { x: number; y: number; n: SpriteName; born: number; w: number }[] = [];
  /** Ateş eden ya da ateş alan gemi sisin içinde bu zamana kadar görünür (gemi kimliği → ms). */
  private flashed = new Map<number, number>();
  /** Sise giren gemilerin son görüldüğü yer: orası yeniden görülene ya da gemi yok olana dek soluk gölge olarak kalır. */
  private ghosts = new Map<number, { x: number; y: number; back: boolean; k: Ship['k']; id: number; fogged: boolean }>();
  /** Bu karede görülen gemiler (küçük harita da kullanır). */
  private seenShips = new Set<number>();
  constructor(private c: CanvasRenderingContext2D, private cs: ClientState) {
    // atlas yüklenince araziyi süslemeleriyle yeniden çiz
    sprites.onReady(() => { if (this.terrain) this.terrain = renderTerrain(this.cs.st); });
  }
  readonly fog = new Fog();
  /** F8 hata ayıklama katmanı: nesnelerin iç verisini üzerlerine yazar (debug.ts). */
  debug = false;
  /** Köşedeki küçük harita (mobil arayüzde kapalı: oynanan alan büyüsün). */
  minimapOn = true;
  /** Düelloda rakibin binası yalnızca keşfedilmiş yerde çizilir. */
  private bVis(b: Building) { if (bSide(b) === this.cs.team || this.iconMode) return true; const R = bRect(b); return this.fog.known((R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2); }
  reset() { const st = this.cs.st; if (this.skin instanceof ProceduralSkin) { this.skin.nat = p => natOf(st, p); this.skin.hero = () => heroOf(st); } this.fog.me = this.cs.team; this.fog.reset(this.cs.st); this.terrain = renderTerrain(this.cs.st); this.fx = []; this.corpses = []; this.tracks.clear(); this.marks = []; this.decals = []; this.flashed.clear(); this.ghosts.clear(); this.seenShips.clear(); }

  /** İkon çiziliyor: etiket, seçim çerçevesi gibi harita ayrıntıları atlanır; tarla dolu gösterilir. */
  private iconMode = false;
  /**
   * Arayüz ikonu: bina, kaynak ya da birimi oyundaki görünümüyle başka bir tuvale çizer.
   * Bina ve kaynak (0,0) karesinden başlar; birimin ayağı (0,0) civarındadır.
   */
  paintIcon(target: CanvasRenderingContext2D, s: IconSubject) {
    const keep = this.c; this.c = target; this.iconMode = true;
    try {
      if ('b' in s) {
        const D = CFG.B[s.b];
        this.bld({ id: ICON_ID, k: s.b, tx: 0, ty: 0, hp: D.hp, done: true, prog: D.time, q: [], cd: 0, rally: null }, performance.now());
      } else if ('n' in s) {
        const D = CFG.NODES[s.n];
        this.node({ id: ICON_ID, kind: s.n, res: D.res, amt: D.amt, max: D.amt, tx: 0, ty: 0, w: D.w, h: D.h, block: D.block, bid: 0 });
      } else {
        const u: Unit = { id: 0, k: s.u, side: s.u === 'inf' || s.u === 'elite' ? 1 : 0, x: 0, y: 0, hp: 1, cd: 0, s: 'idle', path: [], tgt: 0, node: 0, bid: 0, carry: 0, ck: '', gt: 0, re: 0, face: 1, auto: false, act: '', actT: -99, lx: 0, ly: 0, stuck: 0, mv: 0, run: 0, mor: 80, bay: 0 };
        this.skin.draw(target, u, { moving: false, phase: 0, now: 0, actAge: 1e9, working: false });
      }
    } finally { this.c = keep; this.iconMode = false; }
  }

  /** Simülasyonun bu tick ürettiği olayları görsel efekte ve sese çevirir. */
  /** Dünya noktası deniz ya da göl mü? */
  private water(x: number, y: number) { const m = this.cs.st.map, tx = Math.floor(x / TS), ty = Math.floor(y / TS); if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return true; const v = m.t[ty * m.w + tx]; return v === T_SEA || v === T_LAKE; }
  ingest(list: Fx[], now: number) {
    const { cam, view } = this.cs, cx = cam.x + view.w / cam.z / 2, cy = cam.y + view.h / cam.z / 2, span = view.w / cam.z;
    for (let f of list) {
      let wet = false;
      if (f.t === 'shell' && this.cs.st.ships.length) { // namlu alevi gemiyi ele verir: ateş eden gemi ve tabyanın vurduğu gemi bir süre görünür
        for (const s of this.cs.st.ships) if ((f.ax !== undefined && Math.hypot(s.x - f.ax, s.y - 10 - (f.ay ?? 0)) < 30) || Math.hypot(s.x - f.bx, s.y - 6 - f.by) < 30) this.flashed.set(s.id, now + SHIP_FLASH_MS);
      }
      if (f.t === 'die') { this.corpses.push({ x: f.bx, y: f.by, k: f.k as UnitKind, side: f.side ?? 0, o: f.o ?? f.side ?? 0, born: now }); if (this.corpses.length > 160) this.corpses.shift(); }
      else if ((f.t === 'bboom' || f.t === 'shell') && this.water(f.bx, f.by)) { // denize düşen mermi: iz bırakmaz, su sıçratır
        if (this.fx.length < 700) this.fx.push({ ...f, t: f.t === 'shell' ? 'shell' : 'splash', k: 'big', born: now });
        if (f.t === 'shell' && this.fx.length < 700) this.fx.push({ t: 'splash', bx: f.bx, by: f.by, k: 'big', born: now + 380 });
        if (f.t === 'bboom') f = { ...f, t: 'splash' }; // patlama sesi yerine su sesi; top atış sesi kalır
        else wet = true;
      }
      else if (this.fx.length < 700) this.fx.push({ ...f, born: now });
      if ((f.t === 'bboom' || f.t === 'shell') && !wet) { this.decals.push({ x: f.bx + (f.t === 'shell' ? 0 : 0), y: f.by, n: (f.bx | 0) % 2 ? 'krater1' : 'krater2', born: now, w: f.t === 'shell' ? 22 : 34 }); if (this.decals.length > 80) this.decals.shift(); }
      const sx = f.ax ?? f.bx, sy = f.ay ?? f.by, d = Math.hypot(sx - cx, sy - cy);
      const near = Math.max(0, 1 - d / (span * 1.1)), pan = (sx - cx) / (span * .6);
      const map: Partial<Record<Fx['t'], [Sfx, number]>> = {
        shot: ['rifle', .5], mg: ['mg', .55], eshot: ['erifle', .45], shell: ['cannon', .9], bboom: ['boom', 1], chop: ['chop', .32], // pick (zeytin, böğürtlen) ve baa (koyun) sessiz: üst üste binince rahatsız ediyordu
        hammer: ['hammer', .3], deposit: ['deposit', .3], built: ['built', .9], repaired: ['built', .6], trained: ['trained', .8], die: ['die', .4], wreck: ['wreck', 1],
        slash: ['slash', .6], charge: ['charge', .9], demolish: ['wreck', .8], embark: ['splash', .4],
        lagim: ['boom', 1], bayonet: ['charge', 1], defuse: ['built', .7], mine: ['boom', 1], sink: ['wreck', 1], shiphit: ['blast', .7], splash: ['splash', .5],
        incoming: ['incoming', 1],
      };
      const night = isNight(this.cs.st);
      if (f.t === 'shell') { // atış: zırhlı ağır top, karada sahra topu ve vadide yankısı; karaya düşen topçu mermisinde şarapnel
        const ship = this.water(f.ax ?? f.bx, f.ay ?? f.by);
        audio.play(ship ? 'howitzer' : 'cannon', .9 * near, pan);
        if (!ship) { audio.play('echo', .6 * near, -pan, .35); if (!wet) audio.play('shrapnel', .7 * Math.max(0, 1 - Math.hypot(f.bx - cx, f.by - cy) / (span * 1.1)), (f.bx - cx) / (span * .6), .45); }
        continue;
      }
      if (f.t === 'shot' && f.k === 'keskin') { audio.play('sniper', .8 * near, pan); audio.play('echo', .3 * near, -pan, .3); continue; } // keskin nişancı: ağır, yankılı tek atış
      if (f.t === 'eshot' && f.k === 'oto') { audio.play('mg', .5 * near, pan); continue; } // zırhlı otomobilin makinelisi
      if (f.t === 'grenade') { audio.play('blast', .55 * near, pan, .32); continue; } // fitil, sonra patlama
      if (f.t === 'hero') { audio.play('bugle', 1); audio.play('charge', f.k === 'kemal' ? .9 : .5, pan, .6); continue; } // emir: boru ve askerlerin cevabı
      if (f.t === 'plane' || f.t === 'recon') { audio.play('plane', .9); continue; }
      if (f.t === 'hill') { audio.play('bugle', f.side === this.cs.team ? .7 : .4); continue; } // tepe ele geçti
      if (f.t === 'car') { audio.play('engine', Math.max(.5, near), pan); continue; } // zırhlı otomobil karaya çıktı
      if (f.t === 'down') { audio.play('flak', near, pan); audio.play('boom', .7 * near, pan, 1.6); continue; }
      if (f.t === 'trained' && f.k === 'komutan') { audio.play('bugle', 1); audio.play('charge', .5, pan, .5); continue; }
      if (f.t === 'die' && f.k === 'oto') { audio.play('blast', near, pan); audio.play('debris', .7 * near, pan, .4); continue; }
      if (f.t === 'mg' && (this.cs.st.planes ?? []).some(p => Math.abs(p.x - f.bx) < 60)) { audio.play('airmg', .6 * near, pan); continue; } // uçağa ateş
      if (f.t === 'shot' && f.k === 'karargah') { audio.play('pistol', .7 * near, pan); continue; } // karargâhı subaylar savunur
      if (f.t === 'charge' && f.k === 'sipahi') { audio.play('hooves', near, pan); continue; } // sipahi dörtnala yüklenir
      if (f.t === 'built' && f.k === 'siper') audio.play('wire', Math.max(.4, near), pan, .3); // siperin önüne tel örgü
      if (f.t === 'shiphit') audio.play('armour', .7 * near, pan, .05); // zırh sacına isabet
      if ((f.t === 'wreck' || f.t === 'demolish') || (f.t === 'bboom' && !wet && Math.random() < .3)) audio.play('debris', .8 * near, pan, .5); // düşen moloz
      if (f.t === 'eshot' && Math.random() < .08) audio.play('bullet', .6 * near, pan); // ara sıra vızıltı, sekme ya da kum torbasına isabet
      if (f.t === 'lagim') audio.play('debris', near, pan, .9);
      if (f.t === 'trained' && (f.k === 'sipahi' || f.k === 'kagni')) { audio.play(f.k === 'sipahi' ? 'hooves' : 'snort', Math.max(.4, near), pan); continue; }
      if (f.t === 'landing') { audio.play('bugle', .9); if (night) audio.play('flare', .8, pan); } // gece çıkarmasında işaret fişeği
      else if (f.t === 'letter') audio.play('letter', .7);
      else if (f.t === 'horn') audio.play('horn', .9, pan); // uzaktan gelir: uzaklıkla kısılmaz
      else if (f.t === 'pass') audio.play('gong', 1);
      else if (f.t === 'alarm') audio.play('gong', .8);
      else { const m = map[f.t]; if (m) audio.play(m[0], m[1] * (f.t === 'built' || f.t === 'trained' ? Math.max(.4, near) : near), pan); }
    }
  }

  /** Her simülasyon tick’inden sonra çağrılır: hareket ve yürüme fazı tick bazında, kareden bağımsız ölçülür. */
  afterStep(st: GameState) {
    for (const u of st.units) {
      let tr = this.tracks.get(u.id);
      if (!tr) { tr = { px: u.x, py: u.y, cx: u.x, cy: u.y, dist: (u.id * 13) % 20, step: 0, mt: 0 }; this.tracks.set(u.id, tr); continue; }
      const d = Math.hypot(u.x - tr.cx, u.y - tr.cy);
      if (d > 40) { tr.px = u.x; tr.py = u.y; } else { tr.px = tr.cx; tr.py = tr.cy; } // takılmadan kurtarılınca sıçrama yumuşatılmaz
      tr.cx = u.x; tr.cy = u.y; tr.step = d; tr.dist += d;
      tr.mt = d > .4 ? 3 : Math.max(0, tr.mt - 1);
    }
    if (st.t % 50 === 0) for (const id of this.tracks.keys()) if (!st.uIdx.has(id)) this.tracks.delete(id);
  }
  private anim(u: Unit, now: number, st: GameState, alpha: number): { a: AnimInfo; x: number; y: number } {
    const tr = this.tracks.get(u.id);
    const x = tr ? tr.px + (tr.cx - tr.px) * alpha : u.x, y = tr ? tr.py + (tr.cy - tr.py) * alpha : u.y;
    const moving = !!tr && tr.mt > 0, phase = tr ? (tr.dist - tr.step * (1 - alpha)) * .32 : 0;
    const working = (u.s === 'gather' || u.s === 'build' || u.s === 'repair') && !u.path.length && !moving;
    return { a: { moving, phase, now, actAge: (st.t - u.actT + alpha) * CFG.TICK_MS / Math.max(1, this.cs.speed), working }, x, y };
  }

  draw(now: number, alpha = 1) {
    const { c } = this, cs = this.cs, st = cs.st, { cam, view } = cs, F = FRONTS[st.front];
    c.fillStyle = '#1f5673'; c.fillRect(0, 0, view.w, view.h);
    c.save(); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
    const vx0 = cam.x - 90, vy0 = cam.y - 90, vx1 = cam.x + view.w / cam.z + 90, vy1 = cam.y + view.h / cam.z + 90;
    const vis = (x: number, y: number) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
    c.drawImage(this.terrain.big, 0, 0);
    if (!this.iconMode) this.fog.update(st);
    // dalga çizgileri
    const t = now / 1000; c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.5;
    for (let i = 0; i < 90; i++) {
      const bx = (i * 211) % (st.map.w * TS), by = (i * 137) % (st.map.h * TS), tx = Math.floor(bx / TS), ty = Math.floor(by / TS);
      if (st.map.t[ty * st.map.w + tx] !== 2) continue;
      const x = bx + ((t * 10 + i * 17) % 50) - 25; if (vis(x, by)) { c.beginPath(); c.moveTo(x, by); c.lineTo(x + 14, by); c.stroke(); }
    }
    this.decals = this.decals.filter(d => now - d.born < 45000);
    for (const d of this.decals) if (vis(d.x, d.y)) { c.globalAlpha = Math.min(.85, 1 - (now - d.born) / 45000); sprites.drawCenter(c, d.n, d.x, d.y, d.w); c.globalAlpha = 1; }
    for (const b of st.blds) if (CFG.B[b.k].walk && vis(b.tx * TS, b.ty * TS) && this.bVis(b)) this.bld(b, now);
    for (const k of this.corpses) if (vis(k.x, k.y)) this.skin.drawCorpse(c, k.x, k.y, k.k, k.side, now - k.born, k.o);
    this.corpses = this.corpses.filter(k => now - k.born < 4200);
    for (const n of st.nodes) if (n.kind !== 'tarla' && vis(n.tx * TS, n.ty * TS)) this.node(n);
    this.hillFlags(st, now, vis); // ele geçirilen tepelerde bayrak, ele geçirme ilerlemesi
    // çıkarma gemileri ve sandallar
    const active = new Set(st.spawns.filter(s => s.beach >= 0).map(s => s.beach)); // güneyden karadan gelenin gemisi yok
    for (const b of active) { const B = F.beaches[b], sp = st.spawns.filter(s => s.beach === b), mx = sp.reduce((a, s) => a + s.x, 0) / sp.length, my = sp.reduce((a, s) => a + s.y, 0) / sp.length, o = this.offshore(mx, my, B.dir[0], B.dir[1], 6); this.ship(o.x - B.dir[1] * 95 + Math.sin(t * .4 + b) * 8, o.y + B.dir[0] * 95, 1.2, 'gemi4'); } // muhribin yanında
    for (const s of st.spawns) {
      const dt = s.at - st.t; if (dt > 70 || s.beach < 0 || !vis(s.x, s.y)) continue;
      const [dx, dy] = F.beaches[s.beach].dir, bx = s.x + dx * (24 + dt * 2.2), by = s.y + dy * (24 + dt * 2.2);
      const bob = Math.sin(now / 260 + s.x * .13) * 2.4, roll = Math.sin(now / 340 + s.y * .1) * .07; // dalgada sallanan filika
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.2; c.beginPath(); c.arc(bx - dx * 16, by + 8, 7 + (now / 90 % 6), Math.atan2(dy, dx) + 2.4, Math.atan2(dy, dx) + 3.9); c.stroke();
      c.save(); c.translate(bx, by + bob); c.rotate(roll); c.translate(-bx, -by);
      const drew = sprites.draw(c, (['sandal1', 'sandal2', 'sandal3', 'sandal4'] as const)[s.x % 4 | 0], bx, by + 6, 40, dx > 0);
      c.restore();
      if (!drew) { c.fillStyle = '#5a3d22'; c.beginPath(); c.ellipse(bx, by, 14, 5, Math.atan2(dy, dx), 0, 7); c.fill(); }
      c.fillStyle = '#4f5f73'; c.beginPath(); c.arc(bx - 4, by - 4 + bob, 2.6, 0, 7); c.arc(bx + 4, by - 4 + bob, 2.6, 0, 7); c.fill();
    }
    if (st.flags.tahliye && st.units.some(u => u.retreat)) F.beaches.forEach((B, i) => { const o = this.offshore((B.x0 + B.x1 + 1) / 2 * TS, (B.y0 + B.y1 + 1) / 2 * TS, B.dir[0], B.dir[1], 3); this.ship(o.x + B.dir[1] * 95 + Math.sin(t * .3 + i) * 6, o.y - B.dir[0] * 95, 1.1, 'gemi4'); });
    if (st.bomb) { const [dx, dy] = westOf(st, st.bomb), o = this.offshore(st.bomb.x, st.bomb.y, dx, dy, 4); this.ship(o.x, o.y, 1.4, 'gemi2'); this.ship(o.x + dx * 60, o.y + 80, 1.2, 'gemi3'); }
    // 18 Mart: mayınlar (bizim, hep görünür) ve düşman gemileri (görülen ya da ışıldakla aydınlatılan)
    for (const m of st.mines) if (vis(m.x, m.y)) {
      const bob = Math.sin(now / 500 + m.id) * 1.2; c.fillStyle = 'rgba(20,22,26,.75)'; c.beginPath(); c.arc(m.x, m.y + bob, 4.5, 0, 7); c.fill();
      c.strokeStyle = 'rgba(20,22,26,.75)'; c.lineWidth = 1.3; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.05; c.moveTo(m.x + Math.cos(a) * 4, m.y + bob + Math.sin(a) * 4); c.lineTo(m.x + Math.cos(a) * 7, m.y + bob + Math.sin(a) * 7); } c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(m.x, m.y + 5, 7, 2, 0, 0, 7); c.stroke();
    }
    this.seenShips.clear();
    for (const s of st.ships) {
      if (!(this.fog.seen(s.x, s.y) || (isNight(st) && lit(st, s.x, s.y)) || (this.flashed.get(s.id) ?? 0) > now)) continue;
      this.seenShips.add(s.id); this.ghosts.set(s.id, { x: s.x, y: s.y, back: s.back, k: s.k, id: s.id, fogged: false });
      if (vis(s.x, s.y)) this.warship(s, now);
    }
    for (const [id, g] of this.ghosts) { // son görülen yer: gemi batmış ya da çıkmışsa, ya da o yer sise girip yeniden görüldüyse (gemi artık orada değil) silinir
      if (this.seenShips.has(id)) continue;
      const here = this.fog.seen(g.x, g.y); if (!here) g.fogged = true;
      if (!st.ships.some(s => s.id === id) || (here && g.fogged)) { this.ghosts.delete(id); continue; }
      if (vis(g.x, g.y)) this.ghostShip(g);
    }
    for (const p of this.patrols(st)) if (vis(p.x, p.y)) this.patrolShip(p, now); // koyların açığındaki muhripler
    for (const b of st.blds) if (!CFG.B[b.k].walk && vis(b.tx * TS, b.ty * TS) && this.bVis(b)) this.bld(b, now);
    const us = st.units.filter(u => vis(u.x, u.y) && (u.side === cs.team || this.iconMode || this.fog.seen(u.x, u.y))).sort((a, b) => a.y - b.y);
    for (const u of us) {
      const { a, x, y } = this.anim(u, now, st, alpha), sel = cs.sel.has(u.id), wide = u.k === 'mg' || u.k === 'sipahi';
      // çok oyunculu: karşı takımın askerleri kendi birimlerimizle aynı görünür; ayaklarının altındaki kırmızı halka ve flama ayırır.
      // takım arkadaşlarının askerleri mavi halkalıdır
      const foe = st.mode && u.side !== cs.team, ally = st.mode && !foe && !mineU(st, cs.me, u);
      if (foe || ally) {
        c.fillStyle = foe ? 'rgba(200,30,45,.38)' : 'rgba(50,120,215,.32)'; c.strokeStyle = foe ? '#c81e2d' : '#3278d7'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, y + 9, wide ? 14 : 9, 4, 0, 0, 7); c.fill(); c.stroke();
      }
      if (sel) { c.strokeStyle = '#9fe07a'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y + 9, wide ? 14 : 9, 4, 0, 0, 7); c.stroke(); }
      if (u.k === 'komutan') { // kahramanın aurası: altın kesikli halka (seçiliyken belirgin)
        c.strokeStyle = sel ? 'rgba(232,196,90,.75)' : 'rgba(232,196,90,.3)'; c.lineWidth = 1.5; c.setLineDash([6, 6]);
        c.beginPath(); c.ellipse(x, y + 9, CFG.HERO.aura, CFG.HERO.aura * .5, 0, 0, 7); c.stroke(); c.setLineDash([]);
      }
      if ((u.ins && u.ins > st.t) || (u.guard && u.guard > st.t)) { c.fillStyle = u.ins && u.ins > st.t ? 'rgba(220,60,40,.35)' : 'rgba(90,150,230,.35)'; c.beginPath(); c.ellipse(x, y + 9, 10, 4.5, 0, 0, 7); c.fill(); } // emir altında
      this.skin.draw(c, x === u.x && y === u.y ? u : { ...u, x, y }, a);
      const D = unitDef(u.k); if (u.hp < D.hp || sel) hpBar(c, x, y - (u.k === 'sipahi' ? 28 : 21), 18, u.hp / D.hp);
      if (u.k === 'komutan') { c.fillStyle = '#e8c45a'; const hy = y - 28; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.2 : 5, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(x + Math.cos(a) * r, hy + Math.sin(a) * r); } c.fill(); } // yıldız
      if (foe) { const hy = y - (u.k === 'sipahi' ? 34 : 27); c.fillStyle = '#c81e2d'; c.beginPath(); c.moveTo(x - 3, hy - 4); c.lineTo(x + 3, hy - 4); c.lineTo(x, hy + 1); c.closePath(); c.fill(); }
    }
    if (!this.iconMode) {
      this.birds(st, now);
      this.night(st, now, alpha);
      this.rain(st, now, alpha);
      if (this.fog.enabled) { c.imageSmoothingEnabled = true; c.drawImage(this.fog.canvas, 0, 0, st.map.w * TS, st.map.h * TS); }
    }
    for (const l of st.lagim) { // düşman lağımı: kazı işareti ve geri sayım
      if (!vis(l.x, l.y)) continue;
      const left = Math.max(0, Math.ceil((l.at - st.t) / CFG.DAY)), pulse = .55 + .35 * Math.sin(now / 160);
      c.strokeStyle = `rgba(230,150,30,${pulse})`; c.lineWidth = 2.5; c.setLineDash([6, 4]); c.beginPath(); c.arc(l.x, l.y, CFG.LAGIM_R, 0, 7); c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(90,60,30,.55)'; c.beginPath(); c.ellipse(l.x, l.y + 4, 12, 5, 0, 0, 7); c.fill();
      c.font = '600 12px "Source Sans 3", sans-serif'; c.textAlign = 'center'; const lbl = tr('map.lagim', { n: left }), tw = c.measureText(lbl).width + 12;
      c.fillStyle = '#a0600f'; c.fillRect(l.x - tw / 2, l.y - CFG.LAGIM_R - 20, tw, 17); c.fillStyle = '#fff'; c.fillText(lbl, l.x, l.y - CFG.LAGIM_R - 7);
      if (l.prog) hpBar(c, l.x, l.y + 14, 30, l.prog / CFG.LAGIM_WORK);
    }
    if (st.bomb) {
      const b = st.bomb; c.strokeStyle = `rgba(200,16,46,${.55 + .35 * Math.sin(now / 180)})`; c.lineWidth = 3; c.setLineDash([10, 7]);
      c.beginPath(); c.arc(b.x, b.y, 105, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(200,16,46,.12)'; c.fill();
      c.font = '600 14px "Source Sans 3", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#c8102e'; c.fillRect(b.x - 78, b.y - 122, 156, 20); c.fillStyle = '#fff'; c.fillText(tr('map.bombard'), b.x, b.y - 107);
    }
    for (const p of st.planes ?? []) { // gözcü uçağı: sisin üstünde, her zaman görünür (sesi de duyulur); gölgesi yerde
      planeShadow(c, p.x + 14, p.y + 8, PLANE_S);
      drawPlane(c, p.x, p.y - 60 + Math.sin(now / 400 + p.id) * 3, PLANE_S, false, 0, Math.sin(now / 900 + p.id) * .3);
      hpBar(c, p.x, p.y - 60 - 30 * PLANE_S, 30, p.hp / CFG.PLANE.hp);
    }
    for (const s of st.sorties ?? []) { // bizim keşif tayyaremiz: gittiği yöne döner
      const alt = s.alt ?? 1, gx = s.back ? s.hx : s.tx, gy = s.back ? s.hy : s.ty;
      const a = s.ph === 'air' ? Math.atan2(gy - s.y, gx - s.x) : 0, sc = PARK_S + (PLANE_S - PARK_S) * alt; // yükseldikçe kameraya yaklaşır
      planeShadow(c, s.x + 14 * alt, s.y + 3 + 5 * alt, PARK_S + .3 * alt, a);
      drawPlane(c, s.x, s.y - 60 * alt, sc, true, a, s.ph === 'air' ? 0 : -.2);
    }
    if (cs.recon && this.hover) { c.strokeStyle = 'rgba(232,196,90,.85)'; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(this.hover.x, this.hover.y, CFG.RECON.sight * TS, 0, 7); c.stroke(); c.setLineDash([]); } // hedef önizlemesi
    this.particles(now);
    this.marks = this.marks.filter(m => now - m.t < 650);
    // sağ tık işareti: genişleyen halka ve hedefe kapanan dört ok (renk emri gösterir)
    for (const m of this.marks) {
      const k = (now - m.t) / 650, a = 1 - k, e = 1 - (1 - Math.min(1, k * 1.6)) ** 3;
      c.save(); c.globalAlpha = a; c.strokeStyle = m.c; c.fillStyle = m.c; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(m.x, m.y, 6 + 20 * e, (6 + 20 * e) * .5, 0, 0, 7); c.stroke();
      c.lineWidth = 1.5; c.beginPath(); c.ellipse(m.x, m.y, 4 + 9 * e, (4 + 9 * e) * .5, 0, 0, 7); c.stroke();
      const d = 30 - 20 * e;
      for (let q = 0; q < 4; q++) {
        const an = q * Math.PI / 2 + Math.PI / 4, ox = m.x + Math.cos(an) * d, oy = m.y + Math.sin(an) * d * .5;
        c.save(); c.translate(ox, oy); c.rotate(Math.atan2(-Math.sin(an) * .5, -Math.cos(an)));
        c.beginPath(); c.moveTo(6, 0); c.lineTo(-4, -5); c.lineTo(-1, 0); c.lineTo(-4, 5); c.closePath();
        c.lineWidth = 3; c.strokeStyle = 'rgba(20,15,5,.6)'; c.stroke(); c.fill(); c.restore();
      }
      c.restore();
    }
    if (cs.placing && this.hover) {
      const D = CFG.B[cs.placing], tx = Math.round(this.hover.x / TS - D.w / 2), ty = Math.round(this.hover.y / TS - D.h / 2), ok = canPlace(st, cs.placing, tx, ty) && canPay(st, D.cost, actor(st, cs.me));
      c.fillStyle = ok ? 'rgba(120,220,100,.35)' : 'rgba(220,40,50,.35)'; c.fillRect(tx * TS, ty * TS, D.w * TS, D.h * TS);
      c.strokeStyle = ok ? '#9fe07a' : '#e04050'; c.lineWidth = 2; c.strokeRect(tx * TS, ty * TS, D.w * TS, D.h * TS);
      if (D.range) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.setLineDash([6, 6]); c.beginPath(); c.arc((tx + D.w / 2) * TS, (ty + D.h / 2) * TS, D.range, 0, 7); c.stroke(); c.setLineDash([]); }
    }
    if (this.debug && !this.iconMode) drawDebug(c, st, cam.z, u => this.anim(u, now, st, alpha), vis);
    c.restore();
    if (this.box) {
      const { x0, y0, x1, y1 } = this.box; c.strokeStyle = '#9fe07a'; c.lineWidth = 1.5; c.fillStyle = 'rgba(159,224,122,.12)';
      c.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); c.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    }
    if (this.minimapOn) this.minimap();
    if (cs.paused && st.status === 'play' && !st.pending) {
      c.fillStyle = 'rgba(20,20,12,.4)'; c.fillRect(0, 0, view.w, view.h);
      c.font = '700 38px Oswald, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#efe2c0'; c.fillText(tr('map.paused'), view.w / 2, view.h / 2);
    }
  }
  /** Sisteki geminin son görüldüğü yer: soluk, gri gölge ve gittiği yönü gösteren ok. */
  private ghostShip(g: { x: number; y: number; back: boolean; k: Ship['k']; id: number }) {
    const c = this.c, z = g.k === 'zirhli', len = z ? 120 : 72, east = !g.back, dir = east ? 1 : -1;
    c.save(); c.globalAlpha = .35; c.filter = 'grayscale(1)';
    if (!sprites.draw(c, z ? (g.id % 2 ? 'gemi2' : 'gemi4') : 'gemi3', g.x, g.y + len * .2, len, east)) topShip(c, g.x, g.y, len * .7, east ? 0 : Math.PI, g.k, 0, g.id, false);
    c.restore();
    const ax = g.x + dir * len * .62, ay = g.y; // gidiş yönü oku
    c.strokeStyle = 'rgba(235,235,240,.6)'; c.fillStyle = 'rgba(235,235,240,.6)'; c.lineWidth = 2; c.setLineDash([5, 4]);
    c.beginPath(); c.moveTo(g.x + dir * len * .4, ay); c.lineTo(ax, ay); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(ax + dir * 9, ay); c.lineTo(ax, ay - 6); c.lineTo(ax, ay + 6); c.closePath(); c.fill();
  }
  /** Düşman gemisi: zırhlı büyük, tarak küçük; can çubuğu ve adı. */
  private warship(s: Ship, now: number) {
    // Boğaz yatay akar: gemi yandan görünür (atlas görseli, giriş ekranındaki gibi), ilerlerken doğuya, dönerken batıya bakar.
    const c = this.c, z = s.k === 'zirhli', len = z ? 120 : 72, east = !s.back, bob = Math.sin(now / 900 + s.id) * 1.2;
    const moving = !(z && !s.back && isNight(this.cs.st)), back = east ? -1 : 1;
    if (moving) { c.fillStyle = 'rgba(255,255,255,.24)'; c.beginPath(); c.ellipse(s.x + back * len * .42, s.y + len * .1, len * .5, len * .045, 0, 0, 7); c.fill(); } // dümen suyu
    c.fillStyle = 'rgba(0,25,40,.25)'; c.beginPath(); c.ellipse(s.x + 3, s.y + len * .12, len * .48, len * .07, 0, 0, 7); c.fill();
    if (!sprites.draw(c, z ? (s.id % 2 ? 'gemi2' : 'gemi4') : 'gemi3', s.x, s.y + len * .2 + bob, len, east)) topShip(c, s.x, s.y, len * .7, east ? 0 : Math.PI, s.k, now, s.id, moving);
    hpBar(c, s.x, s.y - len * .36, z ? 40 : 22, s.hp / CFG.SHIP[s.k].hp);
    if (z && this.cs.cam.z >= .8) { c.font = 'italic 600 11px "Source Sans 3", sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(240,240,250,.85)'; c.fillText(sx(s.name), s.x, s.y + len * .26); }
    if (s.back && Math.sin(now / 200) > 0) { c.fillStyle = 'rgba(120,120,120,.4)'; c.beginPath(); c.arc(s.x - back * len * .1, s.y - len * .3, 6, 0, 7); c.fill(); }
  }
  /** Yağmur: gri örtü, rüzgârla eğik düşen damlalar (ekrandaki görünür alana), denizde halkalar. */
  private rain(st: GameState, now: number, alpha: number) {
    const lv = rainAt(st, st.t + alpha); if (lv <= .02) return;
    const c = this.c, { cam, view } = this.cs, z = cam.z, x0 = cam.x, y0 = cam.y, vw = view.w / z, vh = view.h / z, W = st.map.w * TS, H = st.map.h * TS;
    c.fillStyle = `rgba(70,80,92,${.22 * lv})`; c.fillRect(-200, -200, W + 400, H + 400);
    const n = Math.round(90 + 360 * lv), t = now / 1000, fall = 900, wind = .28, len = (16 + 10 * lv) / Math.max(.6, z);
    c.strokeStyle = `rgba(200,214,228,${.28 + .25 * lv})`; c.lineWidth = 1.1 / Math.max(.6, z); c.beginPath();
    for (let i = 0; i < n; i++) {
      const r1 = ((i * 7919) % 1000) / 1000, r2 = ((i * 104729) % 1000) / 1000, sp = .8 + .4 * r2;
      const y = y0 + ((r1 * vh + t * fall * sp) % vh), x = x0 + ((r2 * vw + t * fall * sp * wind + (y - y0) * wind) % vw);
      c.moveTo(x, y); c.lineTo(x - len * wind, y - len);
    }
    c.stroke();
    // denize ve zemine düşen damlaların halkaları
    c.strokeStyle = `rgba(210,225,235,${.35 * lv})`; c.lineWidth = .8 / Math.max(.6, z);
    for (let i = 0; i < Math.round(30 * lv); i++) {
      const p = ((t * 2.3 + i * .37) % 1), seed = Math.floor(t * 2.3 + i * .37) * 31 + i;
      const x = x0 + (((seed * 7919) % 1000) / 1000) * vw, y = y0 + (((seed * 104729) % 1000) / 1000) * vh;
      c.globalAlpha = 1 - p; c.beginPath(); c.ellipse(x, y, 2 + p * 6, 1 + p * 2.4, 0, 0, 7); c.stroke();
    }
    c.globalAlpha = 1;
  }
  /** Gece: koyu mavi örtü, düşman gemilerinin taradığı ışıldaklar, karargâh ve kulede fener ışığı. */
  private night(st: GameState, now: number, alpha: number) {
    const lv = nightLevel(st.t + alpha); if (lv <= .01) return;
    const c = this.c, W = st.map.w * TS, H = st.map.h * TS, F = FRONTS[st.front];
    c.fillStyle = `rgba(10,18,48,${.5 * lv})`; c.fillRect(-200, -200, W + 400, H + 400);
    c.save(); c.globalCompositeOperation = 'lighter';
    // ışıldaklar: her koyun açığındaki muhribin köprüsünden karaya doğru süpürür
    for (const P of this.patrols(st)) {
      const B = F.beaches[P.i], i = P.i, o = { x: P.x + Math.sin(now / 9000 + i) * 10, y: P.y - 14 + Math.sin(now / 1100 + i * 1.7) * 1.2 };
      const a = Math.atan2(-B.dir[1], -B.dir[0]) + Math.sin(now / 2300 + i * 2.1) * .75, L = 520, sp = .09;
      const g = c.createLinearGradient(o.x, o.y, o.x + Math.cos(a) * L, o.y + Math.sin(a) * L);
      g.addColorStop(0, `rgba(255,250,215,${.32 * lv})`); g.addColorStop(1, 'rgba(255,250,215,0)'); c.fillStyle = g;
      c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + Math.cos(a - sp) * L, o.y + Math.sin(a - sp) * L); c.lineTo(o.x + Math.cos(a + sp) * L, o.y + Math.sin(a + sp) * L); c.closePath(); c.fill();
      c.fillStyle = `rgba(255,250,220,${.8 * lv})`; c.beginPath(); c.arc(o.x, o.y, 3, 0, 7); c.fill();
    }
    // 18 Mart: demirli zırhlıların ışıldakları kıyıyı tarar; bizim ışıldaklar en yakın gemiye döner
    const beam = (x: number, y: number, a: number, L: number, sp: number, col: string) => {
      const g = c.createLinearGradient(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L); g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,250,215,0)'); c.fillStyle = g;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a - sp) * L, y + Math.sin(a - sp) * L); c.lineTo(x + Math.cos(a + sp) * L, y + Math.sin(a + sp) * L); c.closePath(); c.fill();
    };
    for (const s of st.ships) if (s.k === 'zirhli') beam(s.x, s.y - 10, (s.id % 2 ? -Math.PI / 2 : Math.PI / 2) + Math.sin(now / 2600 + s.id) * .8, 380, .07, `rgba(255,250,215,${.25 * lv})`);
    for (const b of st.blds) {
      const R = CFG.B[b.k].beam; if (!R || !b.done) continue;
      const x = (b.tx + .5) * TS, y = (b.ty + .5) * TS; let a = Math.sin(now / 1800 + b.id) * .8 + (x < W / 2 ? 0 : Math.PI), best = R;
      for (const s of st.ships) { const d = Math.hypot(s.x - x, s.y - y); if (d < best) { best = d; a = Math.atan2(s.y - y, s.x - x); } }
      beam(x, y, a, R, .09, `rgba(255,252,225,${.5 * lv})`);
    }
    // bizim fenerler
    for (const b of st.blds) {
      if (!b.done || !this.bVis(b) || !(b.k === 'karargah' || b.k === 'kule' || b.k === 'sihhiye' || b.k === 'kisla')) continue;
      const D = CFG.B[b.k], x = (b.tx + D.w / 2) * TS, y = (b.ty + D.h / 2) * TS, r = b.k === 'kule' ? 90 : 60, fl = 1 + Math.sin(now / 120 + b.id) * .04;
      const g = c.createRadialGradient(x, y, 2, x, y, r * fl); g.addColorStop(0, `rgba(255,190,90,${.28 * lv})`); g.addColorStop(1, 'rgba(255,190,90,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r * fl, 0, 7); c.fill();
    }
    // işçilerin idare lambası: elinde küçük alev, önünde yerde küçük sarı ışık havuzu (karanlıkla yanar, şafakta söner)
    const { cam, view } = this.cs, vx0 = cam.x - 40, vy0 = cam.y - 40, vx1 = cam.x + view.w / cam.z + 40, vy1 = cam.y + view.h / cam.z + 40;
    for (const u of st.units) {
      if (u.side !== this.cs.team || u.k !== 'isci' || u.hp <= 0) continue;
      const { x, y } = this.anim(u, now, st, alpha); if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
      const f = u.face, fl = 1 + Math.sin(now / 90 + u.id * 1.7) * .06 + Math.sin(now / 37 + u.id) * .03; // alev titremesi
      const px = x + f * 13, py = y + 8, r = 17 * fl; // ışık havuzu: önünde, ayak hizasında, basık
      c.save(); c.translate(px, py); c.scale(1, .5);
      const g = c.createRadialGradient(0, 0, 1, 0, 0, r); g.addColorStop(0, `rgba(255,205,95,${.34 * lv})`); g.addColorStop(.6, `rgba(255,180,70,${.12 * lv})`); g.addColorStop(1, 'rgba(255,170,60,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.restore();
      const lx = x + f * 6, ly = y - 2, h = c.createRadialGradient(lx, ly, 0, lx, ly, 5 * fl); // alev: elinde, bel hizasında
      h.addColorStop(0, `rgba(255,240,170,${.95 * lv})`); h.addColorStop(.4, `rgba(255,200,90,${.55 * lv})`); h.addColorStop(1, 'rgba(255,180,60,0)');
      c.fillStyle = h; c.beginPath(); c.arc(lx, ly, 5 * fl, 0, 7); c.fill();
    }
    c.restore();
  }
  mmRect() { const { view } = this.cs, st = this.cs.st, s = view.w < 600 ? 2 : 3; return { x: view.w - st.map.w * s - 10, y: view.h - st.map.h * s - 10, w: st.map.w * s, h: st.map.h * s, s }; }
  private minimap() {
    const { c } = this, cs = this.cs, st = cs.st, m = this.mmRect();
    c.fillStyle = 'rgba(20,20,12,.7)'; c.fillRect(m.x - 3, m.y - 3, m.w + 6, m.h + 6); c.drawImage(this.terrain.mini, m.x, m.y, m.w, m.h);
    for (const b of st.blds) { if (!this.bVis(b)) continue; c.fillStyle = mineB(st, cs.me, b) ? '#efe2c0' : bSide(b) === cs.team ? '#8fb6ee' : '#e06070'; c.fillRect(m.x + b.tx * m.s, m.y + b.ty * m.s, CFG.B[b.k].w * m.s, CFG.B[b.k].h * m.s); }
    if (this.fog.enabled) c.drawImage(this.fog.canvas, m.x, m.y, m.w, m.h);
    for (const u of st.units) { if (u.side !== cs.team && !this.fog.seen(u.x, u.y)) continue; c.fillStyle = u.side !== cs.team ? '#e03040' : !mineU(st, cs.me, u) ? '#7fb0f0' : (cs.sel.has(u.id) ? '#c8ffb0' : '#f0d060'); c.fillRect(m.x + u.x / TS * m.s - 1, m.y + u.y / TS * m.s - 1, 2.5, 2.5); }
    c.strokeStyle = 'rgba(224,48,64,.8)'; c.lineWidth = 1; // son görülen yerdeki gemiler: içi boş kare
    for (const [id, g] of this.ghosts) if (!this.seenShips.has(id)) c.strokeRect(m.x + g.x / TS * m.s - 2, m.y + g.y / TS * m.s - 2, 4, 4);
    for (const s of st.ships) { if (!this.seenShips.has(s.id)) continue; c.fillStyle = s.k === 'tarak' ? '#ff9080' : '#e03040'; c.fillRect(m.x + s.x / TS * m.s - 2, m.y + s.y / TS * m.s - 2, 4, 4); }
    for (const k of st.mines) { c.fillStyle = '#20252c'; c.fillRect(m.x + k.x / TS * m.s - 1, m.y + k.y / TS * m.s - 1, 2, 2); }
    if (st.bomb) { c.strokeStyle = '#ff4050'; c.lineWidth = 1.5; c.beginPath(); c.arc(m.x + st.bomb.x / TS * m.s, m.y + st.bomb.y / TS * m.s, 105 / TS * m.s, 0, 7); c.stroke(); }
    const { cam, view } = cs; c.strokeStyle = '#fff'; c.lineWidth = 1;
    c.strokeRect(m.x + cam.x / TS * m.s, m.y + cam.y / TS * m.s, view.w / cam.z / TS * m.s, view.h / cam.z / TS * m.s);
  }
  /** Kıyı açığında demirli gemi (çıkarma, bombardıman, tahliye): koyların açığındaki muhriplerle aynı zırhlı görseli. */
  private ship(x: number, y: number, sc: number, _kind: SpriteName = 'gemi2') {
    const c = this.c, now = performance.now(), len = 77 * sc, bob = Math.sin(now / 1100 + x * .01) * 1.2;
    c.fillStyle = 'rgba(0,25,40,.25)'; c.beginPath(); c.ellipse(x + 3, y + len * .12, len * .48, len * .07, 0, 0, 7); c.fill();
    if (!sprites.draw(c, 'gemi4', x, y + len * .2 + bob, len, (x | 0) % 2 === 0)) topShip(c, x, y, len * .7, 0, 'zirhli', now, x * .01, false);
  }
  /** Böğürtlen taneleri: kalan miktarla azalır; çoğu olgun (siyah-mor), bazıları ham (kırmızı). */
  private berries(x: number, y: number, f: number) {
    const c = this.c, k = Math.ceil(Math.max(0, f) * 14);
    for (let i = 0; i < k; i++) {
      const bx = x + 5 + (i * 7) % 22, by = y + 8 + ((i * 11) % 17);
      c.fillStyle = i % 4 === 3 ? '#b3263a' : '#2a1430'; c.beginPath(); c.arc(bx, by, 1.8, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(bx - .9, by - .9, .8, .8);
    }
  }

  private node(n: ResNode) {
    const c = this.c, x = n.tx * TS, y = n.ty * TS, sel = this.cs.selN === n.id;
    if (this.nodeSprite(n)) { /* atlas */ } else if (n.kind === 'tree') {
      const s = .55 + .45 * Math.min(1, n.amt / n.max), cx = x + 16, cy = y + 18;
      c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(cx + 3, cy + 8, 13 * s, 5 * s, 0, 0, 7); c.fill();
      c.fillStyle = '#5a3d22'; c.fillRect(cx - 2, cy, 4, 9);
      c.fillStyle = '#34502a'; c.beginPath(); c.arc(cx, cy - 3, 13 * s, 0, 7); c.fill();
      c.fillStyle = '#4a6b33'; c.beginPath(); c.arc(cx - 4 * s, cy - 7 * s, 7 * s, 0, 7); c.fill();
      c.fillStyle = '#62843e'; c.beginPath(); c.arc(cx - 5 * s, cy - 9 * s, 3 * s, 0, 7); c.fill();
    } else if (n.kind === 'zeytin') {
      // zeytin ağacı: boğumlu gövde, gümüşi yeşil yaprak, siyah zeytinler
      const s = .6 + .4 * Math.min(1, n.amt / n.max), cx = x + 16, cy = y + 18;
      c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(cx + 3, cy + 8, 12 * s, 4.5 * s, 0, 0, 7); c.fill();
      c.strokeStyle = '#5b4a33'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx - 1, cy + 8); c.quadraticCurveTo(cx - 4, cy + 2, cx, cy - 2); c.moveTo(cx + 1, cy + 8); c.quadraticCurveTo(cx + 5, cy + 3, cx + 3, cy - 1); c.stroke();
      for (const [dx, dy, r] of [[-6, -6, 7], [5, -7, 7], [0, -11, 6], [-1, -3, 6]]) { c.fillStyle = '#76895a'; c.beginPath(); c.arc(cx + dx * s, cy + dy * s, r * s, 0, 7); c.fill(); }
      c.fillStyle = '#a7b58a'; c.beginPath(); c.arc(cx - 3 * s, cy - 10 * s, 3.5 * s, 0, 7); c.fill(); c.beginPath(); c.arc(cx + 6 * s, cy - 9 * s, 2.5 * s, 0, 7); c.fill();
      c.fillStyle = '#2b2a22'; const k = Math.ceil(n.amt / n.max * 6); for (let i = 0; i < k; i++) { c.beginPath(); c.arc(cx - 7 + (i * 5) % 14, cy - 8 + ((i * 7) % 9), 1.3, 0, 7); c.fill(); }
    } else if (n.kind === 'bogurtlen') {
      // böğürtlen çalısı: koyu yeşil, dikenli yumrular; olgun (siyah-mor) ve ham (kırmızı) taneler
      for (const [dx, dy, rr] of [[9, 20, 8], [22, 21, 8], [15, 12, 9]]) {
        c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x + dx + 2, y + dy + 6, rr, 3, 0, 0, 7); c.fill();
        c.fillStyle = '#3f5a2a'; c.beginPath(); c.arc(x + dx, y + dy, rr, 0, 7); c.fill();
        c.fillStyle = '#56763a'; c.beginPath(); c.arc(x + dx - 2, y + dy - 3, rr * .55, 0, 7); c.fill();
      }
      this.berries(x, y, n.amt / n.max);
    } else if (n.kind === 'koyun') {
      // koyun sürüsü: kalan miktara göre koyun sayısı, hafifçe otlayarak kıpırdar
      const k = Math.max(1, Math.ceil(n.amt / n.max * 5)), t = performance.now() / 1000;
      for (let i = 0; i < k; i++) {
        const ox = x + 6 + (i * 11) % 22 + Math.sin(t * .7 + i * 2) * 1.5, oy = y + 8 + ((i * 7) % 16) + Math.cos(t * .5 + i) * 1, f = (i % 2) ? 1 : -1;
        c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(ox, oy + 5, 6, 2, 0, 0, 7); c.fill();
        c.fillStyle = '#3a342c'; c.fillRect(ox - 3, oy + 1, 1.2, 4); c.fillRect(ox + 2, oy + 1, 1.2, 4);
        c.fillStyle = '#ecdfbf'; c.beginPath(); c.ellipse(ox, oy, 5.5, 3.8, 0, 0, 7); c.fill();
        c.fillStyle = '#d9d2bd'; c.beginPath(); c.arc(ox - 2, oy - 1.5, 2, 0, 7); c.fill();
        const graze = Math.sin(t * 1.3 + i * 1.7) > .3 ? 2 : 0;
        c.fillStyle = '#3a342c'; c.beginPath(); c.ellipse(ox + 5.5 * f, oy - 1 + graze, 2, 1.6, 0, 0, 7); c.fill();
      }
    } else if (n.kind === 'ganimet') {
      // düşmanın kıyıda bıraktığı ikmal: sandıklar ve branda
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + 4, y + 22, 26, 6);
      c.fillStyle = '#8b7350'; c.fillRect(x + 3, y + 10, 12, 11); c.fillRect(x + 16, y + 13, 12, 9); c.fillStyle = '#a08660'; c.fillRect(x + 8, y + 3, 11, 9);
      c.strokeStyle = '#4e3b22'; c.lineWidth = 1; c.strokeRect(x + 3.5, y + 10.5, 11, 10); c.strokeRect(x + 16.5, y + 13.5, 11, 8);
      c.fillStyle = '#6f7a5a'; c.beginPath(); c.moveTo(x + 15, y + 12); c.lineTo(x + 29, y + 10); c.lineTo(x + 30, y + 15); c.lineTo(x + 16, y + 16); c.fill();
      c.fillStyle = '#c8102e'; c.globalAlpha = .5 + .5 * Math.sin(performance.now() / 300); c.beginPath(); c.arc(x + 16, y - 2, 3, 0, 7); c.fill(); c.globalAlpha = 1;
    } else if (n.kind === 'ikmal') {
      c.fillStyle = '#6b4a2a'; c.fillRect(x + 4, y + 6, 56, 50); c.strokeStyle = '#4a3018'; c.lineWidth = 1;
      for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(x + 4, y + 10 + i * 7); c.lineTo(x + 60, y + 10 + i * 7); c.stroke(); }
      for (const [dx, dy] of [[10, 12], [24, 12], [10, 26], [38, 30]]) { c.fillStyle = '#a8875a'; c.fillRect(x + dx, y + dy, 12, 11); c.strokeStyle = '#5a3d22'; c.strokeRect(x + dx + .5, y + dy + .5, 11, 10); }
      c.fillStyle = '#8a7b60'; c.beginPath(); c.ellipse(x + 46, y + 16, 7, 5, 0, 0, 7); c.fill();
      c.fillStyle = '#2a1d10'; c.beginPath(); c.arc(x + 30, y + 48, 4, 0, 7); c.arc(x + 44, y + 48, 4, 0, 7); c.fill(); c.fillStyle = '#6b4a2a'; c.fillRect(x + 26, y + 40, 22, 7);
      if (!this.iconMode) { c.font = '600 12px "Source Sans 3", sans-serif'; c.textAlign = 'center'; const lw = c.measureText(tr('map.ikmal')).width + 10; c.fillStyle = 'rgba(25,24,15,.8)'; c.fillRect(x + 32 - lw / 2, y + 62, lw, 16); c.fillStyle = '#efe2c0'; c.fillText(tr('map.ikmal'), x + 32, y + 74); }
    }
    if (sel) { const R = { x0: x, y0: y, x1: x + n.w * TS, y1: y + n.h * TS }; c.strokeStyle = '#f0d060'; c.lineWidth = 2; c.setLineDash([5, 4]); c.strokeRect(R.x0 - 2, R.y0 - 2, R.x1 - R.x0 + 4, R.y1 - R.y0 + 4); c.setLineDash([]); if (n.max < 1e8) hpBar(c, (R.x0 + R.x1) / 2, R.y0 - 9, 26, n.amt / n.max); }
  }
  /** Kaynakları atlas sprite’larıyla çizer. Çizemediyse false döner, kodla çizim devreye girer. */
  private nodeSprite(n: ResNode) {
    if (!sprites.ready) return false;
    const c = this.c, x = n.tx * TS, y = n.ty * TS, f = Math.min(1, n.amt / n.max);
    switch (n.kind) {
      case 'tree': {
        // yeni atlas: meşe, servi ve küçük ağaçlar (servi dar ve uzun); kesildikçe küçülür
        const v = (['y_mese', 'y_servi', 'y_mese2', 'y_agac_k', 'y_servi2', 'y_agac_k2', 'y_agac_k3', 'cam1'] as const)[n.id % 8], s = .62 + .38 * f;
        const bw = v === 'y_servi' || v === 'y_servi2' ? 20 : v === 'cam1' ? 38 : v.startsWith('y_agac_k') ? 40 : 44;
        return sprites.draw(c, v, x + 16, y + 31, bw * s, n.id % 3 === 0);
      }
      case 'zeytin': {
        // zeytin: gümüşi yeşil yaprak (meşeden ayrılsın), siyah zeytinler ve dibinde hasat sepeti
        c.save(); c.filter = 'saturate(.5) brightness(1.08) hue-rotate(22deg)'; sprites.draw(c, 'agac_sari', x + 16, y + 31, 40 * (.62 + .38 * f), n.id % 2 === 0); c.restore();
        c.fillStyle = '#3a2440'; const k = Math.ceil(f * 9);
        for (let i = 0; i < k; i++) { c.beginPath(); c.ellipse(x + 7 + (i * 5) % 18, y + 4 + ((i * 7) % 13), 1.4, 1.9, .4, 0, 7); c.fill(); }
        if (f > .05) sprites.draw(c, 'y_fici', x + (n.id % 2 ? 27 : 5), y + 33, 11);
        return true;
      }
      case 'bogurtlen': {
        // böğürtlen çalısı: yeni atlasın çalıları, üstünde taneler; az kalınca çalı da küçülür
        const v = (['y_cali', 'y_cali2', 'y_cali3'] as const), sc = .7 + .3 * f, fl = n.id % 2 === 0;
        sprites.draw(c, v[n.id % 3], x + 9, y + 30, 24 * sc, fl); sprites.draw(c, v[(n.id + 1) % 3], x + 23, y + 31, 22 * sc, !fl);
        sprites.draw(c, v[(n.id + 2) % 3], x + 16, y + 22, 26 * sc, fl);
        this.berries(x, y, f);
        return true;
      }
      case 'ganimet': {
        const v = (['mermi_sandik', 'sandik2', 'kucuk_sandik', 'varil'] as const)[n.id % 4];
        sprites.draw(c, v, x + 16, y + 30, v === 'varil' ? 18 : 30);
        c.fillStyle = '#c8102e'; c.globalAlpha = .5 + .5 * Math.sin(performance.now() / 300); c.beginPath(); c.arc(x + 16, y - 4, 3, 0, 7); c.fill(); c.globalAlpha = 1;
        return true;
      }
      case 'ikmal': {
        this.pier(x, y, 2, 2);
        sprites.draw(c, 'askeri_sandik', x + 22, y + 44, 44); sprites.draw(c, 'kagni', x + 44, y + 62, 40); sprites.draw(c, 'sandik_yigin', x + 18, y + 64, 34);
        if (!this.iconMode) { c.font = '600 12px "Source Sans 3", sans-serif'; c.textAlign = 'center'; const lw = c.measureText(tr('map.ikmal')).width + 10; c.fillStyle = 'rgba(25,24,15,.8)'; c.fillRect(x + 32 - lw / 2, y + 66, lw, 16); c.fillStyle = '#efe2c0'; c.fillText(tr('map.ikmal'), x + 32, y + 78); }
        return true;
      }
      default: return false;
    }
  }
  /** Bir noktadan verilen yönde ilk açık denize kadar ilerleyip gemi için konum verir. */
  /** Tepe bayrakları: tutan tarafın bayrağı zirvede dalgalanır; ele geçirilirken zirvede ilerleme halkası. */
  private hillFlags(st: GameState, now: number, vis: (x: number, y: number) => boolean) {
    if (!st.hills) return;
    const c = this.c, F = FRONTS[st.front];
    const natFor = (side: number): Nation => {
      if (st.mode) { const p = (st.pl ?? []).findIndex(q => q.team === side); return natOf(st, Math.max(0, p)); }
      return side === 0 ? 'tr' : st.front === 'ariburnu' ? 'au' : 'gb'; // hikâye: Arıburnu'nda Anzaklar, öbürlerinde İngilizler
    };
    st.hills.forEach((H, i) => {
      const [cx, cy, , ry] = F.hills[i], x = cx * TS, y = (cy - ry * .15) * TS; if (!vis(x, y)) return;
      if (H.by >= 0 && H.prog > 0) { // ele geçirme halkası
        c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y - 18, 14, 0, 7); c.stroke();
        c.strokeStyle = H.by === this.cs.team ? '#e8c45a' : '#d23a3a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 18, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * H.prog / CFG.HILL_CAP); c.stroke();
      }
      if (H.own < 0) return;
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x + 3, y + 1, 7, 2.5, 0, 0, 7); c.fill();
      c.fillStyle = '#8a8270'; for (const [dx, dy] of [[-4, 0], [3, -1], [0, 1.5], [-1, -2.5], [4, 1.5]]) { c.beginPath(); c.arc(x + dx, y + dy, 2.4, 0, 7); c.fill(); } // taş yığını
      c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 34); c.stroke();
      c.save(); c.translate(x + 1, y - 34); c.transform(1, Math.sin(now / 280 + i) * .08, 0, 1, 0, 0); natFlag(c, natFor(H.own), 0, 0, 1.05); c.restore();
    });
  }
  /** Canlılık: koyların açığında daire çizen martılar, ara sıra haritayı boydan boya geçen kuş sürüsü. Gece ve yağmurda yok. */
  private birds(st: GameState, now: number) {
    const F = FRONTS[st.front]; if (F.pvp || isNight(st) || rainAt(st, st.t) > .2) return;
    const c = this.c, W = st.map.w * TS, H = st.map.h * TS;
    const bird = (x: number, y: number, s: number, flap: number, col: string) => {
      const wy = Math.sin(flap) * s * .45; c.strokeStyle = col; c.lineWidth = Math.max(1, s * .22); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - s, y - wy); c.quadraticCurveTo(x - s * .45, y - s * .5 - wy * .3, x, y); c.quadraticCurveTo(x + s * .45, y - s * .5 - wy * .3, x + s, y - wy); c.stroke();
    };
    // martılar: her koyun açığında 3 tane
    F.beaches.forEach((B, i) => {
      const o = this.offshore((B.x0 + B.x1 + 1) / 2 * TS, (B.y0 + B.y1 + 1) / 2 * TS, B.dir[0], B.dir[1], 2);
      for (let k = 0; k < 3; k++) {
        const a = now / (5200 + k * 900) * (k % 2 ? -1 : 1) + k * 2.1 + i, R = 60 + k * 26;
        const x = o.x + Math.cos(a) * R, y = o.y + Math.sin(a) * R * .55 - 40;
        c.fillStyle = 'rgba(0,30,45,.12)'; c.beginPath(); c.ellipse(x + 30, y + 70, 4, 1.6, 0, 0, 7); c.fill(); // gölge
        bird(x, y, 5.5, now / 140 + k * 1.7, 'rgba(250,250,245,.95)');
      }
    });
    // kuş sürüsü: 70 sn'de bir haritayı çaprazlama geçer (V düzeni)
    const per = 70000, ph = (now % per) / per, n = Math.floor(now / per); if (ph > .45) return;
    const p = ph / .45, x0 = (n % 2 ? W + 80 : -80), x1 = (n % 2 ? -80 : W + 80), y0 = H * (.2 + (n * .37 % 1) * .5), y1 = y0 + H * .15 * (n % 3 - 1);
    const fx = x0 + (x1 - x0) * p, fy = y0 + (y1 - y0) * p, dir = x1 > x0 ? -1 : 1;
    for (let k = 0; k < 9; k++) { const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1; bird(fx + dir * row * 14, fy + side * row * 9, 4, now / 120 + k, 'rgba(40,38,32,.75)'); }
  }
  /** Kara cephelerinde her koyun açığında bekleyen İtilaf muhribi: çıkarmadan tahliyeye kadar. Gece ışıldağıyla kıyıyı tarar. */
  private patrols(st: GameState) {
    const F = FRONTS[st.front]; if (F.naval || F.pvp || st.mode || st.day < F.landingDay || st.flags.tahliye) return [];
    return F.beaches.map((B, i) => {
      const o = this.offshore((B.x0 + B.x1 + 1) / 2 * TS, (B.y0 + B.y1 + 1) / 2 * TS, B.dir[0], B.dir[1], 5);
      return { ...o, i, east: B.dir[1] !== 0 ? i % 2 === 0 : B.dir[0] < 0 }; // kıyıya paralel durur
    });
  }
  private patrolShip(p: { x: number; y: number; i: number; east: boolean }, now: number) {
    const c = this.c, len = 92, bob = Math.sin(now / 1100 + p.i * 1.7) * 1.2, drift = Math.sin(now / 9000 + p.i) * 10;
    c.fillStyle = 'rgba(0,25,40,.25)'; c.beginPath(); c.ellipse(p.x + drift + 3, p.y + len * .12, len * .48, len * .07, 0, 0, 7); c.fill();
    if (!sprites.draw(c, 'gemi4', p.x + drift, p.y + len * .2 + bob, len, p.east)) topShip(c, p.x + drift, p.y, len * .7, p.east ? 0 : Math.PI, 'zirhli', now, p.i, false);
  }
  private offshore(x: number, y: number, dx: number, dy: number, extra = 3) {
    const st = this.cs.st, l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    for (let i = 0; i < 60; i++) {
      const px = x + dx * i * TS, py = y + dy * i * TS, tx = Math.floor(px / TS), ty = Math.floor(py / TS);
      if (tx < 0 || ty < 0 || tx >= st.map.w || ty >= st.map.h) return { x: px - dx * TS, y: py - dy * TS };
      if (st.map.t[ty * st.map.w + tx] === T_SEA) return { x: px + dx * extra * TS, y: py + dy * extra * TS };
    }
    return { x, y };
  }
  /**
   * Kıyıdaki yapıdan denize uzanan tahta iskele: kazıklar, tahtalar, ucunda bağlı sandal.
   * Yapının hangi kenarı denize bakıyorsa (en çok deniz karesi gören yön) o yöne uzanır.
   */
  private pier(x: number, y: number, w: number, h: number) {
    if (this.iconMode) return; // ikonda harita yok, iskele çizilmez
    const st = this.cs.st, tx = Math.floor(x / TS), ty = Math.floor(y / TS), sea = (a: number, b: number) => a >= 0 && b >= 0 && a < st.map.w && b < st.map.h && st.map.t[b * st.map.w + a] === T_SEA;
    let dir: [number, number] | null = null, most = 0, reach = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      let n = 0, first = 0;
      for (let k = 1; k <= 4; k++) for (let i = 0; i < (dx ? h : w); i++) {
        const ax = dx > 0 ? tx + w - 1 + k : dx < 0 ? tx - k : tx + i, ay = dy > 0 ? ty + h - 1 + k : dy < 0 ? ty - k : ty + i;
        if (sea(ax, ay)) { n++; if (!first) first = k; }
      }
      if (n > most) { most = n; dir = [dx, dy]; reach = first; }
    }
    if (!dir) return;
    const c = this.c, [dx, dy] = dir, W = 9, L = (reach + .5) * TS; // kıyıdan denize yarım kare kadar uzanır
    const sx = x + w * TS / 2 + dx * w * TS / 2, sy = y + h * TS / 2 + dy * h * TS / 2 - (dy ? 0 : 6);
    c.save(); c.translate(sx, sy); c.rotate(Math.atan2(dy, dx));
    c.fillStyle = 'rgba(0,30,50,.28)'; c.fillRect(4, -W / 2 + 4, L, W);                       // sudaki gölge
    c.fillStyle = '#3b2a18'; for (let p = 8; p <= L; p += 16) { c.beginPath(); c.arc(p, -W / 2 - 1, 1.8, 0, 7); c.arc(p, W / 2 + 1, 1.8, 0, 7); c.fill(); } // kazıklar
    c.fillStyle = '#8f6c44'; c.fillRect(0, -W / 2, L, W);                                      // döşeme
    c.strokeStyle = 'rgba(55,35,18,.55)'; c.lineWidth = 1; c.beginPath();
    for (let p = 3; p < L; p += 4) { c.moveTo(p, -W / 2); c.lineTo(p, W / 2); } c.stroke();     // tahta araları
    c.strokeStyle = '#5c4126'; c.lineWidth = 1.5; c.strokeRect(0, -W / 2, L, W);
    c.restore();
    // iskelenin ucuna bağlı sandal (iskeleye paralel, yanında)
    const ex = sx + dx * (L - 10), ey = sy + dy * (L - 10), px = -dy, py = dx;
    sprites.draw(c, 'sandal2', ex + px * 12, ey + py * 12 + 6, 26, dx < 0);
  }
  /** Sıhhiye çadırı: atlastaki beyaz çadır (yoksa kodla), kapıda sedye, direkte Hilal-i Ahmer bayrağı. */
  /** Işıldak: taş kaide üzerinde büyük projektör. */
  private searchlight(x: number, y: number, w: number, h: number, now: number) {
    const c = this.c, cx = x + w / 2, by = y + h;
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(cx, by - 2, 15, 4, 0, 0, 7); c.fill();
    c.fillStyle = '#8d8676'; c.fillRect(cx - 11, by - 12, 22, 10); c.fillStyle = '#6f6a5e'; c.fillRect(cx - 11, by - 12, 22, 2);
    c.strokeStyle = '#2b2b2b'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 6, by - 12); c.lineTo(cx, by - 20); c.lineTo(cx + 6, by - 12); c.stroke();
    c.fillStyle = '#3a3d42'; c.save(); c.translate(cx, by - 23); c.rotate(Math.sin(now / 1800) * .3); c.fillRect(-7, -6, 14, 12); c.fillStyle = '#f5edc8'; c.beginPath(); c.ellipse(7, 0, 2.5, 5.5, 0, 0, 7); c.fill(); c.restore();
  }
  private medTent(x: number, y: number, w: number, h: number, now: number, atlas: boolean, nat: Nation = 'tr') {
    const c = this.c, cx = x + w / 2, by = y + h + 2;
    if (atlas && sprites.draw(c, 'y_sihhiye', cx, by + 6, w * 1.75)) { // yeni atlas: kızıl aylı çadır, masa ve sedye
      if (nat !== 'tr') this.overFlag('y_sihhiye', cx, by + 6, w * 1.75, (k, fw, fh) => { k.fillStyle = '#f2ece0'; k.fillRect(-2, -2, fw + 4, fh + 4); k.fillStyle = '#c8102e'; k.fillRect(fw * .38, fh * .08, fw * .24, fh * .84); k.fillRect(fw * .1, fh * .36, fw * .8, fh * .28); }); // İtilaf: kızıl haç
      return;
    }
    if (!atlas || !sprites.draw(c, 'sihhiye', cx - 2, by, w * .95)) {
      c.fillStyle = '#ecdfc0'; c.beginPath(); c.moveTo(x + 4, y + h - 6); c.lineTo(cx, y + 10); c.lineTo(x + w - 4, y + h - 6); c.fill();
      c.fillStyle = '#d4cbb4'; c.beginPath(); c.moveTo(cx, y + 10); c.lineTo(x + w - 4, y + h - 6); c.lineTo(cx + 4, y + h - 6); c.fill();
      c.fillStyle = '#4a3a28'; c.fillRect(cx - 5, y + h - 20, 10, 14);
    }
    // çadırın önünde sedye
    c.fillStyle = '#6b4a2a'; c.fillRect(x + 6, y + h - 6, 22, 2); c.fillRect(x + 6, y + h - 1, 22, 2);
    c.fillStyle = '#e8e2cf'; c.fillRect(x + 9, y + h - 5, 16, 5);
    // bayrak direği
    const px = x + w - 8, py = y + 8;
    c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py + 18); c.lineTo(px, py - 14); c.stroke();
    c.save(); c.translate(px, py - 14); c.transform(1, Math.sin(now / 300 + px) * .06, 0, 1, 0, 0); medFlag(c, nat, 0, 0, .9); c.restore();
  }
  /**
   * Görselin içine çizilmiş bayrağın (BAKED_FLAG) üstüne çizer. draw: bayrak alanının sol üstünde, alanın w×h boyutunda çizim yapar.
   * (x, y, w): sprites.draw ile aynı (alt orta nokta, hedef genişlik).
   */
  private overFlag(n: SpriteName, x: number, y: number, w: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
    const F = BAKED_FLAG[n], S = sprites.size(n); if (!F || !S.w) return;
    const k = w / S.w, c = this.c;
    c.save(); c.translate(x - w / 2 + F[0] * k, y - S.h * k + F[1] * k); draw(c, F[2] * k, F[3] * k); c.restore();
  }
  /** Binaları atlas sprite’larıyla çizer (3/4 bakış, taban alanının altına hizalı). */
  /** Tayyare meydanı: taş döşeli kısa pist; batı başında kule, pistin başında (uçuşta değilse) bekleyen tayyare. */
  /** Tayyare meydanı (7×3): sıkışmış toprak meydan, üstünde dört sıra taş döşeli pist; batı başında gözcü kulesi ve bez hangar. */
  private airfield(b: Building, x: number, y: number, w: number, h: number, sprite: boolean) {
    const c = this.c, P = runway(b), rx0 = P.x0 - 6, rx1 = x + w - 4, rh = 44, ry0 = P.y - rh / 2;
    // meydan zemini: kenarları yumuşak, otla karışık toprak
    c.fillStyle = 'rgba(120,100,62,.45)'; c.beginPath(); c.roundRect(x + 2, y + 4, w - 4, h - 6, 10); c.fill();
    c.fillStyle = 'rgba(150,128,82,.35)'; c.beginPath(); c.roundRect(x + 8, y + 10, w - 16, h - 18, 8); c.fill();
    c.fillStyle = 'rgba(70,60,40,.35)'; c.beginPath(); c.roundRect(rx0 - 3, ry0 - 3, rx1 - rx0 + 6, rh + 6, 5); c.fill(); // pist kenarı
    c.fillStyle = '#7f7766'; c.fillRect(rx0, ry0, rx1 - rx0, rh); // harç
    const tones = ['#b6ac95', '#aaa189', '#c0b69e', '#a59b82'];
    for (let row = 0; row < 4; row++) { // dört sıra taş, her sıra kaydırılmış
      let sx = rx0 + (row % 2 ? -8 : 0), k = row * 7 + b.id;
      while (sx < rx1) {
        const sw = 15 + ((k * 37) % 10), x0 = Math.max(rx0, sx), x1 = Math.min(rx1, sx + sw);
        if (x1 - x0 > 2) { c.fillStyle = tones[k % 4]; c.beginPath(); c.roundRect(x0 + .7, ry0 + row * 11 + .7, x1 - x0 - 1.4, 9.6, 1.8); c.fill(); }
        sx += sw; k++;
      }
    }
    c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 5; i++) { c.fillRect(rx0 + 4, ry0 + 4 + i * 8, 6, 3.5); c.fillRect(rx1 - 10, ry0 + 4 + i * 8, 6, 3.5); } // pist başı ve sonu: beyaz taşlar
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5; c.setLineDash([9, 7]); c.beginPath(); c.moveTo(rx0 + 16, P.y); c.lineTo(rx1 - 16, P.y); c.stroke(); c.setLineDash([]); // orta çizgi
    // bez hangar (meydanın güneybatısında): kemerli keten çadır, ağzı piste bakar
    const hx = x + 6, hy = y + h - 34, hw = 50, hh = 26;
    c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(hx + hw / 2 + 3, hy + hh, hw * .55, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#cbbd96'; c.beginPath(); c.moveTo(hx, hy + hh); c.lineTo(hx, hy + 10); c.quadraticCurveTo(hx + hw / 2, hy - 8, hx + hw, hy + 10); c.lineTo(hx + hw, hy + hh); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(90,70,40,.55)'; c.lineWidth = 1; for (let i = 1; i < 5; i++) { const lx = hx + i * hw / 5; c.beginPath(); c.moveTo(lx, hy + hh); c.lineTo(lx, hy + 3 + Math.abs(i - 2.5) * 2.4); c.stroke(); }
    c.fillStyle = '#3a3226'; c.beginPath(); c.moveTo(hx + hw - 2, hy + hh); c.lineTo(hx + hw - 2, hy + 12); c.lineTo(hx + hw - 12, hy + 14); c.lineTo(hx + hw - 12, hy + hh); c.fill(); // açık ağız
    // rüzgâr tulumu (pistin doğu ucunda)
    const wx = rx1 - 6, wy = ry0 - 8, sw = Math.sin(performance.now() / 700 + b.id) * 2;
    c.strokeStyle = '#5a4a36'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(wx, wy + 8); c.lineTo(wx, wy - 14); c.stroke();
    c.fillStyle = '#d86a2a'; c.beginPath(); c.moveTo(wx, wy - 14); c.lineTo(wx - 13, wy - 12 + sw); c.lineTo(wx - 13, wy - 9 + sw); c.lineTo(wx, wy - 9); c.fill();
    c.fillStyle = '#f2eee2'; c.fillRect(wx - 9, wy - 13.2 + sw * .6, 3, 4);
    if (!sprite) { // atlas yoksa kodla çizilen kule
      c.strokeStyle = '#5a3d22'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 12, y + 56); c.lineTo(x + 18, y - 10); c.moveTo(x + 40, y + 56); c.lineTo(x + 34, y - 10); c.stroke();
      c.fillStyle = '#7a5530'; c.fillRect(x + 10, y - 18, 32, 10);
    }
    if (!(this.cs.st.sorties ?? []).some(o => o.bid === b.id)) { planeShadow(c, P.x0 + 24, P.y + 3, PARK_S); drawPlane(c, P.x0 + 24, P.y, PARK_S, true, 0); } // pistte bekleyen tayyare
  }
  private bldSprite(b: Building, x: number, y: number, w: number, h: number, now: number) {
    if (!sprites.ready) return false;
    const c = this.c, cx = x + w / 2, by = y + h + 2;
    const nat = natOf(this.cs.st, bOwn(b));
    /** Bayraklı görseli çizer; İtilaf binasında görseldeki Türk bayrağının üstüne tarafın bayrağını çizer. */
    const flagged = (n: SpriteName, x0: number, y0: number, w0: number) => {
      sprites.draw(c, n, x0, y0, w0);
      if (nat !== 'tr') this.overFlag(n, x0, y0, w0, (k, fw, fh) => { k.fillStyle = '#2a2018'; k.fillRect(-1, -1, fw + 2, fh + 2); k.scale(fw / 20, fh / 13); natFlag(k, nat, 0, 0); });
      return true;
    };
    switch (b.k) {
      case 'karargah': return flagged('y_karargah', cx, by + 6, w * 1.5); // bayrak görselde
      case 'cadir': sprites.draw(c, (['y_cadir', 'y_cadir2', 'y_cadir3'] as const)[b.id % 3], cx, by + 2, w * (b.id % 3 === 2 ? .8 : 1.2)); return true;
      case 'kisla': return flagged('y_kisla', cx, by + 6, w * 1.45);
      case 'ahir': sprites.draw(c, 'baraka', x + 24, by - 4, 46); sprites.draw(c, 'y_araba', x + w - 18, by - 8, 34); sprites.draw(c, 'y_at', x + 36, by + 4, 40); sprites.draw(c, 'y_at2', x + w - 34, by + 6, 38, true); return true;
      case 'depo': sprites.draw(c, 'y_kumsandik', cx, by - 2, w * 1.2); sprites.draw(c, 'y_cuval', x + 12, by + 2, 26); sprites.draw(c, 'y_fici', x + w - 8, by + 2, 18); return true;
      case 'topcu': sprites.draw(c, 'y_topcu', cx, by + 6, w * 1.45); return true;
      case 'sihhiye': this.medTent(x, y, w, h, now, true, nat); return true;
      case 'siginak': sprites.draw(c, 'y_siginak', cx, by + 2, w * 1.15); return true;
      case 'kule': return flagged('y_kule', cx, by + 4, 44); // bayrak görselde
      case 'tayyare': this.airfield(b, x, y, w, h, true); flagged('y_kule', x + 26, y + 62, 54); return true; // taş pist, başında gözcü kulesi
      case 'tabya': { const big = (b.lv ?? 1) >= 3; return flagged(big ? 'y_tabya3' : 'y_tabya1', cx, by + 8, w * (big ? 1.85 : 1.7)); } // 3. seviyede dört toplu büyük kale; bayrak görselde
      case 'isildak': this.searchlight(x, y, w, h, now); return true;
      case 'dalyan': this.pier(x, y, 2, 2); sprites.draw(c, 'tas_kulube', cx - 4, by - 4, w * .7); sprites.draw(c, 'y_fici', x + w - 10, by - 2, 14); return true; // balıkçı kulübesi + balık fıçısı (kayık iskelenin ucunda)
      case 'siper': { // kodla çizilen hendek + atlas kum torbaları
        c.strokeStyle = '#4e3a24'; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath();
        for (let i = 0; i <= 6; i++) { const yy = y + 4 + i * (h - 8) / 6; if (i) c.lineTo(x + w / 2 + (i % 2 ? 5 : -5), yy); else c.moveTo(x + w / 2 - 5, yy); }
        c.stroke(); for (let i = 0; i < 3; i++) sprites.draw(c, 'kum_torba', x + w / 2 + 4, y + 26 + i * 32, 26);
        return true;
      }
      default: return false;
    }
  }
  private bld(b: Building, now: number) {
    const c = this.c, cs = this.cs, D = CFG.B[b.k], R = bRect(b), x = R.x0, y = R.y0, w = R.x1 - R.x0, h = R.y1 - R.y0;
    c.save(); if (!b.done) c.globalAlpha = .55;
    if (!D.walk) { // yumuşak kenarlı gölge (köşeli kare yerine)
      const gx = x + w / 2 + 3, gy = y + h * .62, g = c.createRadialGradient(gx, gy, 0, gx, gy, w * .62); g.addColorStop(0, 'rgba(0,0,0,.24)'); g.addColorStop(.7, 'rgba(0,0,0,.14)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(gx, gy, w * .62, h * .5, 0, 0, 7); c.fill();
    }
    // düello: rakibin binası kırmızı kesik çizgiyle çevrilir
    if (cs.st.mode && !mineB(cs.st, cs.me, b)) { c.save(); c.strokeStyle = bSide(b) !== cs.team ? 'rgba(200,30,45,.85)' : 'rgba(50,120,215,.8)'; c.lineWidth = 2; c.setLineDash([7, 5]); c.strokeRect(x - 2, y - 2, w + 4, h + 4); c.restore(); }
    const drawn = this.bldSprite(b, x, y, w, h, now);
    if (!drawn) switch (b.k) {
      case 'karargah':
        c.fillStyle = '#d9c9a0'; c.fillRect(x + 6, y + 26, w - 12, h - 32);
        c.fillStyle = '#8a4a2a'; c.beginPath(); c.moveTo(x + 2, y + 30); c.lineTo(x + w / 2, y + 6); c.lineTo(x + w - 2, y + 30); c.fill();
        c.fillStyle = '#6e3a20'; c.beginPath(); c.moveTo(x + w / 2, y + 6); c.lineTo(x + w - 2, y + 30); c.lineTo(x + w / 2, y + 30); c.fill();
        c.fillStyle = '#3a2a1a'; c.fillRect(x + w / 2 - 6, y + h - 24, 12, 18); c.fillStyle = '#8fb4c8'; c.fillRect(x + 16, y + 40, 10, 9); c.fillRect(x + w - 26, y + 40, 10, 9);
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w / 2, y + 6); c.lineTo(x + w / 2, y - 20); c.stroke();
        c.save(); c.translate(x + w / 2, y - 20); c.transform(1, Math.sin(now / 300) * .06, 0, 1, 0, 0); natFlag(c, natOf(cs.st, bOwn(b)), 0, 0, 1.1); c.restore(); break;
      case 'cadir':
        for (const [dx, dy] of [[4, 12], [30, 26]]) {
          c.fillStyle = '#e6dcbd'; c.beginPath(); c.moveTo(x + dx, y + dy + 26); c.lineTo(x + dx + 14, y + dy); c.lineTo(x + dx + 28, y + dy + 26); c.fill();
          c.fillStyle = '#bfae84'; c.beginPath(); c.moveTo(x + dx + 14, y + dy); c.lineTo(x + dx + 28, y + dy + 26); c.lineTo(x + dx + 16, y + dy + 26); c.fill();
          c.fillStyle = '#4a3a28'; c.fillRect(x + dx + 12, y + dy + 16, 4, 10);
        } break;
      case 'kisla':
        c.fillStyle = '#b99a6a'; c.fillRect(x + 6, y + 30, w - 12, h - 36); c.fillStyle = '#6d4a2c'; c.fillRect(x + 2, y + 16, w - 4, 18); c.fillStyle = '#57391f'; c.fillRect(x + 2, y + 28, w - 4, 6);
        c.fillStyle = '#3a2a1a'; for (let i = 0; i < 3; i++) c.fillRect(x + 16 + i * 26, y + 48, 10, 14);
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w - 10, y + 16); c.lineTo(x + w - 10, y - 6); c.stroke(); natFlag(c, natOf(cs.st, bOwn(b)), x + w - 10, y - 6, .8); break;
      case 'ahir': {
        c.fillStyle = '#a5844f'; c.fillRect(x + 4, y + 18, w - 8, h - 22);
        c.fillStyle = '#5e3f22'; c.beginPath(); c.moveTo(x, y + 22); c.lineTo(x + 12, y + 6); c.lineTo(x + w - 12, y + 6); c.lineTo(x + w, y + 22); c.fill();
        c.fillStyle = '#3a2a1a'; for (let i = 0; i < 3; i++) c.fillRect(x + 12 + i * 26, y + 28, 14, 14);
        // bölmelerden bakan atlar
        c.fillStyle = '#6b4226'; for (let i = 0; i < 2; i++) { c.beginPath(); c.ellipse(x + 19 + i * 26, y + 34, 4, 6, .3, 0, 7); c.fill(); }
        c.fillStyle = '#d8b45a'; c.fillRect(x + w - 14, y + h - 14, 10, 9); c.strokeStyle = '#a8873a'; c.strokeRect(x + w - 13.5, y + h - 13.5, 9, 8);
        break;
      }
      case 'dalyan': {
        // balıkçı dalyanı: kazıklar, kuruyan ağlar, küçük kayık
        c.strokeStyle = '#5a3d22'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + 8 + i * 15, y + 8); c.lineTo(x + 8 + i * 15, y + 40); c.stroke(); }
        c.strokeStyle = 'rgba(70,60,45,.8)'; c.lineWidth = 1; for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { c.beginPath(); c.moveTo(x + 8 + i * 15, y + 12 + j * 5); c.lineTo(x + 23 + i * 15, y + 14 + j * 5); c.stroke(); }
        c.fillStyle = '#7a4f2b'; c.beginPath(); c.ellipse(x + w / 2, y + h - 12, 18, 6, 0, 0, Math.PI); c.fill();
        c.fillStyle = '#c4c9cc'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x + 20 + i * 9, y + h - 15, 3, 1.2, .2, 0, 7); c.fill(); }
        break;
      }
      case 'depo':
        c.fillStyle = '#c9b48a'; c.fillRect(x + 6, y + 14, w - 12, h - 20); c.fillStyle = '#e8dcba'; c.beginPath(); c.moveTo(x + 2, y + 18); c.lineTo(x + w / 2, y + 4); c.lineTo(x + w - 2, y + 18); c.fill();
        for (const [dx, dy] of [[10, 34], [24, 38], [40, 34]]) { c.fillStyle = '#a8875a'; c.fillRect(x + dx, y + dy, 12, 11); c.strokeStyle = '#5a3d22'; c.strokeRect(x + dx + .5, y + dy + .5, 11, 10); } break;
      case 'tarla': {
        c.fillStyle = '#8a6a40'; c.fillRect(x + 2, y + 2, w - 4, h - 4);
        const n = cs.st.nodes.find(n => n.bid === b.id), f = n ? n.amt / n.max : this.iconMode ? 1 : b.done ? 0 : .15;
        c.strokeStyle = '#6d5230'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x + 4, y + 7 + i * 10); c.lineTo(x + w - 4, y + 7 + i * 10); c.stroke(); }
        for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) if ((i * 7 + j) / 42 < f) { c.fillStyle = '#d9b54a'; c.fillRect(x + 6 + j * 8, y + 3 + i * 10, 2.5, 6); c.fillStyle = '#c29a35'; c.fillRect(x + 5.5 + j * 8, y + 2 + i * 10, 3.5, 2.5); }
        if (n && cs.selN === n.id) { c.strokeStyle = '#f0d060'; c.lineWidth = 2; c.strokeRect(x - 1, y - 1, w + 2, h + 2); hpBar(c, x + w / 2, y - 9, 30, f); }
        break;
      }
      case 'siper':
        c.strokeStyle = '#4e3a24'; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath();
        for (let i = 0; i <= 6; i++) { const yy = y + 4 + i * (h - 8) / 6; if (i) c.lineTo(x + w / 2 + (i % 2 ? 5 : -5), yy); else c.moveTo(x + w / 2 - 5, yy); }
        c.stroke(); c.fillStyle = '#c4ae7b';
        for (let yy = y + 4; yy < y + h - 4; yy += 8) { c.beginPath(); c.ellipse(x + w - 4, yy, 4, 3, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + 3, yy + 4, 3.5, 2.8, 0, 0, 7); c.fill(); }
        break;
      case 'sihhiye': this.medTent(x, y, w, h, now, false, natOf(cs.st, bOwn(b))); break;
      case 'siginak': {
        c.fillStyle = '#7f7768'; c.beginPath(); c.ellipse(x + w / 2, y + h / 2 + 6, w / 2 - 2, h / 2 - 6, 0, Math.PI, 0); c.fill();
        c.fillStyle = '#2b2620'; c.fillRect(x + w / 2 - 8, y + h / 2 - 2, 16, 10); c.fillStyle = '#c4ae7b';
        for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + 8 + i * 12, y + h - 6, 6, 4, 0, 0, 7); c.fill(); } break;
      }
      case 'tabya': {
        const cx = x + w / 2, cy = y + h / 2 + 4; c.fillStyle = '#b8a37a'; c.beginPath(); c.arc(cx, cy, 30, 0, 7); c.fill(); c.fillStyle = '#8f7d58'; c.beginPath(); c.arc(cx, cy, 22, 0, 7); c.fill();
        c.fillStyle = '#2b2b2b'; c.save(); c.translate(cx, cy); c.rotate(-.4); c.fillRect(0, -4, 30, 8); c.restore(); c.fillStyle = '#3a3a3a'; c.beginPath(); c.arc(cx, cy, 9, 0, 7); c.fill(); break;
      }
      case 'isildak': this.searchlight(x, y, w, h, now); break;
      case 'tayyare': this.airfield(b, x, y, w, h, false); break;
      case 'kule': {
        c.strokeStyle = '#5a3d22'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 6, y + h); c.lineTo(x + 12, y - 26); c.moveTo(x + w - 6, y + h); c.lineTo(x + w - 12, y - 26); c.stroke();
        c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 8, y + h - 8); c.lineTo(x + w - 9, y - 12); c.moveTo(x + w - 8, y + h - 8); c.lineTo(x + 9, y - 12); c.stroke();
        c.fillStyle = '#7a5530'; c.fillRect(x + 4, y - 32, w - 8, 8); c.fillStyle = '#4a3420'; c.fillRect(x + 6, y - 40, w - 12, 8); break;
      }
      case 'topcu': {
        const cx = x + w / 2, cy = y + h / 2 + 4, recoil = b.cd > CFG.B.topcu.cd! - 4 ? -5 : 0;
        c.fillStyle = '#c4ae7b'; c.beginPath(); c.arc(cx, cy, 26, 0, 7); c.fill(); c.fillStyle = '#9c8a5e'; c.beginPath(); c.arc(cx, cy, 19, 0, 7); c.fill();
        c.fillStyle = '#2b2b2b'; c.save(); c.translate(cx, cy); c.rotate(Math.PI + .15); c.fillRect(-recoil, -3, 26, 6); c.restore();
        c.strokeStyle = '#3a2a1a'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy + 3, 8, 0, 7); c.stroke(); break;
      }
    }
    c.restore();
    if (!b.done) { c.strokeStyle = 'rgba(60,40,20,.8)'; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeRect(x + 2, y + 2, w - 4, h - 4); c.setLineDash([]); hpBar(c, x + w / 2, y + h - 8, w - 12, b.prog / D.time); }
    else if (b.hp < D.hp || cs.selB === b.id) hpBar(c, x + w / 2, y - 8, Math.min(60, w - 8), b.hp / D.hp);
    if (b.k === 'tabya' && b.done && (b.lv ?? 1) > 1) { // seviye yıldızları
      c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(30,20,10,.85)'; c.fillStyle = '#ffd34a';
      const t = '★'.repeat(b.lv!); c.strokeText(t, x + w / 2, y + h + 12); c.fillText(t, x + w / 2, y + h + 12);
    }
    if (cs.selB === b.id) {
      c.strokeStyle = '#f3e6c4'; c.lineWidth = 2; c.strokeRect(x - 1, y - 1, w + 2, h + 2);
      if (b.k === 'tabya' && !this.iconMode) { // tabyanın menzili (seviyeye göre)
        c.strokeStyle = 'rgba(255,220,120,.6)'; c.fillStyle = 'rgba(255,220,120,.05)'; c.setLineDash([8, 6]);
        c.beginPath(); c.arc(x + w / 2, y + h / 2, tabyaRange(b), 0, 7); c.fill(); c.stroke(); c.setLineDash([]);
      }
      if (D.healR && !this.iconMode) { // iyileştirme alanı
        const r = D.healR; c.strokeStyle = 'rgba(120,220,120,.7)'; c.fillStyle = 'rgba(120,220,120,.08)'; c.setLineDash([6, 5]);
        c.beginPath(); c.roundRect(x - r, y - r, w + 2 * r, h + 2 * r, r); c.fill(); c.stroke(); c.setLineDash([]);
      }
      if (D.shelter && !this.iconMode) { // bombardımana karşı koruma alanı
        const r = D.shelter; c.strokeStyle = 'rgba(200,200,220,.7)'; c.fillStyle = 'rgba(200,200,220,.08)'; c.setLineDash([3, 5]);
        c.beginPath(); c.roundRect(x - r, y - r, w + 2 * r, h + 2 * r, r); c.fill(); c.stroke(); c.setLineDash([]);
      }
      if (b.rally) { c.strokeStyle = 'rgba(240,208,96,.7)'; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x + w / 2, y + h / 2); c.lineTo(b.rally.x, b.rally.y); c.stroke(); c.setLineDash([]); natFlag(c, natOf(cs.st, bOwn(b)), b.rally.x, b.rally.y - 14, .6); }
    }
    if (b.q.length) { const it = b.q[0]; hpBar(c, x + w / 2, y + h + 2, w - 12, it.p / CFG.U[it.k].time); }
  }
  private particles(now: number) {
    const c = this.c;
    this.fx = this.fx.filter(f => {
      const age = now - f.born, life = ({ grenade: 750, hero: 1600, down: 2400, shot: 110, eshot: 110, mg: 140, shell: 450, bboom: 800, wreck: 1200, demolish: 900, chop: 300, hammer: 250, built: 900, trained: 700, slash: 220, charge: 420, embark: 600, heal: 900, rout: 1400, bayonet: 900, lagim: 1800, defuse: 1400, mine: 1600, sink: 3200, shiphit: 700, splash: 700 } as Record<string, number>)[f.t] ?? 0;
      if (age > life) return false;
      if (age < 0) return true; // henüz başlamadı (mermi düşünce sıçrayacak su)
      const k = 1 - age / life;
      if (f.t === 'shot' || f.t === 'eshot' || f.t === 'mg') {
        c.strokeStyle = f.t === 'eshot' ? `rgba(220,232,245,${k * .85})` : `rgba(255,226,120,${k})`; c.lineWidth = f.t === 'mg' ? 1.8 : 1.3;
        c.beginPath(); c.moveTo(f.ax!, f.ay! - 4); c.lineTo(f.bx, f.by - 4); c.stroke();
      } else if (f.t === 'shell') {
        const p = 1 - k, x = f.ax! + (f.bx - f.ax!) * p, y = f.ay! + (f.by - f.ay!) * p - Math.sin(p * Math.PI) * 70;
        c.fillStyle = '#222'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
        if (p > .85 && f.k !== 'big' && !sprites.drawCenter(c, 'patlama2', f.bx, f.by - 6, 40 * (p - .5) * 1.6)) { c.fillStyle = `rgba(255,160,60,${(1 - p) * 6})`; c.beginPath(); c.arc(f.bx, f.by, 30 * (p - .6), 0, 7); c.fill(); }
      } else if (f.t === 'slash' || f.t === 'charge') {
        const R = f.t === 'charge' ? 16 : 11, a0 = Math.atan2(f.by - f.ay!, f.bx - f.ax!);
        c.strokeStyle = `rgba(240,240,255,${k})`; c.lineWidth = f.t === 'charge' ? 3 : 2; c.beginPath(); c.arc(f.bx, f.by - 4, R * (1.2 - k * .4), a0 - 1.2, a0 + 1.2); c.stroke();
        if (f.t === 'charge') { c.fillStyle = `rgba(160,140,100,${k * .5})`; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(f.ax! - Math.cos(a0) * (8 + i * 5), f.ay! + 8 - Math.sin(a0) * (8 + i * 5), 3 + i * (1 - k) * 2, 0, 7); c.fill(); } }
      } else if (f.t === 'embark') {
        c.strokeStyle = `rgba(255,255,255,${k * .8})`; c.lineWidth = 1.5; c.beginPath(); c.arc(f.bx, f.by, 6 + (1 - k) * 14, 0, 7); c.stroke();
      } else if (f.t === 'demolish') {
        const p = 1 - k; if (sprites.ready) { c.globalAlpha = k; sprites.drawCenter(c, 'toz', f.bx, f.by - 8, 60 + 40 * p); c.globalAlpha = 1; } else { c.fillStyle = `rgba(150,130,100,${k * .7})`; } if (!sprites.ready) for (let i = 0; i < 7; i++) { const a = i * .9; c.beginPath(); c.arc(f.bx + Math.cos(a) * 26 * p, f.by + Math.sin(a) * 18 * p - 10 * p, 8 + 10 * p, 0, 7); c.fill(); }
      } else if ((f.t === 'bboom' || f.t === 'wreck') && sprites.ready) {
        const p = 1 - k; c.globalAlpha = Math.min(1, k * 1.6);
        sprites.drawCenter(c, f.t === 'wreck' ? 'duman1' : ((f.bx | 0) % 2 ? 'patlama1' : 'patlama2'), f.bx, f.by - 10 - p * 8, (f.t === 'wreck' ? 70 : 44) * (.6 + p * .7));
        if (f.t === 'wreck') sprites.drawCenter(c, 'patlama1', f.bx, f.by, 50 * (.5 + p * .5));
        c.globalAlpha = 1;
      } else if (f.t === 'bboom' || f.t === 'wreck') {
        const p = 1 - k, R = f.t === 'wreck' ? 1.4 : 1;
        c.fillStyle = `rgba(255,${150 + 70 * k | 0},60,${k * .9})`; c.beginPath(); c.arc(f.bx, f.by, (8 + 32 * p) * R, 0, 7); c.fill();
        c.fillStyle = `rgba(70,65,55,${k * .6})`; c.beginPath(); c.arc(f.bx + 5, f.by - 14 * p, (12 + 24 * p) * R, 0, 7); c.fill();
      } else if (f.t === 'chop') {
        c.fillStyle = `rgba(200,160,90,${k})`; for (let i = 0; i < 4; i++) { const a = i * 1.7 + f.bx; c.fillRect(f.bx + Math.cos(a) * 10 * (1 - k) + 6, f.by - 6 + Math.sin(a) * 6 * (1 - k) - 6 * (1 - k), 2, 2); }
      } else if (f.t === 'hammer') {
        c.fillStyle = `rgba(255,240,180,${k})`; c.beginPath(); c.arc(f.bx + 8, f.by - 2, 2 + 3 * (1 - k), 0, 7); c.fill();
      } else if (f.t === 'heal') { // iyileşen askerin üstünde yükselen yeşil artı
        const yy = f.by - 22 - (1 - k) * 16; c.fillStyle = `rgba(110,210,110,${Math.min(1, k * 1.6)})`;
        c.fillRect(f.bx - 1.5, yy - 5, 3, 10); c.fillRect(f.bx - 5, yy - 1.5, 10, 3);
      } else if (f.t === 'mine') { // mayın: beyaz su sütunu
        const p = 1 - k; c.fillStyle = `rgba(235,242,248,${k * .9})`;
        for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(f.bx + (i - 2) * 6, f.by - 30 * Math.sin(p * Math.PI) - i % 2 * 8, 5 + p * 6, 16 + 30 * Math.sin(p * Math.PI), 0, 0, 7); c.fill(); }
        c.strokeStyle = `rgba(255,255,255,${k})`; c.lineWidth = 2; c.beginPath(); c.ellipse(f.bx, f.by + 4, 10 + p * 40, 4 + p * 12, 0, 0, 7); c.stroke();
      } else if (f.t === 'sink') { // batan gemi: yan yatıp kaybolur
        const p = 1 - k; c.save(); c.globalAlpha = Math.min(1, k * 1.5); c.translate(f.bx, f.by + p * 16); c.rotate(p * .5);
        if (!sprites.drawCenter(c, f.k === 'tarak' ? 'gemi3' : 'gemi2', 0, 0, f.k === 'tarak' ? 72 : 120)) topShip(c, 0, 0, f.k === 'tarak' ? 44 : 80, p * .7, f.k === 'tarak' ? 'tarak' : 'zirhli', now, 0, false);
        c.restore(); c.fillStyle = `rgba(80,80,80,${k * .5})`; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(f.bx + (i - 1.5) * 12, f.by - 20 - p * 30 - i * 4, 8 + p * 10, 0, 7); c.fill(); }
        c.strokeStyle = `rgba(255,255,255,${k * .6})`; c.lineWidth = 1.5; c.beginPath(); c.ellipse(f.bx, f.by + 8, 20 + p * 30, 6 + p * 8, 0, 0, 7); c.stroke();
      } else if (f.t === 'shiphit') {
        if (!sprites.drawCenter(c, 'patlama1', f.bx, f.by - 12, 40 * (.5 + (1 - k)))) { c.fillStyle = `rgba(255,170,60,${k})`; c.beginPath(); c.arc(f.bx, f.by - 8, 14 * (1 - k) + 4, 0, 7); c.fill(); }
      } else if (f.t === 'splash') {
        const p = 1 - k; if (f.k === 'big') { c.save(); c.translate(f.bx, f.by); c.scale(2.2, 2.2); c.translate(-f.bx, -f.by); } c.fillStyle = `rgba(235,242,248,${k * .8})`; c.beginPath(); c.ellipse(f.bx, f.by - 10 * Math.sin(p * Math.PI), 3 + p * 3, 6 + 10 * Math.sin(p * Math.PI), 0, 0, 7); c.fill();
        c.strokeStyle = `rgba(255,255,255,${k * .7})`; c.lineWidth = 1.2; c.beginPath(); c.ellipse(f.bx, f.by + 3, 4 + p * 14, 2 + p * 4, 0, 0, 7); c.stroke();
        if (f.k === 'big') c.restore();
      } else if (f.t === 'rout') { // morali çöken asker: beyaz mendil değil, geri çekilme işareti
        c.font = '700 13px Oswald, sans-serif'; c.textAlign = 'center'; c.fillStyle = `rgba(240,230,200,${Math.min(1, k * 2)})`; c.fillText(tr('map.back'), f.bx, f.by - 26 - (1 - k) * 10);
      } else if (f.t === 'bayonet') {
        c.font = '700 18px Oswald, sans-serif'; c.textAlign = 'center'; c.fillStyle = `rgba(255,236,170,${Math.min(1, k * 2)})`; c.strokeStyle = `rgba(40,30,10,${k})`; c.lineWidth = 3;
        c.strokeText('Allah Allah!', f.bx, f.by - 30 - (1 - k) * 18); c.fillText('Allah Allah!', f.bx, f.by - 30 - (1 - k) * 18);
      } else if (f.t === 'lagim') {
        const p = 1 - k; c.fillStyle = `rgba(110,90,60,${k * .8})`;
        for (let i = 0; i < 9; i++) { const a = i * .7; c.beginPath(); c.arc(f.bx + Math.cos(a) * 40 * p, f.by - 40 * p * Math.abs(Math.sin(a + 1)), 10 + 18 * p, 0, 7); c.fill(); }
        if (sprites.ready) { c.globalAlpha = Math.min(1, k * 2); sprites.drawCenter(c, 'patlama1', f.bx, f.by - 12, 70 * (.6 + p)); c.globalAlpha = 1; }
      } else if (f.t === 'defuse') {
        c.strokeStyle = `rgba(130,220,120,${k})`; c.lineWidth = 3; c.beginPath(); c.moveTo(f.bx - 8, f.by - 20); c.lineTo(f.bx - 2, f.by - 14); c.lineTo(f.bx + 10, f.by - 28); c.stroke();
      } else if (f.t === 'grenade') { // el bombası: yay çizerek uçar, düşünce küçük patlama
        const p = Math.min(1, (1 - k) / .45), x = f.ax! + (f.bx - f.ax!) * p, y = f.ay! + (f.by - f.ay!) * p - Math.sin(p * Math.PI) * 26 - 8;
        if (p < 1) { c.fillStyle = '#2f3328'; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }
        else { const q = (1 - k - .45) / .55; if (!sprites.drawCenter(c, 'patlama2', f.bx, f.by - 6, 30 * (.6 + q * .6))) { c.fillStyle = `rgba(255,170,60,${k * 1.5})`; c.beginPath(); c.arc(f.bx, f.by, 6 + 16 * q, 0, 7); c.fill(); } }
      } else if (f.t === 'hero') { // kahramanın emri: genişleyen altın halka ve sancak
        const p = 1 - k; c.strokeStyle = `rgba(232,196,90,${k})`; c.lineWidth = 3; c.beginPath(); c.ellipse(f.bx, f.by + 6, CFG.HERO.aura * 1.2 * p, CFG.HERO.aura * .6 * p, 0, 0, 7); c.stroke();
        c.fillStyle = `rgba(200,20,30,${Math.min(1, k * 2)})`; c.fillRect(f.bx - 1, f.by - 46, 2, 24); c.fillRect(f.bx + 1, f.by - 46, 14, 9);
      } else if (f.t === 'down') { // vurulan uçak: dumanla süzülüp yere çakılır
        const p = 1 - k, x = f.bx + p * 90, y = f.by - 60 + p * 60;
        if (p < .8) drawPlane(c, x, y, PLANE_S * (1 - p * .3), f.side === 0, .5 + p * 2, 1); // burun aşağı, dönerek düşer
        c.fillStyle = `rgba(60,60,60,${k * .5})`; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x - i * 9, y - i * 6, 4 + i * 1.5, 0, 7); c.fill(); }
        if (p > .78) sprites.drawCenter(c, 'patlama1', f.bx + 72, f.by - 12, 50 * (p - .5));
      } else if (f.t === 'built' || f.t === 'trained' || f.t === 'repaired') {
        c.strokeStyle = `rgba(250,240,200,${k})`; c.lineWidth = 2; c.beginPath(); c.arc(f.bx, f.by, (1 - k) * (f.t === 'trained' ? 20 : 50), 0, 7); c.stroke();
      }
      return true;
    });
  }
}
