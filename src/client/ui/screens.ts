import { CFG, DECISIONS, FRONTS, FRONT_ORDER, STORIES, canPay, hq, type FrontId, type GameState, type Zorluk } from '../../sim';
import { audio } from '../audio';
import { sprites } from '../render/sprites';
import yaraliUrl from '../assets/zirhli_yarali.webp';
import { dateOf, esc } from '../state';
import { fBlurb, fEpilogue, fName, fSub, place, rName, sx, zorName } from '../names';
import { locale, t, type Key } from '../../i18n';

const $ = (id: string) => document.getElementById(id)!;

// ---------- Cepheden hikâyeler: açık/kapalı (tarayıcıda saklanır) ----------
const STORY_KEY = 'c1915-hikaye';
export const storiesOn = () => { try { return localStorage.getItem(STORY_KEY) !== '0'; } catch { return true; } };
export const setStoriesOn = (on: boolean) => { try { localStorage.setItem(STORY_KEY, on ? '1' : '0'); } catch { /* yok */ } };

// ---------- Puan, madalya ve harekât ilerlemesi ----------
export type Medal = 'altin' | 'gumus' | 'bronz';
const MEDAL_COL: Record<Medal, string> = { altin: '#d4a72c', gumus: '#b8bcc2', bronz: '#b0703a' };
const medalName = (m: Medal) => t(`md.${m}` as Key);
export interface ScoreLine { label: string; v: number }
export function scoreOf(st: GameState) {
  const S = st.stats, H = hq(st), won = st.status === 'won', F = FRONTS[st.front];
  const lines: ScoreLine[] = [];
  if (won) lines.push({ label: t('sc.held'), v: 1000 });
  else lines.push({ label: t('sc.days', { d: st.day, max: F.endDay }), v: Math.round(st.day / F.endDay * 600) });
  if (F.naval) { // 18 Mart: batırılan ve geçen gemiler
    lines.push({ label: t('sc.sunk', { n: S.kills }), v: S.kills * 40 });
    lines.push({ label: t('sc.passed', { n: st.passed }), v: -st.passed * 150 });
  } else lines.push({ label: t('sc.kills', { n: S.kills }), v: S.kills * 4 });
  lines.push({ label: t('sc.lost', { n: S.lost }), v: -S.lost * 3 });
  lines.push({ label: t('sc.bld', { n: S.bldLost }), v: -S.bldLost * 25 });
  if (H && won) lines.push({ label: t('sc.hq', { n: Math.round(H.hp / CFG.B.karargah.hp * 100) }), v: Math.round(H.hp / CFG.B.karargah.hp * 300) });
  const g = S.gathered.erzak + S.gathered.kereste + S.gathered.cephane;
  lines.push({ label: t('sc.res', { n: Math.round(g) }), v: Math.round(g / 50) });
  if (S.loot) lines.push({ label: t('sc.loot', { n: S.loot }), v: Math.round(S.loot / 2) });
  const sub = lines.reduce((a, l) => a + l.v, 0), zm = CFG.ZOR.score[st.zor ?? 1];
  if (zm !== 1) lines.push({ label: t('sc.zor', { name: zorName(st.zor ?? 1), m: zm.toLocaleString(locale()) }), v: Math.round(sub * (zm - 1)) });
  const total = lines.reduce((a, l) => a + l.v, 0);
  const medal: Medal | null = !won ? null : total >= 1900 ? 'altin' : total >= 1400 ? 'gumus' : 'bronz';
  return { lines, total, medal };
}
const KEY = 'kilitbahir.ilerleme.v1';
export type Progress = Partial<Record<FrontId, { medal: Medal | null; score: number; won: boolean }>>;
export function loadProgress(): Progress { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }
function saveResult(f: FrontId, r: { medal: Medal | null; score: number; won: boolean }) {
  try { const p = loadProgress(), o = p[f]; if (!o || (r.won && !o.won) || (r.won === o.won && r.score > o.score)) { p[f] = r; localStorage.setItem(KEY, JSON.stringify(p)); } } catch { /* depolama yoksa sorun değil */ }
}
const medalSvg = (m: Medal, sz = 44) => `<svg width="${sz}" height="${sz * 1.35}" viewBox="0 0 40 54" aria-hidden="true"><path d="M12 0h16l-4 18h-8z" fill="#c8102e"/><path d="M16 0h8l-2 18h-4z" fill="#efe2c0"/><circle cx="20" cy="34" r="15" fill="${MEDAL_COL[m]}" stroke="#5a4520" stroke-width="2"/><path d="M20 23l3 7h7l-6 4 2 7-6-4-6 4 2-7-6-4h7z" fill="#fff8" /></svg>`;
function chart(st: GameState) {
  const H = st.hist; if (H.length < 3) return '';
  const W = 520, Hh = 150, max = Math.max(10, ...H.map(h => Math.max(h.army + h.workers, h.enemy)));
  const X = (i: number) => (i / (H.length - 1)) * (W - 30) + 26, Y = (v: number) => Hh - 18 - (v / max) * (Hh - 30);
  const line = (k: 'army' | 'enemy' | 'workers', col: string, dash = '') => `<polyline fill="none" stroke="${col}" stroke-width="2.2" ${dash ? `stroke-dasharray="${dash}"` : ''} points="${H.map((h, i) => `${X(i).toFixed(1)},${Y(h[k]).toFixed(1)}`).join(' ')}"/>`;
  const F = FRONTS[st.front], land = H.findIndex(h => h.d >= F.landingDay);
  const ticks = [0, Math.floor(H.length / 2), H.length - 1].map((i, k) => `<text x="${X(i)}" y="${Hh - 3}" text-anchor="${['start', 'middle', 'end'][k]}">${dateOf(F.start, H[i].d, true)}</text>`).join('');
  // grafik soldan sağa zaman ekseni: sağdan sola dillerde de çevrilmez
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${t('ch.aria')}" direction="ltr">
    <line x1="26" x2="${W - 4}" y1="${Hh - 18}" y2="${Hh - 18}" class="ax"/><text x="22" y="${Y(max) + 4}" text-anchor="end">${max}</text><text x="22" y="${Hh - 18}" text-anchor="end">0</text>
    ${land > 0 ? `<line x1="${X(land)}" x2="${X(land)}" y1="8" y2="${Hh - 18}" class="mk"/><text x="${X(land) + 4}" y="16">${t('ch.land')}</text>` : ''}
    ${line('workers', '#b08a4a', '4 4')}${line('enemy', '#c8102e')}${line('army', '#4f5d2c')}${ticks}</svg>
    <figcaption><span style="--c:#4f5d2c">${t('ch.army')}</span><span style="--c:#b08a4a">${t('ch.workers')}</span><span style="--c:#c8102e">${t('ch.enemy')}</span></figcaption></figure>`;
}


/** Boğaz’ın genel haritası: cephe seçimi için şematik SVG. */
const OVERVIEW_PINS: Record<FrontId, [number, number]> = { anafartalar: [118, 98], ariburnu: [112, 160], seddulbahir: [162, 262], bogaz: [222, 208], duello: [196, 196], meydan: [196, 196] }; // düello ve meydan seçim haritasında gösterilmez (FRONT_ORDER’da yok)
function overviewSvg(sel: FrontId, prog: Progress) {
  const route = `<polyline class="route" points="${FRONT_ORDER.map(id => OVERVIEW_PINS[id].join(",")).join(" ")}"/>`;
  const pins = FRONT_ORDER.map((id, i) => {
    const [x, y] = OVERVIEW_PINS[id], on = id === sel, open = unlocked(prog, id), won = !!prog[id]?.won;
    return `<g class="pin${on ? ' on' : ''}${open ? '' : ' lock'}${won ? ' won' : ''}" data-front="${id}" ${open ? 'tabindex="0" role="button"' : ''} aria-label="${i + 1}. ${fName(id)}">
      <circle cx="${x}" cy="${y}" r="${on ? 13 : 10}"/><text x="${x}" y="${y + 4.5}" class="num" text-anchor="middle">${i + 1}</text>
      <text x="${x - 18}" y="${y + 4}" text-anchor="end">${fName(id)}</text></g>`;
  }).join('');
  // harita çizimdir: yazı yönü sağdan sola dillerde de soldan sağa kalır (konumlar sabit)
  return `<svg viewBox="0 0 400 300" class="ov" role="img" aria-label="${t('ov.aria')}" direction="ltr">
    <rect width="400" height="300" class="sea"/>
    <path class="eu" d="M150 0 L400 0 L400 38 L332 66 L292 108 L254 156 L228 188 L203 228 L163 270 L143 266 L148 242 L131 202 L111 168 L116 142 L101 112 L121 96 L109 60 Z"/>
    <path class="asia" d="M400 58 L400 300 L188 300 L214 270 L244 232 L270 196 L310 142 L352 98 Z"/>
    <path class="strait" d="M330 72 L292 112 L256 160 L232 192 L212 228 L176 278" />
    <text x="40" y="210" class="sl">${place('Adalar Denizi')}</text><text x="40" y="34" class="sl">${place('Saros Körfezi')}</text>
    <text x="300" y="150" class="sl sm" transform="rotate(-52 300 150)">${place('Çanakkale Boğazı')}</text>
    <text x="313" y="158" class="sl xs" transform="rotate(-52 313 158)">${place('(Bahr-i Sefid Boğazı)')}</text>
    <text x="336" y="56" class="ll">${place('Gelibolu')}</text><text x="256" y="150" class="ll">Eceabat</text><text x="190" y="186" class="ll">Kilitbahir</text>
    <text x="252" y="238" class="ll">Çanakkale</text><text x="330" y="230" class="ll big">${place('Anadolu')}</text><text x="205" y="70" class="ll big">${place('Gelibolu Yarımadası')}</text>
    ${route}${pins}</svg>`;
}

/** Harekât sırası: ilk cephe hep açık; sonrakiler bir öncekini tutunca açılır. */
/**
 * Geliştirici anahtarı: yalnızca bu tarayıcıda bütün bölümler kilitsiz açılır (ilerleme ve madalyalar etkilenmez).
 * Açmak için adrese bir kez ?gelistirici=1, kapatmak için ?gelistirici=0 eklenir; tarayıcı hatırlar.
 */
const DEV_KEY = 'kilitbahir.gelistirici';
export const devMode = (() => {
  try {
    const q = new URLSearchParams(location.search).get('gelistirici');
    if (q === '1') localStorage.setItem(DEV_KEY, '1'); else if (q === '0') localStorage.removeItem(DEV_KEY);
    return localStorage.getItem(DEV_KEY) === '1';
  } catch { return false; }
})();
export function unlocked(prog: Progress, id: FrontId) {
  if (devMode) return true;
  const i = FRONT_ORDER.indexOf(id);
  return i <= 0 || !!prog[id] || !!prog[FRONT_ORDER[i - 1]]?.won;
}
/** Sıradaki cephe: tutulmamış ilk açık cephe (hepsi tutulduysa ilk cephe). */
export function nextFront(prog = loadProgress()): FrontId { return FRONT_ORDER.find(id => !prog[id]?.won && unlocked(prog, id)) ?? FRONT_ORDER[0]; }
export const chapterOf = (id: FrontId) => FRONT_ORDER.indexOf(id) + 1;

const ZOR_KEY = 'kilitbahir.zorluk';
/** Son seçilen zorluk (yoksa orta). */
export function loadZorluk(): Zorluk { try { const v = localStorage.getItem(ZOR_KEY); return v === '0' ? 0 : v === '2' ? 2 : 1; } catch { return 1; } }

export function showFrontSelect(onStart: (f: FrontId, z: Zorluk) => void, onMenu: () => void, first?: FrontId) {
  const prog = loadProgress();
  let zor = loadZorluk();
  let sel: FrontId = first && unlocked(prog, first) ? first : nextFront(prog);
  const render = () => {
    const F = FRONTS[sel], won = FRONT_ORDER.filter(id => prog[id]?.won).length;
    const chap = t('fs.chapter', { n: chapterOf(sel), name: fName(sel) });
    $('box').className = 'box wide';
    $('box').innerHTML = `<h2>${t('fs.title')}</h2><div class="when">${t('fs.when', { won, total: FRONT_ORDER.length })}${devMode ? ' · <b class="devb" title="Kapatmak için adrese ?gelistirici=0 ekle">Geliştirici: bütün bölümler açık</b>' : ''}</div>
      <div class="pick"><div class="ovw">${overviewSvg(sel, prog)}</div>
      <div class="fcards">${FRONT_ORDER.map((id, i) => { const r = prog[id], open = unlocked(prog, id); return `<button class="fc${id === sel ? ' on' : ''}${r?.won ? ' won' : ''}" data-front="${id}" ${open ? '' : 'disabled'}><strong><em>${i + 1}</em>${fName(id)}${r?.medal ? `<i class="md" style="background:${MEDAL_COL[r.medal]}" title="${medalName(r.medal)}"></i>` : ''}${open ? '' : `<b class="lock" aria-label="${t('fs.locked')}">${t('fs.locked')}</b>`}</strong><span>${open ? esc(fSub(id)) + (r ? t('fs.best', { n: r.score }) : '') : t('fs.opens', { name: fName(FRONT_ORDER[i - 1]) })}</span></button>`; }).join('')}
      <p class="blurb"><b>${chap}.</b> ${esc(fBlurb(sel))}</p><p class="meta">${t(F.naval ? 'fs.metaN' : 'fs.metaL', { start: dateOf(F.start, 0), n: F.landingDay, end: dateOf(F.start, F.endDay) })}</p></div></div>
      <ul class="how"><li>${t('fs.how1')}</li>
      <li>${t('fs.how2')}</li>
      <li>${t(F.naval ? 'fs.howN' : 'fs.howL')}</li>
      <li>${t('fs.how3')}</li></ul>
      <p class="keys">${t('fs.keys', { nusret: F.naval ? t('fs.keysN') : '' })}</p>
      <div class="zor" role="radiogroup" aria-label="${t('fs.zor')}"><span>${t('fs.zor')}</span>${CFG.ZOR.ad.map((_, i) => `<button data-zor="${i}" role="radio" aria-checked="${i === zor}" class="${i === zor ? 'on' : ''}"><strong>${zorName(i)}</strong><small>${t(`zor.${i}.d` as Key)}</small></button>`).join('')}</div>
      <div class="opts two"><button class="opt" id="tomenu"><strong>${t('fs.menu')}</strong><span>${t('fs.menuSub')}</span></button><button class="opt main" id="go"><strong>${chap}</strong><span>${prog[sel]?.won ? t('fs.replay') : t('fs.start')}</span></button></div>`;
  };
  render(); $('modal').hidden = false;
  const close = () => { $('modal').hidden = true; $('box').onclick = null; $('box').onkeydown = null; };
  $('box').onclick = e => {
    const t = (e.target as Element).closest('[data-front],[data-zor],#go,#tomenu') as HTMLElement | null; if (!t || (t as HTMLButtonElement).disabled) return;
    if (t.id === 'go') { close(); onStart(sel, zor); return; }
    if (t.dataset.zor) { zor = +t.dataset.zor as Zorluk; try { localStorage.setItem(ZOR_KEY, String(zor)); } catch { /* depolama yoksa sorun değil */ } render(); return; }
    if (t.id === 'tomenu') { close(); onMenu(); return; }
    const f = t.dataset.front as FrontId; if (!unlocked(prog, f)) return;
    sel = f; render();
  };
  $('box').onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).dataset?.front) { e.preventDefault(); (e.target as HTMLElement).click(); } };
}

export interface ModalActions { decide(i: number): void; map(f?: FrontId): void; replay(): void; next(f: FrontId): void; menu(): void }
export class Modal {
  private key = '';
  constructor(private getSt: () => GameState, private on: ModalActions) {
    $('box').addEventListener('click', e => {
      const b = (e.target as Element).closest('button') as HTMLButtonElement | null; if (!b || b.disabled) return;
      if (b.id === 'again') this.on.map(); else if (b.id === 'replay') this.on.replay(); else if (b.id === 'tomenu2') this.on.menu();
      else if (b.dataset.next) this.on.next(b.dataset.next as FrontId); else if (b.dataset.i != null) this.on.decide(+b.dataset.i);
      else if (b.dataset.nostory) { setStoriesOn(false); this.on.decide(0); }
    });
  }
  reset() { this.key = ''; $('modal').hidden = true; } // yeni oyunda açık kalan bitiş ya da karar penceresi kapanır
  update() {
    const st = this.getSt(), F = FRONTS[st.front], fn = fName(st.front);
    const key = st.pending ? 'd:' + st.pending : (st.status === 'won' || st.status === 'lost') ? 'end' : st.status === 'intro' ? 'intro' : '';
    if (key === 'intro') return; // cephe seçimi ayrı yönetilir
    if (key.startsWith('d:story:') && !storiesOn()) { this.on.decide(0); return; } // hikâyeler kapalı: telgraflara düşer, pencere açılmaz
    const box = $('box');
    if (key !== this.key) {
      this.key = key; $('modal').hidden = !key; if (!key) return; box.className = 'box';
      if (key === 'end') {
        const won = st.status === 'won', sc = scoreOf(st), S = st.stats;
        if (!st.flags.tanri) saveResult(st.front, { medal: sc.medal, score: sc.total, won }); // god modu kullanılan oyun ilerlemeye yazılmaz
        audio.play(won ? 'victory' : 'defeat', .9); if (won) audio.play('charge', .6, 0, 1.8); // zaferde borunun ardından askerlerin naraları
        const prog = loadProgress(), done = FRONT_ORDER.filter(id => prog[id]?.won).length, all = done === FRONT_ORDER.length;
        const nx = FRONT_ORDER[FRONT_ORDER.indexOf(st.front) + 1];
        box.className = 'box wide';
        const mUrl = sc.medal ? sprites.url('madalya', 1.6) : '';
        const mapBtn = `<button class="opt" id="again"><strong>${t('end.map')}</strong><span>${t('end.mapSub')}</span></button>`;
        const btns = won
          ? (nx ? `<button class="opt main" data-next="${nx}"><strong>${t('fs.chapter', { n: chapterOf(nx), name: fName(nx) })}</strong><span>${esc(fSub(nx))}</span></button>` : `<button class="opt main" id="tomenu2"><strong>${t('end.done')}</strong><span>${t('end.doneSub')}</span></button>`)
            + `<button class="opt" id="replay"><strong>${t('end.again', { name: fn })}</strong><span>${t('end.againSub')}</span></button>${mapBtn}`
          : `<button class="opt main" id="replay"><strong>${t('end.retry')}</strong><span>${t('fs.chapter', { n: chapterOf(st.front), name: fn })}</span></button>${mapBtn}<button class="opt" id="tomenu2"><strong>${t('fs.menu')}</strong><span>${t('end.menuSub')}</span></button>`;
        const stat = (v: number, k: Key | string) => `<div><b>${v}</b><small>${k}</small></div>`;
        box.innerHTML = `<div class="endhead">${sc.medal ? (mUrl ? `<img class="medal ${sc.medal}" src="${mUrl}" alt="${medalName(sc.medal)}">` : medalSvg(sc.medal)) : ''}<div><h2>${won ? t('end.held', { name: fn }) : F.naval ? t('end.passed') : t('end.hqDown')}</h2>
          <div class="when">${t('end.chap', { n: chapterOf(st.front) })} · ${fn} · ${dateOf(F.start, st.day)} · ${sc.medal ? medalName(sc.medal) : t('end.noMedal')} · <b>${t('end.pts', { n: sc.total })}</b></div></div></div>
          ${won && F.naval ? `<img class="endship" src="${yaraliUrl}" alt="${t('end.shipAlt')}">` : ''}
          <p>${esc(sx(st.endText ?? ''))}</p>
          ${st.flags.tanri ? `<p class="tanrinot">${t('end.tanri')}</p>` : ''}
          ${chart(st)}
          <div class="endgrid">
            <div class="stats">
              ${stat(S.kills, t(F.naval ? 'es.sunk' : 'es.kills'))}${stat(S.lost, t('es.lost'))}
              ${stat(S.trained, t('es.trained'))}${stat(S.built, t('es.built'))}
              ${stat(Math.round(S.gathered.erzak), rName('erzak'))}${stat(Math.round(S.gathered.kereste), rName('kereste'))}
              ${stat(Math.round(S.gathered.cephane), rName('cephane'))}${stat(S.loot, t('es.loot'))}
              ${S.escaped ? stat(S.escaped, t(F.naval ? 'es.passed' : 'es.fled')) : ''}
            </div>
            <table class="score"><tbody>${sc.lines.map(l => `<tr><td>${esc(l.label)}</td><td><bdi dir="ltr">${l.v > 0 ? '+' : ''}${l.v}</bdi></td></tr>`).join('')}<tr class="tot"><td>${t('sc.total')}</td><td>${sc.total}</td></tr></tbody></table>
          </div>
          <div class="epi"><h3>${t('end.hist')}</h3><p>${esc(fEpilogue(st.front))}</p><p class="meta">${t('end.toll')}</p></div>
          <p class="meta">${t('end.prog', { done, total: FRONT_ORDER.length })}${all ? t('end.allHeld') : ''}. ${t('end.thresh')}</p>
          <div class="opts three">${btns}</div>`;
      } else if (key.startsWith('d:story:')) {
        const H = STORIES[st.pending!.slice(6)];
        box.className = 'box story';
        box.innerHTML = `<div class="skick">${t('sty.kick')}</div><h2>${esc(sx(H.title))}</h2><div class="when">${esc(sx(H.when))} · ${esc(fn)}</div>${H.text.map(p => `<p>${esc(sx(p))}</p>`).join('')}
          <p class="ssrc"><span class="tag ${H.kind}">${H.kind === 'belge' ? t('sty.doc') : t('sty.lore')}</span> ${esc(sx(H.src))}</p>
          <div class="opts two"><button class="opt main" data-i="0"><strong>${t('sty.cont')}</strong><span>${t('sty.contSub')}</span></button><button class="opt" data-nostory="1"><strong>${t('sty.off')}</strong><span>${t('sty.offSub')}</span></button></div>`;
        audio.play('letter', .7);
      } else {
        const D = DECISIONS[st.pending!];
        audio.play('phone', .8); // karar: karargâhtan sahra telefonu çalar
        const por = sprites.url('portre', 1.4);
        box.innerHTML = `<div class="dec">${por ? `<figure><img src="${por}" alt=""><figcaption>${t('dec.staff')}</figcaption></figure>` : ''}<div><h2>${esc(sx(D.title))}</h2><div class="when">${fn} · ${dateOf(F.start, st.day)}</div><p>${esc(sx(D.text))}</p></div></div>
          <div class="opts">${D.opts.map((o, i) => `<button class="opt" data-i="${i}"><strong>${esc(sx(o.label))}</strong><span>${esc(sx(o.desc))}</span></button>`).join('')}</div>`;
      }
    }
    if (key.startsWith('d:') && !key.startsWith('d:story:')) box.querySelectorAll<HTMLButtonElement>('.opt').forEach(b => { const o = DECISIONS[st.pending!].opts[+b.dataset.i!]; b.disabled = !canPay(st, o.cost); });
  }
}
