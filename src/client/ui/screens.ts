import { CFG, DECISIONS, FRONTS, FRONT_ORDER, STORIES, canPay, hq, type FrontId, type GameState, type Zorluk } from '../../sim';
import { audio } from '../audio';
import { sprites } from '../render/sprites';
import { dateOf, esc } from '../state';

const $ = (id: string) => document.getElementById(id)!;

// ---------- Cepheden hikâyeler: açık/kapalı (tarayıcıda saklanır) ----------
const STORY_KEY = 'c1915-hikaye';
export const storiesOn = () => { try { return localStorage.getItem(STORY_KEY) !== '0'; } catch { return true; } };
export const setStoriesOn = (on: boolean) => { try { localStorage.setItem(STORY_KEY, on ? '1' : '0'); } catch { /* yok */ } };

// ---------- Puan, madalya ve harekât ilerlemesi ----------
export type Medal = 'altin' | 'gumus' | 'bronz';
const MEDAL: Record<Medal, { name: string; col: string }> = {
  altin: { name: 'Altın İmtiyaz Madalyası', col: '#d4a72c' },
  gumus: { name: 'Gümüş Liyakat Madalyası', col: '#b8bcc2' },
  bronz: { name: 'Harp Madalyası', col: '#b0703a' },
};
export interface ScoreLine { label: string; v: number }
export function scoreOf(st: GameState) {
  const S = st.stats, H = hq(st), won = st.status === 'won', F = FRONTS[st.front];
  const lines: ScoreLine[] = [];
  if (won) lines.push({ label: 'Cephe tutuldu', v: 1000 });
  else lines.push({ label: `Dayanılan gün (${st.day} / ${F.endDay})`, v: Math.round(st.day / F.endDay * 600) });
  if (F.naval) { // 18 Mart: batırılan ve geçen gemiler
    lines.push({ label: `Batırılan gemi (${S.kills} × 40)`, v: S.kills * 40 });
    lines.push({ label: `Dar boğazı geçen gemi (${st.passed} × 150)`, v: -st.passed * 150 });
  } else lines.push({ label: `Etkisiz düşman (${S.kills} × 4)`, v: S.kills * 4 });
  lines.push({ label: `Kaybedilen birim (${S.lost} × 3)`, v: -S.lost * 3 });
  lines.push({ label: `Düşman ateşiyle yıkılan bina (${S.bldLost} × 25)`, v: -S.bldLost * 25 });
  if (H && won) lines.push({ label: `Karargâhın durumu (%${Math.round(H.hp / CFG.B.karargah.hp * 100)})`, v: Math.round(H.hp / CFG.B.karargah.hp * 300) });
  const g = S.gathered.erzak + S.gathered.kereste + S.gathered.cephane;
  lines.push({ label: `Toplanan kaynak (${Math.round(g)} / 50)`, v: Math.round(g / 50) });
  if (S.loot) lines.push({ label: `Ele geçirilen ganimet (${S.loot} / 2)`, v: Math.round(S.loot / 2) });
  const sub = lines.reduce((a, l) => a + l.v, 0), zm = CFG.ZOR.score[st.zor ?? 1];
  if (zm !== 1) lines.push({ label: `Zorluk: ${CFG.ZOR.ad[st.zor ?? 1]} (×${String(zm).replace('.', ',')})`, v: Math.round(sub * (zm - 1)) });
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
const medalSvg = (m: Medal, sz = 44) => `<svg width="${sz}" height="${sz * 1.35}" viewBox="0 0 40 54" aria-hidden="true"><path d="M12 0h16l-4 18h-8z" fill="#c8102e"/><path d="M16 0h8l-2 18h-4z" fill="#efe2c0"/><circle cx="20" cy="34" r="15" fill="${MEDAL[m].col}" stroke="#5a4520" stroke-width="2"/><path d="M20 23l3 7h7l-6 4 2 7-6-4-6 4 2-7-6-4h7z" fill="#fff8" /></svg>`;
function chart(st: GameState) {
  const H = st.hist; if (H.length < 3) return '';
  const W = 520, Hh = 150, max = Math.max(10, ...H.map(h => Math.max(h.army + h.workers, h.enemy)));
  const X = (i: number) => (i / (H.length - 1)) * (W - 30) + 26, Y = (v: number) => Hh - 18 - (v / max) * (Hh - 30);
  const line = (k: 'army' | 'enemy' | 'workers', col: string, dash = '') => `<polyline fill="none" stroke="${col}" stroke-width="2.2" ${dash ? `stroke-dasharray="${dash}"` : ''} points="${H.map((h, i) => `${X(i).toFixed(1)},${Y(h[k]).toFixed(1)}`).join(' ')}"/>`;
  const F = FRONTS[st.front], land = H.findIndex(h => h.d >= F.landingDay);
  const ticks = [0, Math.floor(H.length / 2), H.length - 1].map((i, k) => `<text x="${X(i)}" y="${Hh - 3}" text-anchor="${['start', 'middle', 'end'][k]}">${dateOf(F.start, H[i].d, true)}</text>`).join('');
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Gün gün asker, işçi ve düşman sayısı">
    <line x1="26" x2="${W - 4}" y1="${Hh - 18}" y2="${Hh - 18}" class="ax"/><text x="22" y="${Y(max) + 4}" text-anchor="end">${max}</text><text x="22" y="${Hh - 18}" text-anchor="end">0</text>
    ${land > 0 ? `<line x1="${X(land)}" x2="${X(land)}" y1="8" y2="${Hh - 18}" class="mk"/><text x="${X(land) + 4}" y="16">ilk çıkarma</text>` : ''}
    ${line('workers', '#b08a4a', '4 4')}${line('enemy', '#c8102e')}${line('army', '#4f5d2c')}${ticks}</svg>
    <figcaption><span style="--c:#4f5d2c">Asker</span><span style="--c:#b08a4a">İşçi</span><span style="--c:#c8102e">Haritadaki düşman</span></figcaption></figure>`;
}


/** Boğaz’ın genel haritası: cephe seçimi için şematik SVG. */
const OVERVIEW_PINS: Record<FrontId, [number, number]> = { anafartalar: [118, 98], ariburnu: [112, 160], seddulbahir: [162, 262], bogaz: [222, 208], duello: [196, 196] }; // düello seçim haritasında gösterilmez (FRONT_ORDER’da yok)
function overviewSvg(sel: FrontId, prog: Progress) {
  const route = `<polyline class="route" points="${FRONT_ORDER.map(id => OVERVIEW_PINS[id].join(",")).join(" ")}"/>`;
  const pins = FRONT_ORDER.map((id, i) => {
    const [x, y] = OVERVIEW_PINS[id], on = id === sel, open = unlocked(prog, id), won = !!prog[id]?.won;
    return `<g class="pin${on ? ' on' : ''}${open ? '' : ' lock'}${won ? ' won' : ''}" data-front="${id}" ${open ? 'tabindex="0" role="button"' : ''} aria-label="${i + 1}. ${FRONTS[id].name}">
      <circle cx="${x}" cy="${y}" r="${on ? 13 : 10}"/><text x="${x}" y="${y + 4.5}" class="num" text-anchor="middle">${i + 1}</text>
      <text x="${x - 18}" y="${y + 4}" text-anchor="end">${FRONTS[id].name}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 400 300" class="ov" role="img" aria-label="Çanakkale Boğazı ve Gelibolu Yarımadası genel haritası">
    <rect width="400" height="300" class="sea"/>
    <path class="eu" d="M150 0 L400 0 L400 38 L332 66 L292 108 L254 156 L228 188 L203 228 L163 270 L143 266 L148 242 L131 202 L111 168 L116 142 L101 112 L121 96 L109 60 Z"/>
    <path class="asia" d="M400 58 L400 300 L188 300 L214 270 L244 232 L270 196 L310 142 L352 98 Z"/>
    <path class="strait" d="M330 72 L292 112 L256 160 L232 192 L212 228 L176 278" />
    <text x="40" y="210" class="sl">Adalar Denizi</text><text x="40" y="34" class="sl">Saros Körfezi</text>
    <text x="300" y="150" class="sl sm" transform="rotate(-52 300 150)">Çanakkale Boğazı</text>
    <text x="313" y="158" class="sl xs" transform="rotate(-52 313 158)">(Bahr-i Sefid Boğazı)</text>
    <text x="336" y="56" class="ll">Gelibolu</text><text x="256" y="150" class="ll">Eceabat</text><text x="190" y="186" class="ll">Kilitbahir</text>
    <text x="252" y="238" class="ll">Çanakkale</text><text x="330" y="230" class="ll big">Anadolu</text><text x="205" y="70" class="ll big">Gelibolu Yarımadası</text>
    ${route}${pins}</svg>`;
}

/** Harekât sırası: ilk cephe hep açık; sonrakiler bir öncekini tutunca açılır. */
export function unlocked(prog: Progress, id: FrontId) {
  const i = FRONT_ORDER.indexOf(id);
  return i <= 0 || !!prog[id] || !!prog[FRONT_ORDER[i - 1]]?.won;
}
/** Sıradaki cephe: tutulmamış ilk açık cephe (hepsi tutulduysa ilk cephe). */
export function nextFront(prog = loadProgress()): FrontId { return FRONT_ORDER.find(id => !prog[id]?.won && unlocked(prog, id)) ?? FRONT_ORDER[0]; }
export const chapterOf = (id: FrontId) => FRONT_ORDER.indexOf(id) + 1;

const ZOR_KEY = 'kilitbahir.zorluk';
const ZOR_DESC = ['Çıkarmalar küçük, öğrenmek için', 'Dengeli; önerilen', 'Kalabalık ve dayanıklı düşman'];
/** Son seçilen zorluk (yoksa orta). */
export function loadZorluk(): Zorluk { try { const v = localStorage.getItem(ZOR_KEY); return v === '0' ? 0 : v === '2' ? 2 : 1; } catch { return 1; } }

export function showFrontSelect(onStart: (f: FrontId, z: Zorluk) => void, onMenu: () => void, first?: FrontId) {
  const prog = loadProgress();
  let zor = loadZorluk();
  let sel: FrontId = first && unlocked(prog, first) ? first : nextFront(prog);
  const render = () => {
    const F = FRONTS[sel], won = FRONT_ORDER.filter(id => prog[id]?.won).length;
    $('box').className = 'box wide';
    $('box').innerHTML = `<h2>Harekât haritası</h2><div class="when">Çanakkale 1915 · olayların sırasıyla dört bölüm · ${won} / ${FRONT_ORDER.length} cephe tutuldu</div>
      <div class="pick"><div class="ovw">${overviewSvg(sel, prog)}</div>
      <div class="fcards">${FRONT_ORDER.map((id, i) => { const r = prog[id], open = unlocked(prog, id); return `<button class="fc${id === sel ? ' on' : ''}${r?.won ? ' won' : ''}" data-front="${id}" ${open ? '' : 'disabled'}><strong><em>${i + 1}</em>${FRONTS[id].name}${r?.medal ? `<i class="md" style="background:${MEDAL[r.medal].col}" title="${MEDAL[r.medal].name}"></i>` : ''}${open ? '' : '<b class="lock" aria-label="kilitli">kilitli</b>'}</strong><span>${open ? FRONTS[id].sub + (r ? ` · en iyi puan ${r.score}` : '') : `${FRONTS[FRONT_ORDER[i - 1]].name} tutulunca açılır`}</span></button>`; }).join('')}
      <p class="blurb"><b>Bölüm ${chapterOf(sel)}: ${F.name}.</b> ${esc(F.blurb)}</p><p class="meta">Başlangıç: <b>${dateOf(F.start, 0)}</b> · ${F.naval ? 'ilk filo' : 'ilk çıkarmaya'} <b>${F.landingDay} gün</b> · zafer: <b>${dateOf(F.start, F.endDay)}</b></p></div></div>
      <ul class="how"><li><b>Sol tık</b> seç, <b>sürükle</b> çoklu seç, <b>sağ tık</b> yürüt / saldır / topla.</li>
      <li>İşçiler ağaçtan <b>kereste</b>, bostan ve tarladan <b>erzak</b>, Boğaz kıyısındaki iskeleden <b>cephane</b> getirir.</li>
      ${F.naval ? `<li>Kıyıya <b>tabya</b> ve <b>ışıldak</b> kur. <b>Nusret</b> geceleri mayın döker; tek bir zırhlı bile dar boğazı geçerse cephe düşer. Mayına çarpan zırhlı batar.</li>`
        : `<li>Kırmızı kesikli alanlar çıkarma koylarıdır. Bombardıman bölgesi bir gün önceden işaretlenir; <b>sığınak</b> askerlerini korur. <b>Karargâh düşerse kaybedersin.</b></li>`}
      <li>Askerler her gün <b>tayın</b> (erzak) yer; aç kalan asker zayıflar. <b>Moral</b> kayıpla düşer, karargâh, sıhhiye ve siper yakınında toparlanır. Oyun her gün kendiliğinden kaydedilir.</li></ul>
      <p class="keys">Kısayollar: <kbd>WASD</kbd> kamera · <kbd>Boşluk</kbd> durdur · <kbd>.</kbd> boştaki işçi · <kbd>Q</kbd> tüm askerler · <kbd>H</kbd> karargâh · <kbd>M</kbd> ses · <kbd>F</kbd> hücumla ilerle · <kbd>G</kbd> süngü tak${F.naval ? ' · <kbd>N</kbd> Nusret: mayın dök' : ''} · <kbd>Esc</kbd> iptal</p>
      <div class="zor" role="radiogroup" aria-label="Zorluk"><span>Zorluk</span>${CFG.ZOR.ad.map((a, i) => `<button data-zor="${i}" role="radio" aria-checked="${i === zor}" class="${i === zor ? 'on' : ''}"><strong>${a}</strong><small>${ZOR_DESC[i]}</small></button>`).join('')}</div>
      <div class="opts two"><button class="opt" id="tomenu"><strong>Ana menü</strong><span>Giriş ekranına dön</span></button><button class="opt main" id="go"><strong>Bölüm ${chapterOf(sel)}: ${F.name}</strong><span>${prog[sel]?.won ? 'Yeniden oyna' : 'Hazırlığa başla'}</span></button></div>`;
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
    const st = this.getSt(), F = FRONTS[st.front];
    const key = st.pending ? 'd:' + st.pending : (st.status === 'won' || st.status === 'lost') ? 'end' : st.status === 'intro' ? 'intro' : '';
    if (key === 'intro') return; // cephe seçimi ayrı yönetilir
    if (key.startsWith('d:story:') && !storiesOn()) { this.on.decide(0); return; } // hikâyeler kapalı: telgraflara düşer, pencere açılmaz
    const box = $('box');
    if (key !== this.key) {
      this.key = key; $('modal').hidden = !key; if (!key) return; box.className = 'box';
      if (key === 'end') {
        const won = st.status === 'won', sc = scoreOf(st), S = st.stats;
        if (!st.flags.tanri) saveResult(st.front, { medal: sc.medal, score: sc.total, won }); // god modu kullanılan oyun ilerlemeye yazılmaz
        audio.play(won ? 'victory' : 'defeat', .9);
        const prog = loadProgress(), done = FRONT_ORDER.filter(id => prog[id]?.won).length, all = done === FRONT_ORDER.length;
        const nx = FRONT_ORDER[FRONT_ORDER.indexOf(st.front) + 1];
        box.className = 'box wide';
        const mUrl = sc.medal ? sprites.url('madalya', 1.6) : '';
        const btns = won
          ? (nx ? `<button class="opt main" data-next="${nx}"><strong>Bölüm ${chapterOf(nx)}: ${FRONTS[nx].name}</strong><span>${esc(FRONTS[nx].sub)}</span></button>` : `<button class="opt main" id="tomenu2"><strong>Harekât tamamlandı</strong><span>Ana menüye dön</span></button>`)
            + `<button class="opt" id="replay"><strong>${F.name} yeniden</strong><span>Daha yüksek madalya için</span></button><button class="opt" id="again"><strong>Harekât haritası</strong><span>Bölümleri gör</span></button>`
          : `<button class="opt main" id="replay"><strong>Yeniden dene</strong><span>Bölüm ${chapterOf(st.front)}: ${F.name}</span></button><button class="opt" id="again"><strong>Harekât haritası</strong><span>Bölümleri gör</span></button><button class="opt" id="tomenu2"><strong>Ana menü</strong><span>Giriş ekranı</span></button>`;
        box.innerHTML = `<div class="endhead">${sc.medal ? (mUrl ? `<img class="medal ${sc.medal}" src="${mUrl}" alt="${MEDAL[sc.medal].name}">` : medalSvg(sc.medal)) : ''}<div><h2>${won ? `${F.name} tutuldu` : F.naval ? 'Boğaz geçildi' : 'Karargâh düştü'}</h2>
          <div class="when">Bölüm ${chapterOf(st.front)} · ${F.name} · ${dateOf(F.start, st.day)} · ${sc.medal ? MEDAL[sc.medal].name : 'madalya yok'} · <b>${sc.total} puan</b></div></div></div>
          <p>${esc(st.endText ?? '')}</p>
          ${st.flags.tanri ? '<p class="tanrinot">God modu kullanıldı: bu sonuç harekât ilerlemesine ve madalyalara yazılmadı.</p>' : ''}
          ${chart(st)}
          <div class="endgrid">
            <div class="stats">
              <div><b>${S.kills}</b><small>${F.naval ? 'batırılan gemi' : 'etkisiz düşman'}</small></div><div><b>${S.lost}</b><small>kaybedilen birim</small></div>
              <div><b>${S.trained}</b><small>eğitilen birim</small></div><div><b>${S.built}</b><small>kurulan bina</small></div>
              <div><b>${Math.round(S.gathered.erzak)}</b><small>erzak</small></div><div><b>${Math.round(S.gathered.kereste)}</b><small>kereste</small></div>
              <div><b>${Math.round(S.gathered.cephane)}</b><small>cephane</small></div><div><b>${S.loot}</b><small>ganimet</small></div>
              ${S.escaped ? `<div><b>${S.escaped}</b><small>${F.naval ? 'dar boğazı geçen gemi' : 'gemiye kaçan düşman'}</small></div>` : ''}
            </div>
            <table class="score"><tbody>${sc.lines.map(l => `<tr><td>${esc(l.label)}</td><td>${l.v > 0 ? '+' : ''}${l.v}</td></tr>`).join('')}<tr class="tot"><td>Toplam</td><td>${sc.total}</td></tr></tbody></table>
          </div>
          <div class="epi"><h3>Tarihte</h3><p>${esc(F.epilogue)}</p><p class="meta">Çanakkale savaşları iki tarafta da yüz binlerce askerin ölümüne ya da yaralanmasına yol açtı.</p></div>
          <p class="meta">Harekât: ${done} / ${FRONT_ORDER.length} cephe tutuldu${all ? ' · Çanakkale geçilmedi!' : ''}. Madalya eşikleri: gümüş 1400, altın 1900 puan.</p>
          <div class="opts three">${btns}</div>`;
      } else if (key.startsWith('d:story:')) {
        const H = STORIES[st.pending!.slice(6)];
        box.className = 'box story';
        box.innerHTML = `<div class="skick">Cepheden bir hikâye</div><h2>${esc(H.title)}</h2><div class="when">${esc(H.when)} · ${esc(F.name)}</div>${H.text.map(p => `<p>${esc(p)}</p>`).join('')}
          <p class="ssrc"><span class="tag ${H.kind}">${H.kind === 'belge' ? 'Belgelenmiş olay' : 'Anlatılagelen; ayrıntıları tartışmalı'}</span> ${esc(H.src)}</p>
          <div class="opts two"><button class="opt main" data-i="0"><strong>Devam</strong><span>Savaş kaldığı yerden sürer</span></button><button class="opt" data-nostory="1"><strong>Hikâyeleri gösterme</strong><span>Yalnızca telgraflarda başlık görünür. Giriş ekranından yeniden açılır.</span></button></div>`;
        audio.play('letter', .7);
      } else {
        const D = DECISIONS[st.pending!];
        const por = sprites.url('portre', 1.4);
        box.innerHTML = `<div class="dec">${por ? `<figure><img src="${por}" alt=""><figcaption>Kurmay heyeti</figcaption></figure>` : ''}<div><h2>${D.title}</h2><div class="when">${F.name} · ${dateOf(F.start, st.day)}</div><p>${esc(D.text)}</p></div></div>
          <div class="opts">${D.opts.map((o, i) => `<button class="opt" data-i="${i}"><strong>${o.label}</strong><span>${o.desc}</span></button>`).join('')}</div>`;
      }
    }
    if (key.startsWith('d:') && !key.startsWith('d:story:')) box.querySelectorAll<HTMLButtonElement>('.opt').forEach(b => { const o = DECISIONS[st.pending!].opts[+b.dataset.i!]; b.disabled = !canPay(st, o.cost); });
  }
}
