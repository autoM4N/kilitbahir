// Giriş ekranı: atlas görselleriyle çizilen hareketli Boğaz sahnesi ve ana menü.
// Sahne kuşbakışıdır (oyundaki gibi): üstte Gelibolu yakası, ortada Boğaz, altta Anadolu yakası.
import { FRONTS, FRONT_ORDER, type FrontId } from '../../sim';
import { flagImg } from '../render/world';
import { sprites, type SpriteName } from '../render/sprites';
import { esc } from '../state';
import { chapterOf, loadProgress, nextFront, setStoriesOn, storiesOn } from './screens';
import { showGuide } from './guide';
import { fName, fSub, t } from '../names';
import { LANGS, isLang, lang, setLang } from '../../i18n';
import yaraliUrl from '../assets/zirhli_yarali.webp';
import { audio } from '../audio';

const $ = (id: string) => document.getElementById(id)!;
export interface SaveInfo { front: FrontId; date: string }
export interface MenuActions { cont(): void; campaign(): void; duel(): void; fresh(): void; mute(): void; muted(): boolean; me(): Promise<string | null>; profile(): void }

/** Basit tohumlu rastgele sayı (yalnızca sahne yerleşimi için). */
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909), (s >>>= 0) / 4294967296));

interface Ship { k: SpriteName; x: number; y: number; v: number; w: number; smoke: number }
interface Puff { x: number; y: number; r: number; a: number; vx: number }
interface Boom { x: number; y: number; t: number; k: 'flash' | 'splash' | 'hit' }

class Scene {
  private c: CanvasRenderingContext2D; private bg = document.createElement('canvas');
  /** Ağır yaralı İtilaf zırhlısı: güney kıyısına yakın denizde, geçen gemilerle aynı boyda, yan yatmış ve tüten. */
  private wreck = Object.assign(new Image(), { src: yaraliUrl }); private wreckSmoke = 0;
  private w = 0; private h = 0; private s = 1; private ships: Ship[] = []; private puffs: Puff[] = []; private booms: Boom[] = [];
  private guns: [number, number][] = []; private flags: [number, number][] = []; private glints: [number, number, number][] = [];
  private last = 0; private nextShot = 1500; private raf = 0;
  constructor(private cv: HTMLCanvasElement) { this.c = cv.getContext('2d')!; sprites.onReady(() => this.layout()); }
  /** Kıyı çizgileri: x’e göre y (piksel). */
  private north = (x: number) => this.h * .31 + Math.sin(x / this.w * 9) * this.h * .018 + Math.sin(x / this.w * 23 + 1) * this.h * .008 + (x > this.w * .47 && x < this.w * .6 ? Math.sin((x / this.w - .47) / .13 * Math.PI) * this.h * .06 : 0);
  private south = (x: number) => this.h * .76 + Math.sin(x / this.w * 7 + 2) * this.h * .02 + Math.sin(x / this.w * 19) * this.h * .008 - (x > this.w * .5 && x < this.w * .66 ? Math.sin((x / this.w - .5) / .16 * Math.PI) * this.h * .07 : 0);

