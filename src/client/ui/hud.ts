import { CFG, FRONTS, buildableFor, RES_NAME, TS, bById, bSide, resOf, canPay, damaged, isNight, rainAt, reachable, repairLeft, nById, popCap, popUsed, type BuildingKind, type NodeKind, type OurUnitKind, type ResKind, type Unit } from '../../sim';
import { dateOf, esc, rumiOf, type ClientState } from '../state';
import type { OurUnitDef } from '../../sim/config';
import { icon } from './icons';
import { tabyaLv, tabyaNext, tabyaRange } from '../../sim/naval';

const $ = (id: string) => document.getElementById(id)!;
/** Ana giriş parmak mı (telefon, tablet). CSS’teki dokunmatik düğmelerle aynı koşul. */
const TOUCH = matchMedia('(pointer: coarse)');
/** Dokunmatik yazılar mı gösterilsin: parmaklı cihaz ya da mobil arayüz açık. */
const touchUI = () => TOUCH.matches || document.body.classList.contains('mob');
/** Kısayol tuşları (fiziksel tuş, Q klavye). İşçi seçiliyken inşa, eğitim binası seçiliyken eğitim. WASD, Q, H, M, F boş bırakıldı. */
export const BUILD_KEY: Partial<Record<BuildingKind, string>> = { cadir: 'c', sihhiye: 'u', tarla: 't', dalyan: 'y', depo: 'p', kisla: 'k', ahir: 'r', siper: 'v', topcu: 'b', siginak: 'n', kule: 'l', tabya: 'b', isildak: 'i' };
/** Süngü tak: piyade seçiliyken. */
export const BAYONET_KEY = 'g';
export const TRAIN_KEY: Record<OurUnitKind, string> = { isci: 'i', kagni: 'k', piyade: 'p', mg: 't', sipahi: 'v', nusret: '' };
/** Nusret seçiliyken mayın dök. */
export const MINE_KEY = 'n';
export const REPAIR_KEY = 'r'; // bina seçiliyken: tamir et
/** Kısayol rozeti: butonun sağ üst köşesinde. */
const kb = (k?: string) => k ? `<kbd class="hk">${k.toUpperCase()}</kbd>` : '';
/** Maliyet: kaynak ikonu + miktar (ikon yoksa yazıyla). Ekran okuyucu ikonun alt metnini okur. */
const costTxt = (c?: Partial<Record<ResKind, number>>) => Object.entries(c ?? {}).map(([k, v]) => {
  const ic = icon.res(k as ResKind, 'ri', RES_NAME[k as ResKind]);
  return `<i class="cost">${ic ? `${ic}${v}` : `${v} ${RES_NAME[k as ResKind]}`}</i>`;
}).join(' ');
const NODE_NAME: Record<NodeKind, string> = { tree: 'Ağaç', zeytin: 'Zeytinlik', bogurtlen: 'Böğürtlenlik', koyun: 'Koyun sürüsü', ikmal: 'Cephane ikmal iskelesi', tarla: 'Buğday tarlası', ganimet: 'Terk edilmiş ikmal' };
const NODE_DESC: Record<NodeKind, string> = {
  tree: 'Kesilince kereste verir. Ağaç küçüldükçe azalır.',
  zeytin: 'Yarımadanın yaşlı zeytin ağaçları. Bol ama yavaş toplanan erzak.',
  bogurtlen: 'Gelibolu yamaçlarının yabani böğürtlen çalıları. Askerler dalından toplar; meyvesi ve pekmezi erzak olur.',
  koyun: 'Köylülerin sürüsü. Hızlı toplanır ama çabuk biter.',
  ikmal: 'Boğaz’dan gemiyle gelen cephane burada kağnılara yüklenir. Tükenmez.',
  tarla: 'Ekili buğday tarlası. Tükenince yeniden kurulabilir.',
  ganimet: 'Düşmanın tahliyede kıyıda bıraktığı sandıklar. Hızlı toplanır, cephane verir; oyun sonu puanına eklenir.',
};