  layout() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = this.cv.clientWidth, h = this.cv.clientHeight; if (!w || !h) return;
    this.w = w; this.h = h; this.s = Math.max(.6, Math.min(1.6, h / 900));
    this.cv.width = this.bg.width = Math.round(w * dpr); this.cv.height = this.bg.height = Math.round(h * dpr);
    const g = this.bg.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = rng(1915), S = this.s;
    // deniz
    const sea = g.createLinearGradient(0, h * .25, 0, h * .85); sea.addColorStop(0, '#2f6f86'); sea.addColorStop(.5, '#1f5873'); sea.addColorStop(1, '#2a6a80');
    g.fillStyle = sea; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${.02 + r() * .03})`; g.beginPath(); g.ellipse(r() * w, h * .25 + r() * h * .6, 30 + r() * 90, 4 + r() * 8, 0, 0, 7); g.fill(); }
    // kara parçaları: kum kenarı, çayır, lekeler
    const land = (edge: (x: number) => number, top: boolean, base: string, spot: string) => {
      const path = () => { g.beginPath(); g.moveTo(0, top ? 0 : h); for (let x = 0; x <= w; x += 8) g.lineTo(x, edge(x)); g.lineTo(w, top ? 0 : h); g.closePath(); };
      g.save(); path(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 26 * S; g.stroke(); g.strokeStyle = '#d9c58e'; g.lineWidth = 14 * S; g.stroke(); g.fillStyle = base; g.fill(); g.clip();
      for (let i = 0; i < 420; i++) { g.fillStyle = spot.replace('A', String(.08 + r() * .14)); g.beginPath(); g.ellipse(r() * w, top ? r() * h * .4 : h * .65 + r() * h * .35, 20 + r() * 70, 10 + r() * 30, r() * 3, 0, 7); g.fill(); }
      g.restore();
    };
    land(this.north, true, '#7a8848', 'rgba(60,72,30,A)'); land(this.south, false, '#8a8a50', 'rgba(70,74,34,A)');
    // nesneler: [görsel, x oranı, kıyıya uzaklık (y piksel, + iç taraf), genişlik]
    type P = [SpriteName, number, number, number, boolean?];
    const N: P[] = [['y_kule', .05, 70, 44], ['y_karargah', .13, 150, 170], ['y_cadir2', .21, 190, 70], ['y_cadir', .27, 205, 84], ['siper_uzun', .24, 70, 140], ['y_tabya1', .1, 36, 130], ['y_tabya1', .33, 30, 130],
      ['sandik_yigin', .37, 120, 80], ['kum_torba', .4, 40, 40], ['y_tabya1', .66, 34, 130], ['tas_ev', .78, 170, 100], ['ev_bayrak', .87, 120, 80], ['y_tabya1', .9, 38, 130], ['y_kule', .96, 90, 44], ['kulube', .72, 120, 54]];
    const Sth: P[] = [['y_tabya1', .08, 46, 130], ['tas_ev', .18, 150, 100], ['ev_bayrak', .3, 110, 80], ['y_tabya1', .42, 40, 130], ['kulube', .86, 120, 54], ['y_tabya1', .76, 44, 130], ['tas_ev', .93, 170, 96], ['y_cadir', .64, 150, 84]];
    const items: { n: SpriteName; x: number; y: number; w: number; f: boolean }[] = [];
    this.guns = []; this.flags = [];
    for (const [n, fx, d, sw, f] of N) { const x = fx * w, y = this.north(x) - d * S; items.push({ n, x, y, w: sw * S, f: !!f }); if (n === 'y_tabya1') this.guns.push([x - 30 * S, y - 34 * S]); if (n === 'konak' || n === 'kule') this.flags.push([x, y - (n === 'konak' ? 112 : 88) * S]); }
    for (const [n, fx, d, sw, f] of Sth) { const x = fx * w, y = this.south(x) + d * S; items.push({ n, x, y, w: sw * S, f: !!f }); if (n === 'y_tabya1') this.guns.push([x - 30 * S, y - 34 * S]); }
    // ağaçlar: kıyıdan içeride, nesnelerden uzakta
    const trees: SpriteName[] = ['y_mese', 'agac_sari', 'y_mese2', 'cam1', 'y_agac_k']; // 'defne' bir çelenk görseli, ağaç değil
    for (let i = 0; i < 90; i++) {
      const x = r() * w, top = r() < .55, d = (70 + r() * 260) * S, y = top ? this.north(x) - d : this.south(x) + d + 40 * S;
      if (y < -40 || y > h + 80 || items.some(o => Math.abs(o.x - x) < o.w * .6 + 20 * S && Math.abs(o.y - y) < 70 * S)) continue;
      items.push({ n: trees[Math.floor(r() * trees.length)], x, y, w: (46 + r() * 26) * S, f: r() < .5 });
    }
    items.sort((a, b) => a.y - b.y);
    for (const o of items) sprites.draw(g, o.n, o.x, o.y, o.w, o.f);
    // gemiler: Adalar Denizi’nden (sol) Boğaz’a doğru
    this.ships = (['gemi2', 'gemi4', 'gemi3', 'gemi2'] as SpriteName[]).map((k, i) => ({ k, x: w * (.1 + i * .27), y: h * (.44 + (i % 2) * .14 + i * .015), v: (11 + i * 2.5) * S, w: (k === 'gemi3' ? 120 : 170) * S, smoke: 0 }));
    this.glints = Array.from({ length: 90 }, () => [r() * w, h * .33 + r() * h * .42, r() * 6]);
    this.puffs = []; this.booms = [];
  }
  start() { if (!this.raf) { this.last = performance.now(); const f = (t: number) => { this.frame(t); this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  private frame(now: number) {
    if (this.cv.clientWidth !== this.w || this.cv.clientHeight !== this.h) this.layout();
    const c = this.c, w = this.w, h = this.h, S = this.s, dt = Math.min(.05, (now - this.last) / 1000); this.last = now; if (!w) return;
    c.drawImage(this.bg, 0, 0, w, h);
    // ışıltılar
    for (const g of this.glints) { const a = (Math.sin(now / 700 + g[2]) + 1) / 2; c.strokeStyle = `rgba(255,255,255,${a * .35})`; c.lineWidth = 1.5; const x = (g[0] + now / 60) % (w + 40) - 20; c.beginPath(); c.moveTo(x, g[1]); c.lineTo(x + 14 * S, g[1]); c.stroke(); }
    // gemiler, iz ve duman
    for (const s of this.ships) {
      s.x += s.v * dt; if (s.x > w + s.w) { s.x = -s.w; }
      const bob = Math.sin(now / 900 + s.y) * 1.5;
      c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(s.x - s.w * .35, s.y + 4 * S, s.w * .7, 6 * S, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(s.x, s.y + 6 * S, s.w * .48, 7 * S, 0, 0, 7); c.fill();
      sprites.draw(c, s.k, s.x, s.y + 8 * S + bob, s.w, true);
      if ((s.smoke -= dt) < 0) { s.smoke = .25; this.puffs.push({ x: s.x + s.w * .02, y: s.y - s.w * .3, r: 6 * S, a: .5, vx: -s.v * .6 }); }
    }
    if (this.wreck.complete && this.wreck.naturalWidth) {
      const ww = 170 * S, wh = ww * this.wreck.naturalHeight / this.wreck.naturalWidth, wx = w * .16, wy = Math.min(h * .72, this.south(wx) - 14 * S); // wy: su hattı
      const roll = Math.sin(now / 1300) * .015 + .04;
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(wx, wy, ww * .48, 7 * S, 0, 0, 7); c.fill();
      c.save(); c.translate(wx, wy); c.rotate(roll); c.drawImage(this.wreck, -ww / 2, -wh * .86, ww, wh); c.restore();
      c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(wx, wy + 2 * S, ww * .5, 4 * S, 0, 0, 7); c.fill(); // gövdeyi yalayan su
      if ((this.wreckSmoke -= dt) < 0) { this.wreckSmoke = .35; this.puffs.push({ x: wx - ww * .05 + (Math.random() - .5) * ww * .2, y: wy - wh * .55, r: 7 * S, a: .45, vx: -6 * S }); }
    }
    for (const p of this.puffs) { p.x += p.vx * dt; p.y -= 6 * S * dt; p.r += 9 * S * dt; p.a -= .09 * dt; c.fillStyle = `rgba(110,110,110,${Math.max(0, p.a)})`; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
    this.puffs = this.puffs.filter(p => p.a > 0);
    // kıyı tabyalarının atışı ve gemi yanında su sıçraması
    if (now > this.nextShot && this.guns.length && this.ships.length) {
      const g = this.guns[Math.floor(now) % this.guns.length], s = this.ships[Math.floor(now / 7) % this.ships.length];
      this.booms.push({ x: g[0], y: g[1], t: now, k: 'flash' });
      const hit = now % 3 < 1, pan = g[0] / w * 2 - 1;
      audio.play('cannon', .22, pan); if (hit) audio.play('blast', .15, (s.x / w) * 2 - 1, .7); // kıyı tabyası atışı ve gemiye isabet (ses açıldıysa) this.booms.push({ x: s.x + (hit ? 0 : (now % 2 ? 1 : -1) * s.w * .6), y: s.y + (hit ? -10 * S : 0), t: now + 700, k: hit ? 'hit' : 'splash' });
      this.nextShot = now + 900 + (now % 1700);
    }
    for (const b of this.booms) {
      const a = (now - b.t) / 1000; if (a < 0) continue;
      if (b.k === 'flash') { if (a < .15) { c.fillStyle = `rgba(255,220,120,${1 - a / .15})`; c.beginPath(); c.arc(b.x, b.y, 10 * S, 0, 7); c.fill(); } c.fillStyle = `rgba(200,200,190,${Math.max(0, .5 - a * .4)})`; c.beginPath(); c.arc(b.x, b.y - a * 18 * S, (8 + a * 16) * S, 0, 7); c.fill(); }
      else if (b.k === 'splash') { c.strokeStyle = `rgba(255,255,255,${Math.max(0, .8 - a)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(b.x, b.y, (6 + a * 40) * S, (3 + a * 14) * S, 0, 0, 7); c.stroke(); if (a < .4) { c.fillStyle = `rgba(240,248,255,${.8 - a * 2})`; c.beginPath(); c.ellipse(b.x, b.y - a * 30 * S, 5 * S, (6 + a * 40) * S, 0, 0, 7); c.fill(); } }
      else if (a < .6) sprites.drawCenter(c, 'patlama1', b.x, b.y, (40 + a * 30) * S);
    }
    this.booms = this.booms.filter(b => now - b.t < 1600);
    // bayraklar
    for (const [x, y] of this.flags) { c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 30 * S); c.lineTo(x, y); c.stroke(); c.save(); c.translate(x, y); c.transform(1, Math.sin(now / 300 + x) * .08, 0, 1, 0, 0); flagImg(c, 0, 0, 1.1 * S); c.restore(); }
    // bulut gölgeleri ve kenar kararması
    for (let i = 0; i < 3; i++) { const x = ((now / 90 + i * w / 2.4) % (w + 600)) - 300, y = h * (.2 + i * .3); c.fillStyle = 'rgba(20,25,10,.10)'; c.beginPath(); c.ellipse(x, y, 260 * S, 90 * S, .2, 0, 7); c.fill(); }
    const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,10,5,.55)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  }
}

let scene: Scene | null = null;
/** Giriş ekranını gösterir. Kayıt varsa “Devam et” en üstte durur. */
export function showMenu(save: SaveInfo | null, on: MenuActions) {
  const el = $('menu'); el.hidden = false;
  scene ??= new Scene($('mcv') as HTMLCanvasElement); scene.start();
  const prog = loadProgress(), won = FRONT_ORDER.filter(id => prog[id]?.won).length, nx = nextFront(prog), any = Object.keys(prog).length > 0;
  const medals = FRONT_ORDER.map((id, i) => { const r = prog[id]; return `<li class="${r?.won ? 'won' : ''}" title="${r?.won ? t('menu.held', { name: fName(id) }) : fName(id)}"><b>${i + 1}</b>${fName(id)}</li>`; }).join('');
  $('mbtns').innerHTML = `
    ${save ? `<button class="mb main" data-m="cont"><strong>${t('menu.cont')}</strong><span>${t('menu.contSub', { name: esc(fName(save.front)), date: esc(save.date) })}</span></button>` : ''}
    <button class="mb${save ? '' : ' main'}" data-m="campaign"><strong>${won === FRONT_ORDER.length ? t('menu.campMap') : any ? t('menu.campCont') : t('menu.campStart')}</strong><span>${won === FRONT_ORDER.length ? t('menu.allHeld') : t('menu.chapter', { n: chapterOf(nx), total: FRONT_ORDER.length, name: esc(fName(nx)), sub: esc(fSub(nx)) })}</span></button>
    <button class="mb" data-m="duel"><strong>${t('menu.online')}</strong><span>${t('menu.onlineSub')}</span></button>
    ${any ? `<button class="mb small" data-m="fresh"><strong>${t('menu.fresh')}</strong><span>${t('menu.freshSub')}</span></button>` : ''}
    <button class="mb small guideb" data-m="guide"><strong>${t('menu.guide')}</strong><span>${t('menu.guideSub')}</span></button>
    <button class="mb small setb" data-m="settings" aria-expanded="false"><strong>${t('menu.settings')}</strong><span>${t('menu.settingsSub')}</span></button>
    <div class="msets" id="msets" hidden>
      <button class="mb small" data-m="mute"><strong>${t('menu.sound', { v: t(on.muted() ? 'off' : 'on') })}</strong></button>
      <button class="mb small" data-m="story"><strong>${t('menu.stories', { v: t(storiesOn() ? 'on' : 'off') })}</strong><span>${t('menu.storiesSub')}</span></button>
      <label class="mb small mlang"><strong>${t('menu.lang')}</strong><select id="mlang" aria-label="${t('menu.lang')}">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === lang() ? ' selected' : ''}>${v.name}</option>`).join('')}</select></label>
    </div>`;
  ($('mlang') as HTMLSelectElement).onchange = e => { const v = (e.target as HTMLSelectElement).value; if (isLang(v) && v !== lang()) setLang(v); };
  // girişliyse “Profilim” düğmesi Çevrimiçi'nin altına gelir (sunucuya sorulur, gelince eklenir)
  void on.me().then(name => {
    const duel = $('mbtns').querySelector('[data-m="duel"]'); if (!name || !duel || $('menu').hidden || $('mbtns').querySelector('[data-m="prof"]')) return;
    duel.insertAdjacentHTML('afterend', `<button class="mb small" data-m="prof" title="${esc(name)}"><strong>${t('prof.mine')}</strong><span>${esc(name)}</span></button>`);
  });
  $('mprog').innerHTML = medals;
  for (const b of $('mbtns').querySelectorAll<HTMLElement>('.mb')) { const s = b.querySelector('span'); if (s) b.title = s.textContent ?? ''; } // tek satıra sığmayan alt yazının tamamı
  $('mbtns').onclick = e => {
    const b = (e.target as Element).closest('[data-m]') as HTMLElement | null; if (!b) return;
    const m = b.dataset.m;
    if (m === 'guide') { showGuide(); return; }
    if (m === 'settings') { const box = $('msets'), open = !!box.hidden; box.hidden = !open; b.setAttribute('aria-expanded', String(open)); b.classList.toggle('on', open); return; } // ayarlar: aç/kapa
    if (m === 'story') { setStoriesOn(!storiesOn()); b.querySelector('strong')!.textContent = t('menu.stories', { v: t(storiesOn() ? 'on' : 'off') }); return; }
    if (m === 'mute') { on.mute(); b.querySelector('strong')!.textContent = t('menu.sound', { v: t(on.muted() ? 'off' : 'on') }); return; }
    if (m === 'fresh') { if (!b.classList.contains('sure')) { b.classList.add('sure'); b.querySelector('span')!.textContent = t('menu.freshSure'); return; } on.fresh(); return; }
    hideMenu(); if (m === 'cont') on.cont(); else if (m === 'duel') on.duel(); else if (m === 'prof') on.profile(); else on.campaign();
  };
}
export function hideMenu() { $('menu').hidden = true; scene?.stop(); }