export class Hud {
  private sigS = ''; private sigC = ''; private logN = -1; private last = 0;
  constructor(private cs: ClientState) {}
  update(now: number, force = false) {
    if (!force && now - this.last < 150) return; this.last = now;
    const cs = this.cs, st = cs.st, F = FRONTS[st.front];
    const toLanding = F.landingDay - st.day;
    $('date').innerHTML = `<b title="Rumi takvim (dönemin resmî tarihi)">${dateOf(F.start, st.day)}<small class="rumi"> · ${rumiOf(F.start, st.day)}</small></b>${isNight(st) ? ' · <span class="night">gece</span>' : ''}${((r) => r > .7 ? ' · <span class="rain">sağanak</span>' : r > .05 ? ' · <span class="rain">yağmur</span>' : '')(rainAt(st, st.day, (st.t % CFG.DAY) / CFG.DAY))}${F.naval ? ` · <span class="${st.passed ? 'hungry' : ''}">geçen gemi ${st.passed}/${F.naval.passLimit}</span> · mayın ${st.mines.length}` : ''}${st.flags[cs.me ? 'hungry1' : 'hungry'] ? ' · <span class="hungry">aç</span>' : ''} · ${esc(F.name)} · ${toLanding > 0 ? `çıkarmaya ${toLanding} gün` : `${st.day - F.landingDay + 1}. muharebe günü`}`;
    if (document.body.classList.contains('mob')) { // mobil: gece/gündüz şeridi yok, yerine kısa yazı
      const rain = rainAt(st, st.day, (st.t % CFG.DAY) / CFG.DAY);
      $('date').innerHTML = `<b>${dateOf(F.start, st.day)}</b> · ${isNight(st) ? '<span class="night">☾ gece</span>' : '<span class="day">☀ gündüz</span>'}${rain > .05 ? ' · <span class="rain">yağmur</span>' : ''}${F.naval ? ` · gemi ${st.passed}/${F.naval.passLimit}` : ''}${st.flags[cs.me ? 'hungry1' : 'hungry'] ? ' · <span class="hungry">aç</span>' : ''}${toLanding > 0 ? ` · çıkarmaya ${toLanding} gün` : ''}`;
    }
    const res = resOf(st, cs.me), hungry = !!st.flags[cs.me ? 'hungry1' : 'hungry'];
    for (const r of ['erzak', 'kereste', 'cephane'] as const) $('r-' + r).textContent = String(Math.floor(res[r]));
    // günlük tayın: her şafakta askerlere dağıtılan erzak (işçi ve kağnı yemez)
    {
      let eaters = 0; for (const u of st.units) if (u.side === cs.me && (u.k === 'piyade' || u.k === 'mg' || u.k === 'sipahi')) eaters++;
      const need = Math.ceil(eaters * CFG.RATION), el = $('r-tayin'), days = need ? Math.floor(res.erzak / need) : Infinity;
      el.textContent = need ? `−${need}/gün` : '';
      el.className = 'tayin' + (!need ? '' : hungry || days < 1 ? ' bad' : days < 4 ? ' warn' : '');
      el.parentElement!.title = need
        ? `Günlük tayın: ${eaters} asker her şafakta ${need} erzak yer (işçi ve kağnı yemez). Stok ${days < 1 ? 'yarına yetmiyor: askerler aç kalacak!' : `${days} gün yeter.`}`
        : 'Erzak: asker eğitmek ve askerlere günlük tayın için. Henüz tayın yiyen asker yok.';
    }
    const pu = popUsed(st, cs.me), pc = popCap(st, cs.me); $('r-pop').textContent = `${pu}/${pc}`; $('r-pop').classList.toggle('full', pu >= pc);
    for (const id of [...cs.sel]) if (!st.uIdx.has(id)) cs.sel.delete(id);
    if (cs.selB && !bById(st, cs.selB)) cs.selB = 0;
    if (cs.selN && !nById(st, cs.selN)) cs.selN = 0;
    const us = [...cs.sel].map(id => st.uIdx.get(id)).filter((u): u is Unit => !!u && u.side === cs.me);
    const b = cs.selB ? bById(st, cs.selB) : undefined, n = cs.selN ? nById(st, cs.selN) : undefined;
    const play = st.status === 'play' && !st.pending, tap = touchUI();
    // seçim paneli
    let s = '';
    if (b) {
      const D = CFG.B[b.k];
      s = `${icon.building(b.k, 'selico')}<h3>${D.name}</h3><div class="sub">${b.done ? D.desc : 'İnşa ediliyor: %' + Math.floor(b.prog / D.time * 100)}</div>
        <div class="bar"><i style="width:${b.hp / D.hp * 100}%"></i></div><div class="sub">Dayanıklılık ${Math.ceil(b.hp)} / ${D.hp}${D.trains && !tap ? ' · sağ tık: toplanma noktası' : ''}</div>
        ${b.k === 'tabya' && b.done ? `<div class="kv"><span>Seviye</span><b>${'★'.repeat(tabyaLv(b))}${'☆'.repeat(3 - tabyaLv(b))} ${tabyaLv(b)} / 3</b></div><div class="kv"><span>Menzil · hasar</span><b>${Math.round(tabyaRange(b) / TS)} kare · ${CFG.TABYA_LV.dmg[tabyaLv(b) - 1]}</b></div><div class="kv"><span>Batırdığı gemi</span><b>${b.xp ?? 0}${tabyaLv(b) < 3 ? ` (${CFG.TABYA_LV.xp[tabyaLv(b)]} olunca seviye atlar)` : ''}</b></div>` : ''}
        ${b.q.length ? `<div class="queue">${b.q.map((it, i) => `<span>${icon.unit(it.k, 'qi')}${CFG.U[it.k].name}${i ? '' : `<b style="width:${it.p / CFG.U[it.k].time * 100}%"></b>`}</span>`).join('')}</div>` : ''}`;
    } else if (n) {
      const workers = st.units.filter(u => u.side === cs.me && u.k === 'isci' && u.node === n.id && (u.s === 'gather' || u.s === 'return')).length;
      const inf = n.max > 1e8;
      s = `${n.kind === 'tarla' ? icon.building('tarla', 'selico') : icon.node(n.kind, 'selico')}<h3>${NODE_NAME[n.kind]}</h3><div class="sub">${NODE_DESC[n.kind]}</div>
        <div class="kv"><span>Kaynak</span><b>${icon.res(n.res, 'ri')}${RES_NAME[n.res]}</b></div>
        <div class="kv"><span>Kalan</span><b>${inf ? 'tükenmez' : `${Math.ceil(n.amt)} / ${n.max}`}</b></div>
        ${inf ? '' : `<div class="bar res-${n.res}"><i style="width:${n.amt / n.max * 100}%"></i></div><div class="kv"><span>Toplanan</span><b>${n.max - Math.ceil(n.amt)} (%${Math.round((1 - n.amt / n.max) * 100)})</b></div>`}
        <div class="kv"><span>Çalışan işçi</span><b>${workers}</b></div>
        <div class="sub" style="margin-top:6px">İşçi seçip buraya ${tap ? 'dokun' : 'sağ tıkla'}.</div>`;
    } else if (us.length === 1) {
      const u = us[0], D: OurUnitDef = CFG.U[u.k as 'isci'], ST: Record<string, string> = { idle: 'Bekliyor', move: 'İlerliyor', attack: u.bay > st.t ? 'Süngü hücumunda!' : 'Çatışmada', gather: `${u.ck ? RES_NAME[u.ck as ResKind] : ''} topluyor (${u.carry}/${D.carry ?? CFG.CARRY})`, return: `${u.ck ? RES_NAME[u.ck as ResKind] : ''} taşıyor`, build: 'İnşa ediyor' };
      const cover = st.cover[Math.floor(u.y / TS) * st.map.w + Math.floor(u.x / TS)];
      s = `${icon.unit(u.k, 'selico')}<h3>${D.name}</h3><div class="sub">${ST[u.s]}${cover ? ' · siperde, korumalı' : ''}</div><div class="bar"><i style="width:${u.hp / D.hp * 100}%"></i></div>
        ${D.range ? `<div class="kv mor"><span>Moral</span><b class="${u.mor < CFG.MOR_BREAK ? 'bad' : u.mor < 50 ? 'warn' : ''}">${moraleWord(u.mor)} (${Math.round(u.mor)})</b></div>` : ''}
        <div class="sub">Can ${Math.ceil(u.hp)} / ${D.hp}${D.range ? ` · menzil ${Math.round(D.range / TS)} kare${st.map.t[Math.floor(u.y / TS) * st.map.w + Math.floor(u.x / TS)] === 3 ? ' (tepeden +%20)' : ''}` : ''} · ${D.desc}</div>`;
    } else if (us.length) {
      const cnt: Record<string, number> = {}; for (const u of us) cnt[u.k] = (cnt[u.k] || 0) + 1;
      const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0] as 'isci';
      s = `${icon.unit(main, 'selico')}<h3>${us.length} birlik seçili</h3><div class="chips">${Object.entries(cnt).map(([k, v]) => `<span>${icon.unit(k as 'isci', 'qi')}${CFG.U[k as 'isci'].name} <b>${v}</b></span>`).join('')}</div>
        <div class="sub" style="margin-top:8px">${tap ? `Dokun: yürü · düşmana dokun: saldır${cnt.isci ? ' · kaynağa dokun: topla' : ''}` : `Sağ tık: yürü · düşmana sağ tık: saldır${cnt.isci ? ' · kaynağa sağ tık: topla' : ''}`}</div>`;
    } else if (tap) s = `<h3>Seçim yok</h3><div class="sub">Birime dokunarak seç. Çift dokunuş aynı türdeki görünür birimleri seçer. Seçiliyken dokunduğun yer komuttur: yürü, topla, saldır. Haritayı tek parmakla kaydır, iki parmakla yakınlaştır.</div>`;
    else s = `<h3>Seçim yok</h3><div class="sub">Birimleri sürükleyerek ya da tıklayarak seç. Çift tık aynı türdeki görünür birimleri seçer. Ağaç, bostan ve iskeleye tıklayarak kalan miktarı görebilirsin.</div>`;
    if (s !== this.sigS) { this.sigS = s; $('selc').innerHTML = s; }
    // komutlar
    let h = '', sub = '';
    const amoveBtn = `<button class="act${cs.amove ? ' on' : ''}" data-amove="1">Hücumla ilerle<span>F · yolda düşmanla çatışır</span></button>`;
    // sıhhiye çadırı varsa ve seçilenlerden biri yaralıysa: en yakın çadıra gönder
    const hurt = us.filter(u => u.hp < CFG.U[u.k as 'isci'].hp).length;
    const medBtn = hurt && st.blds.some(x => x.done && CFG.B[x.k].heal && bSide(x) === cs.me) ? `<button class="act" data-medic="1">${icon.building('sihhiye')}Sıhhiyeye git<span>${hurt} yaralı</span></button>` : '';
    const can = (c?: Partial<Record<ResKind, number>>) => play && canPay(st, c, cs.me);
    const ab = b && bSide(b) === cs.me ? b : undefined; // emir verilebilen (kendi) bina; rakibinki yalnızca bilgi gösterir
    if (b && !ab) sub = 'Rakibin binası · askerlerin seçiliyken sağ tıkla saldır';
    // süngü tak: morali yeten piyade en yakın düşmana koşar
    const pi = us.filter(u => u.k === 'piyade'), ready = pi.filter(u => u.mor >= CFG.BAYONET_MOR && u.bay <= st.t).length;
    const bayBtn = pi.length ? `<button class="act" data-bayonet="1" ${ready && play ? '' : 'disabled'} title="Morali ${CFG.BAYONET_MOR} üstündeki piyade en yakın düşmana süngüyle koşar; uzaktan koşan ilk darbeyi iki kat vurur. Moral harcar.">Süngü tak!<span>${ready}/${pi.length} hazır${kb(BAYONET_KEY)}</span></button>` : '';
    if (ab && ab.done && CFG.B[ab.k].trains) { const b = ab;
      sub = pu >= pc ? 'Nüfus dolu: çadır kur!' : tap ? 'Eğit' : 'Eğit · sağ tık ile toplanma noktası';
      if (!tap) sub += ' · Shift ile 5 sıraya';
      h = CFG.B[b.k].trains!.map(k => `<button class="act" data-train="${k}" ${can(CFG.U[k].cost) && b.q.length < 5 ? '' : 'disabled'}>${icon.unit(k)}${CFG.U[k].name}<span>${costTxt(CFG.U[k].cost)}${kb(TRAIN_KEY[k])}</span></button>`).join('')
        + (b.q.length ? `<button class="act alt" data-cancel="1">Sıradan çıkar<span>son eklenen, iade</span></button>` : '')
        + (tap ? `<button class="act alt${cs.rallying ? ' on' : ''}" data-rally="1">Toplanma noktası<span>${cs.rallying ? 'haritada bir yere dokun' : 'yeni birlikler oraya gider'}</span></button>` : '');
    }
    if (ab && ab.k === 'tabya' && ab.done) { const b = ab; // seviye yükselt: menzil ve hasar artar
      const nx = tabyaNext(b);
      h += nx ? `<button class="act" data-upgrade="1" ${play && can(nx) ? '' : 'disabled'} title="Menzil ${Math.round(CFG.TABYA_LV.range[tabyaLv(b)] / TS)} kare, hasar ${CFG.TABYA_LV.dmg[tabyaLv(b)]}. Ya da ${CFG.TABYA_LV.xp[tabyaLv(b)]} gemi batırınca kendiliğinden yükselir.">Yükselt: ${tabyaLv(b) + 1}. seviye<span>${costTxt(nx)}</span></button>` : '';
    }
    if (ab && damaged(ab)) { const b = ab; // tamir: en yakın işçiler gider, harcanan can oranında malzeme gider
      const D = CFG.B[b.k], ok = play && st.units.some(u => u.side === cs.me && u.k === 'isci') && reachable(st, b);
      h = `<button class="act" data-repair="1" ${ok ? '' : 'disabled'} title="En yakın 3 işçi gidip onarır. Malzeme onarılan can oranında harcanır; yetmezse tamir durur. İşçi seçiliyken binaya sağ tıklayarak da tamir ettirebilirsin.">Tamir et<span>${Math.round(b.hp)}/${D.hp} can · ${costTxt(repairLeft(b))}${kb(REPAIR_KEY)}</span></button>` + h;
    }
    if (ab && ab.k !== 'karargah') { const b = ab;
      if (!sub) sub = b.done ? (damaged(b) ? 'Hasarlı bina' : 'Bina') : 'İnşaat';
      const D = CFG.B[b.k], back = b.done ? 'yarı malzeme iade' : 'tüm malzeme iade';
      h += cs.confirmDemolish === b.id
        ? `<button class="act red" data-demolish="${b.id}">Emin misin? Yık<span>${back} · Del</span></button><button class="act alt" data-nodemolish="1">Vazgeç</button>`
        : `<button class="act alt" data-demolish="${b.id}">${b.done ? 'Yık' : 'İnşaatı iptal et'}<span>${back} (${costTxt(Object.fromEntries(Object.entries(D.cost ?? {}).map(([k, v]) => [k, Math.floor(v! * (b.done ? .5 : 1))])))})</span></button>`;
    } else if (b && !ab) {
      // rakibin binası: düğme yok
    } else if (us.some(u => u.k === 'isci')) {
      sub = cs.placing ? (tap ? 'Haritaya yerleştir · İptal ile vazgeç' : 'Haritaya yerleştir · Esc veya sağ tık iptal') : 'İnşa et';
      h = buildableFor(st).map(k => { const D = CFG.B[k]; return `<button class="act${cs.placing === k ? ' on' : ''}" data-build="${k}" title="${D.name}: ${D.desc}" ${can(D.cost) ? '' : 'disabled'}>${icon.building(k)}${D.name.length > 9 ? D.name.split(' ')[0] : D.name}<span>${costTxt(D.cost)}${kb(BUILD_KEY[k])}</span></button>`; }).join('')
        + (us.some(u => u.k !== 'isci') ? amoveBtn : '') + bayBtn + medBtn
        + `<button class="act alt" data-stop="1">Dur</button><button class="act alt" data-desel="1">Seçimi bırak</button>`;
    } else if (us.length && us.every(u => u.k === 'nusret')) {
      const night = isNight(st);
      sub = night ? `Nusret · ${tap ? 'dokun' : 'sağ tık'}: denizde yüz · gece: mayın dök` : 'Nusret · gündüz mayın dökülemez, geceyi bekle';
      h = `<button class="act" data-mine="1" ${play && night && st.res.cephane >= CFG.MINE_COST && st.mines.length < CFG.MINE_MAX ? '' : 'disabled'} title="Nusret’in bulunduğu yere mayın döker. Gemiler çarparsa ağır yara alır.">Mayın dök<span>${CFG.MINE_COST} cephane · ${st.mines.length}/${CFG.MINE_MAX}${kb(MINE_KEY)}</span></button>`
        + `<button class="act alt" data-stop="1">Dur</button><button class="act alt" data-focus="1">Kamerayı götür</button><button class="act alt" data-desel="1">Seçimi bırak</button>`;
    } else if (us.length) {
      sub = tap ? 'Birlik' : 'Birlik · Ctrl/Shift+1–9 grup ata';
      h = amoveBtn + bayBtn + medBtn + `<button class="act alt" data-stop="1">Dur<span>olduğu yerde bekle</span></button><button class="act alt" data-focus="1">Kamerayı götür</button><button class="act alt" data-desel="1">Seçimi bırak</button>`;
    } else if (!h) sub = n ? 'Kaynak' : 'Bir birim veya bina seç'; // karargâhın eğitim yazısını ezme
    if (h + sub !== this.sigC) { this.sigC = h + sub; $('cmds').innerHTML = h; $('cmdsub').textContent = sub; }
    document.body.classList.toggle('hassel', !!(us.length || b || n));
    ($('mdesel') as HTMLButtonElement).hidden = !(us.length || b || n || cs.placing || cs.amove || cs.rallying);
    $('hint').textContent = tap
      ? (cs.rallying ? 'Toplanma noktası: haritada bir yere ya da kaynağa dokun · İptal ile vazgeç'
        : cs.amove ? 'Hücumla ilerle: hedef noktaya dokun · İptal ile vazgeç'
        : cs.placing ? `${CFG.B[cs.placing].name}: yere dokun, onaylamak için önizlemeye tekrar dokun · İptal ile vazgeç`
        : document.body.classList.contains('mob') ? '' : 'Dokun: seç · seçiliyken dokun: komut · çift dokun: aynı türü seç · iki parmak: yakınlaştır')
      : cs.amove ? 'Hücumla ilerle: hedef noktaya tıkla · birlik yolda düşmanla çatışıp devam eder · Esc veya sağ tık iptal'
      : cs.placing ? `${CFG.B[cs.placing].name}: yerleştirmek için tıkla · Shift ile birden fazla · Esc iptal`
      : 'Sol tık seç · sağ tık komut · F hücumla ilerle · Ctrl/Shift+1–9 grup ata, 1–9 çağır · WASD kamera';
    if (st.log.length !== this.logN || st.log.length === 80) {
      this.logN = st.log.length;
      $('log').innerHTML = st.log.filter(l => l.p === undefined || l.p === cs.me).slice(-40).reverse().map(l => l.kind === 'letter'
        ? `<p class="letter"><time>${dateOf(F.start, l.day, true)}</time><b>✉ ${esc(l.from ?? 'Mektup')}</b>${esc(l.text)}${l.from === 'Ateşkes günü' ? '' : '<em>temsilî mektup</em>'}</p>`
        : `<p class="${l.kind}"><time>${dateOf(F.start, l.day, true)}</time>${l.from ? `<b class="tel">${esc(l.from)}:</b> ` : ''}${esc(l.text)}</p>`).join('');
    }
  }
  reset() { this.sigS = this.sigC = ''; this.logN = -1; }
}
function moraleWord(m: number) { return m >= 85 ? 'Yüksek' : m >= 60 ? 'İyi' : m >= 40 ? 'Sarsılmış' : m >= CFG.MOR_BREAK ? 'Kırık' : 'Çözülmüş'; }
