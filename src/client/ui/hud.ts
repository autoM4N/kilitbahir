import { CFG, FRONTS, M, SOLDIER, atLimit, holdsHill, buildableFor, RES_NAME, TS, actor, bById, bSide, hungry, mineB, mineU, resOf, canPay, damaged, isNight, rainAt, reachable, repairLeft, nById, popCap, popUsed, type BuildingKind, type NodeKind, type OurUnitKind, type ResKind, type Unit } from '../../sim';
import { dateOf, esc, rumiOf, type ClientState } from '../state';
import { bDesc, bName, bShort, fName, heroAb, heroAbT, heroName, logText, nDesc, nName, rName, sx, t, uDesc, uName } from '../names';
import type { OurUnitDef } from '../../sim/config';
import { icon } from './icons';
import { audio } from '../audio';

/** Kendi sesi olmayan uyarı telgrafları gelince sahra telefonu çalar (açlık, tamir durdu, topçunun cephanesi bitti). */
const PHONE_MSG = new Set(['ac', 'tamirDurdu', 'topcuCephane']);
import { kuleLv, kuleNext, kuleSight, tabyaLv, tabyaNext, tabyaRange } from '../../sim/naval';
import { abilityWait, heroBlock, heroOf, unitCost } from '../../sim/hero';
import { portrait } from './portrait';
import { reconWait } from '../../sim/air';

/** Gözcü kulesinin seviye adı. */
const kuleName = (n: number) => t(n >= 3 ? 'kule.lv3' : n === 2 ? 'kule.lv2' : 'kule.lv1');
/** Kulenin n. seviyesinin tabyalara etkisi (yalnızca Boğaz cephesinde anlamlı). */
const kuleBonus = (n: number) => { const L = CFG.KULE_LV, h = L.hit[n - 1], r = L.range[n - 1]; return [h ? t('kule.hitT', { n: Math.round(h * 100) }) : '', r > 1 ? t('kule.rangeT', { n: Math.round((r - 1) * 100) }) : ''].filter(Boolean).join(' '); };

const $ = (id: string) => document.getElementById(id)!;
/** Ana giriş parmak mı (telefon, tablet). CSS’teki dokunmatik düğmelerle aynı koşul. */
const TOUCH = matchMedia('(pointer: coarse)');
/** Dokunmatik yazılar mı gösterilsin: parmaklı cihaz ya da mobil arayüz açık. */
const touchUI = () => TOUCH.matches || document.body.classList.contains('mob');
/** Kısayol tuşları (fiziksel tuş, Q klavye). İşçi seçiliyken inşa, eğitim binası seçiliyken eğitim. WASD, Q, H, M, F boş bırakıldı. */
export const BUILD_KEY: Partial<Record<BuildingKind, string>> = { cadir: 'c', sihhiye: 'u', tarla: 't', dalyan: 'y', depo: 'p', kisla: 'k', ahir: 'r', siper: 'v', topcu: 'b', siginak: 'n', kule: 'l', tabya: 'b', isildak: 'i', tayyare: 'j' };
/** Süngü tak: piyade seçiliyken. */
export const BAYONET_KEY = 'g';
export const TRAIN_KEY: Record<OurUnitKind, string> = { isci: 'i', kagni: 'k', piyade: 'p', mg: 't', sipahi: 'v', nusret: '', bombaci: 'o', keskin: 'e', komutan: 'j' };
/** Nusret seçiliyken mayın dök. */
export const MINE_KEY = 'n';
/** Kahraman seçiliyken emrini ver. */
export const ABILITY_KEY = 'x';
export const REPAIR_KEY = 'r'; // bina seçiliyken: tamir et
/** Kısayol rozeti: butonun sağ üst köşesinde. */
const kb = (k?: string) => k ? `<kbd class="hk">${k.toUpperCase()}</kbd>` : '';
/** Maliyet: kaynak ikonu + miktar (ikon yoksa yazıyla). Ekran okuyucu ikonun alt metnini okur. */
const costTxt = (c?: Partial<Record<ResKind, number>>) => Object.entries(c ?? {}).map(([k, v]) => {
  const ic = icon.res(k as ResKind, 'ri', rName(k as ResKind));
  return `<i class="cost">${ic ? `${ic}${v}` : `${v} ${rName(k as ResKind)}`}</i>`;
}).join(' ');

export class Hud {
  private sigS = ''; private sigC = ''; private logN = -1; private last = 0;
  constructor(private cs: ClientState) {}
  update(now: number, force = false) {
    if (!force && now - this.last < 150) return; this.last = now;
    const cs = this.cs, st = cs.st, F = FRONTS[st.front], A = actor(st, cs.me); // A: emir verdiğimiz birliklerin sahibi
    const toLanding = F.landingDay - st.day;
    $('date').innerHTML = `<b title="${t('date.rumiT')}">${dateOf(F.start, st.day)}<small class="rumi"> · ${rumiOf(F.start, st.day)}</small></b>${isNight(st) ? ` · <span class="night">${t('date.night')}</span>` : ''}${((r) => r > .7 ? ` · <span class="rain">${t('date.storm')}</span>` : r > .05 ? ` · <span class="rain">${t('date.rain')}</span>` : '')(rainAt(st, st.t))}${F.naval ? ` · <span class="${st.passed ? 'hungry' : ''}">${t('date.passed', { n: st.passed, max: F.naval.passLimit })}</span> · ${t('date.mines', { n: st.mines.length })}` : ''}${hungry(st, A) ? ` · <span class="hungry">${t('date.hungry')}</span>` : ''} · ${esc(fName(st.front))}${st.mode ? '' : ` · ${toLanding > 0 ? t('date.toLanding', { n: toLanding }) : t('date.battleDay', { n: st.day - F.landingDay + 1 })}`}`;
    if (document.body.classList.contains('mob')) { // mobil: gece/gündüz şeridi yok, yerine kısa yazı
      const rain = rainAt(st, st.t);
      $('date').innerHTML = `<b>${dateOf(F.start, st.day)}</b> · ${isNight(st) ? `<span class="night">${t('date.nightM')}</span>` : `<span class="day">${t('date.dayM')}</span>`}${rain > .05 ? ` · <span class="rain">${t('date.rain')}</span>` : ''}${F.naval ? ` · ${t('date.shipsM', { n: st.passed, max: F.naval.passLimit })}` : ''}${hungry(st, A) ? ` · <span class="hungry">${t('date.hungry')}</span>` : ''}${toLanding > 0 && !st.mode ? ` · ${t('date.toLanding', { n: toLanding })}` : ''}`;
    }
    const res = resOf(st, A), isHungry = hungry(st, A);
    for (const r of ['erzak', 'kereste', 'cephane'] as const) $('r-' + r).textContent = String(Math.floor(res[r]));
    // günlük tayın: her şafakta askerlere dağıtılan erzak (işçi ve kağnı yemez)
    {
      let eaters = 0; for (const u of st.units) if (mineU(st, cs.me, u) && (u.k === 'piyade' || u.k === 'mg' || u.k === 'sipahi')) eaters++;
      const need = Math.ceil(eaters * CFG.RATION), el = $('r-tayin'), days = need ? Math.floor(res.erzak / need) : Infinity;
      el.textContent = need ? t('ration.perDay', { n: need }) : '';
      el.className = 'tayin' + (!need ? '' : isHungry || days < 1 ? ' bad' : days < 4 ? ' warn' : '');
      el.parentElement!.title = need
        ? t('ration.t', { eaters, need, left: days < 1 ? t('ration.short') : t('ration.days', { n: days }) })
        : t('ration.none');
    }
    const pu = popUsed(st, A), pc = popCap(st, A); $('r-pop').textContent = `${pu}/${pc}`; $('r-pop').classList.toggle('full', pu >= pc);
    { // askerlerin ortalama morali (işçi ve kağnı sayılmaz)
      let sum = 0, n = 0; for (const u of st.units) if (mineU(st, cs.me, u) && SOLDIER(u)) { sum += u.mor; n++; }
      const m = n ? Math.round(sum / n) : -1, el = $('r-mor');
      el.textContent = m < 0 ? '–' : String(m); el.className = m < 0 ? '' : m < CFG.MOR_BREAK ? 'full' : m < 50 ? 'warn' : m >= 85 ? 'high' : '';
      $('r-morbox').title = m < 0 ? t('res.mor.t') : `${t('res.mor.t')}: ${moraleWord(m)}`;
    }
    for (const id of [...cs.sel]) if (!st.uIdx.has(id)) cs.sel.delete(id);
    if (cs.selB && !bById(st, cs.selB)) cs.selB = 0;
    if (cs.selN && !nById(st, cs.selN)) cs.selN = 0;
    const us = [...cs.sel].map(id => st.uIdx.get(id)).filter((u): u is Unit => !!u && mineU(st, cs.me, u));
    const b = cs.selB ? bById(st, cs.selB) : undefined, n = cs.selN ? nById(st, cs.selN) : undefined;
    const play = st.status === 'play' && !st.pending, tap = touchUI();
    // seçim paneli
    let s = '';
    if (b) {
      const D = CFG.B[b.k];
      s = `${icon.building(b.k, 'selico')}<h3>${bName(b.k)}</h3><div class="sub">${b.done ? bDesc(b.k) : t('sel.building', { n: Math.floor(b.prog / D.time * 100) })}</div>
        <div class="bar"><i style="width:${b.hp / D.hp * 100}%"></i></div><div class="sub">${t('sel.hp', { hp: Math.ceil(b.hp), max: D.hp })}${D.trains && !tap ? t('sel.rallyHint') : ''}</div>
        ${b.k === 'tabya' && b.done ? `<div class="kv"><span>${t('sel.level')}</span><b>${'★'.repeat(tabyaLv(b))}${'☆'.repeat(3 - tabyaLv(b))} ${tabyaLv(b)} / 3</b></div><div class="kv"><span>${t('sel.rangeDmg')}</span><b>${t('sel.rangeDmgV', { r: Math.round(tabyaRange(b) / TS), d: CFG.TABYA_LV.dmg[tabyaLv(b) - 1] })}</b></div><div class="kv"><span>${t('sel.sunk')}</span><b>${b.xp ?? 0}${tabyaLv(b) < 3 ? t('sel.sunkNext', { n: CFG.TABYA_LV.xp[tabyaLv(b)] }) : ''}</b></div>` : ''}
        ${b.k === 'kule' && b.done ? `<div class="kv"><span>${t('sel.level')}</span><b>${'★'.repeat(kuleLv(b))}${'☆'.repeat(3 - kuleLv(b))} ${kuleName(kuleLv(b))}</b></div><div class="kv"><span>${t('sel.sight')}</span><b>${t('sel.sightV', { n: kuleSight(b) })}</b></div>${F.naval && kuleLv(b) > 1 ? `<div class="sub">${kuleBonus(kuleLv(b))}</div>` : ''}` : ''}
        ${b.q.length ? `<div class="queue">${b.q.map((it, i) => `<span>${icon.unit(it.k, 'qi')}${uName(it.k)}${i ? '' : `<b style="width:${it.p / CFG.U[it.k].time * 100}%"></b>`}</span>`).join('')}</div>` : ''}`;
    } else if (n) {
      const workers = st.units.filter(u => mineU(st, cs.me, u) && u.k === 'isci' && u.node === n.id && (u.s === 'gather' || u.s === 'return')).length;
      const inf = n.max > 1e8;
      s = `${n.kind === 'tarla' ? icon.building('tarla', 'selico') : icon.node(n.kind, 'selico')}<h3>${nName(n.kind)}</h3><div class="sub">${nDesc(n.kind)}</div>
        <div class="kv"><span>${t('sel.res')}</span><b>${icon.res(n.res, 'ri')}${rName(n.res)}</b></div>
        <div class="kv"><span>${t('sel.left')}</span><b>${inf ? t('sel.endless') : `${Math.ceil(n.amt)} / ${n.max}`}</b></div>
        ${inf ? '' : `<div class="bar res-${n.res}"><i style="width:${n.amt / n.max * 100}%"></i></div><div class="kv"><span>${t('sel.gathered')}</span><b>${n.max - Math.ceil(n.amt)} (%${Math.round((1 - n.amt / n.max) * 100)})</b></div>`}
        <div class="kv"><span>${t('sel.workers')}</span><b>${workers}</b></div>
        <div class="sub" style="margin-top:6px">${tap ? t('sel.nodeTap') : t('sel.nodeClick')}</div>`;
    } else if (us.length === 1) {
      const u = us[0], D: OurUnitDef = CFG.U[u.k as 'isci'], ck = u.ck ? rName(u.ck as ResKind) : '', ST: Record<string, string> = { idle: t('st.idle'), move: t('st.move'), attack: u.bay > st.t ? t('st.bayonet') : t('st.attack'), gather: t('st.gather', { res: ck, n: u.carry, max: D.carry ?? CFG.CARRY }), return: t('st.return', { res: ck }), build: t('st.build') };
      const cover = st.cover[Math.floor(u.y / TS) * st.map.w + Math.floor(u.x / TS)];
      const hid = u.k === 'komutan' ? heroOf(st) : undefined; // kahraman: portre ve adı
      s = `${hid ? portrait(hid, 'selico') : icon.unit(u.k, 'selico')}<h3>${hid ? heroName(hid) : uName(u.k)}</h3><div class="sub">${ST[u.s] ?? ''}${cover ? t('st.cover') : ''}</div><div class="bar"><i style="width:${u.hp / D.hp * 100}%"></i></div>
        ${D.range ? `<div class="kv mor"><span>${t('sel.morale')}</span><b class="${u.mor < CFG.MOR_BREAK ? 'bad' : u.mor < 50 ? 'warn' : ''}">${moraleWord(u.mor)} (${Math.round(u.mor)})</b></div>` : ''}
        <div class="sub">${t('sel.unitHp', { hp: Math.ceil(u.hp), max: D.hp })}${D.range ? t('sel.range', { n: Math.round(D.range / TS) }) + (holdsHill(st, u.side, u.x, u.y) ? t('sel.hill') : '') : ''} · ${uDesc(u.k)}</div>`;
    } else if (us.length) {
      const cnt: Record<string, number> = {}; for (const u of us) cnt[u.k] = (cnt[u.k] || 0) + 1;
      const main = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0] as 'isci';
      s = `${icon.unit(main, 'selico')}<h3>${t('sel.many', { n: us.length })}</h3><div class="chips">${Object.entries(cnt).map(([k, v]) => `<span>${icon.unit(k as 'isci', 'qi')}${uName(k as 'isci')} <b>${v}</b></span>`).join('')}</div>
        <div class="sub" style="margin-top:8px">${tap ? t('sel.manyTap') + (cnt.isci ? t('sel.manyTapG') : '') : t('sel.manyClick') + (cnt.isci ? t('sel.manyClickG') : '')}</div>`;
    } else s = `<h3>${t('sel.none')}</h3><div class="sub">${tap ? t('sel.noneTap') : t('sel.noneClick')}</div>`;
    if (s !== this.sigS) { this.sigS = s; $('selc').innerHTML = s; }
    // komutlar
    let h = '', sub = '';
    const amoveBtn = `<button class="act${cs.amove ? ' on' : ''}" data-amove="1">${t('cmd.amove')}<span>${t('cmd.amoveSub')}</span></button>`;
    // sıhhiye çadırı varsa ve seçilenlerden biri yaralıysa: en yakın çadıra gönder
    const hurt = us.filter(u => u.hp < CFG.U[u.k as 'isci'].hp).length;
    const medBtn = hurt && st.blds.some(x => x.done && CFG.B[x.k].heal && bSide(x) === cs.team) ? `<button class="act" data-medic="1">${icon.building('sihhiye')}${t('cmd.medic')}<span>${t('cmd.medicSub', { n: hurt })}</span></button>` : '';
    const can = (c?: Partial<Record<ResKind, number>>) => play && canPay(st, c, A);
    const ab = b && mineB(st, cs.me, b) ? b : undefined; // emir verilebilen (kendi) bina; başkasınınki yalnızca bilgi gösterir
    if (b && !ab) sub = t('cmd.rivalB');
    // süngü tak: morali yeten piyade en yakın düşmana koşar
    const pi = us.filter(u => u.k === 'piyade'), ready = pi.filter(u => u.mor >= CFG.BAYONET_MOR && u.bay <= st.t).length;
    const hero = us.find(u => u.k === 'komutan'), hid = hero && heroOf(st), wait = abilityWait(st);
    const abBtn = hid ? `<button class="act hero" data-ability="1" ${play && !wait ? '' : 'disabled'} title="${esc(heroAbT(hid))}">${heroAb(hid)}<span>${wait ? t('hero.abWait', { n: Math.ceil(wait / CFG.DAY) }) : t('hero.abReady')}${kb(ABILITY_KEY)}</span></button>` : '';
    const bayBtn = abBtn + (pi.length ? `<button class="act" data-bayonet="1" ${ready && play ? '' : 'disabled'} title="${t('cmd.bayonetT', { n: CFG.BAYONET_MOR })}">${t('cmd.bayonet')}<span>${t('cmd.bayonetSub', { n: ready, all: pi.length })}${kb(BAYONET_KEY)}</span></button>` : '');
    if (ab && ab.done && CFG.B[ab.k].trains) { const b = ab;
      sub = pu >= pc ? t('cmd.popFull') : tap ? t('cmd.train') : t('cmd.trainRally');
      if (!tap) sub += t('cmd.trainShift');
      h = CFG.B[b.k].trains!.map(k => {
        if (k !== 'komutan') return `<button class="act" data-train="${k}" ${can(CFG.U[k].cost) && b.q.length < 5 ? '' : 'disabled'} title="${esc(uDesc(k))}">${icon.unit(k)}${uName(k)}<span>${costTxt(CFG.U[k].cost)}${kb(TRAIN_KEY[k])}</span></button>`;
        const hid = heroOf(st), blk = heroBlock(st); if (!hid) return ''; // kahraman: hikâyede, cephenin komutanı
        const c = unitCost(st, k), why = blk?.why === 'busy' ? t('hero.busy') : blk?.why === 'wait' ? t('hero.wait', { n: blk.days! }) : costTxt(c);
        return `<button class="act hero" data-train="${k}" ${!blk && can(c) && b.q.length < 5 ? '' : 'disabled'} title="${esc(uDesc(k) + ' ' + heroAbT(hid))}">${portrait(hid, 'ico')}${heroName(hid)}<span>${why}${kb(TRAIN_KEY[k])}</span></button>`;
      }).join('')
        + (b.q.length ? `<button class="act alt" data-cancel="1">${t('cmd.dequeue')}<span>${t('cmd.dequeueSub')}</span></button>` : '')
        + (tap ? `<button class="act alt${cs.rallying ? ' on' : ''}" data-rally="1">${t('cmd.rally')}<span>${cs.rallying ? t('cmd.rallyOn') : t('cmd.rallySub')}</span></button>` : '');
    }
    if (ab && ab.k === 'tabya' && ab.done) { const b = ab; // seviye yükselt: menzil ve hasar artar
      const nx = tabyaNext(b);
      h += nx ? `<button class="act" data-upgrade="1" ${play && can(nx) ? '' : 'disabled'} title="${t('cmd.upgradeT', { r: Math.round(CFG.TABYA_LV.range[tabyaLv(b)] / TS), d: CFG.TABYA_LV.dmg[tabyaLv(b)], x: CFG.TABYA_LV.xp[tabyaLv(b)] })}">${t('cmd.upgrade', { n: tabyaLv(b) + 1 })}<span>${costTxt(nx)}</span></button>` : '';
    }
    if (ab && ab.k === 'kule' && ab.done) { const b = ab, nx = kuleNext(b), n = kuleLv(b) + 1; // rasat istasyonu, sonra telemetre ve telgraf
      const tip = t('cmd.kuleUpT', { n: CFG.KULE_LV.sight[n - 1] }) + (F.naval && nx ? ' ' + kuleBonus(n) : '');
      h += nx ? `<button class="act" data-upgrade="1" ${play && can(nx) ? '' : 'disabled'} title="${esc(tip)}">${t('cmd.kuleUp', { name: kuleName(n) })}<span>${costTxt(nx)}</span></button>` : '';
    }
    if (ab && ab.k === 'tayyare' && ab.done) { // keşif uçuşu: hedefe tıklanınca kalkar
      const R = CFG.RECON, w = reconWait(st), busy = !!st.sorties?.length;
      h += `<button class="act${cs.recon ? ' on' : ''}" data-recon="1" ${play && !w && !busy && can(R.cost) ? '' : 'disabled'} title="${esc(t('cmd.reconT', { s: Math.round(R.keep * CFG.TICK_MS / 1000), d: R.cd }))}">${t('cmd.recon')}<span>${busy ? t('cmd.reconAir') : w ? t('hero.abWait', { n: Math.ceil(w / CFG.DAY) }) : costTxt(R.cost)}${kb(ABILITY_KEY)}</span></button>`;
    }
    if (ab && damaged(ab)) { const b = ab; // tamir: en yakın işçiler gider, harcanan can oranında malzeme gider
      const D = CFG.B[b.k], ok = play && st.units.some(u => mineU(st, cs.me, u) && u.k === 'isci') && reachable(st, b);
      h = `<button class="act" data-repair="1" ${ok ? '' : 'disabled'} title="${t('cmd.repairT')}">${t('cmd.repair')}<span>${t('cmd.repairSub', { hp: Math.round(b.hp), max: D.hp, cost: costTxt(repairLeft(b)) })}${kb(REPAIR_KEY)}</span></button>` + h;
    }
    if (ab && ab.k !== 'karargah') { const b = ab;
      if (!sub) sub = b.done ? (damaged(b) ? t('cmd.damaged') : t('cmd.bld')) : t('cmd.site');
      const D = CFG.B[b.k], back = b.done ? t('cmd.halfBack') : t('cmd.allBack');
      h += cs.confirmDemolish === b.id
        ? `<button class="act red" data-demolish="${b.id}">${t('cmd.sure')}<span>${back} · Del</span></button><button class="act alt" data-nodemolish="1">${t('cmd.no')}</button>`
        : `<button class="act alt" data-demolish="${b.id}">${b.done ? t('cmd.demolish') : t('cmd.cancelSite')}<span>${back} (${costTxt(Object.fromEntries(Object.entries(D.cost ?? {}).map(([k, v]) => [k, Math.floor(v! * (b.done ? .5 : 1))])))})</span></button>`;
    } else if (b && !ab) {
      // rakibin binası: düğme yok
    } else if (us.some(u => u.k === 'isci')) {
      sub = cs.placing ? (tap ? t('cmd.placeTap') : t('cmd.placeClick')) : t('cmd.build');
      h = buildableFor(st).map(k => { const D = CFG.B[k], nm = bName(k), lim = atLimit(st, k); return `<button class="act${cs.placing === k ? ' on' : ''}" data-build="${k}" title="${esc(nm)}: ${esc(bDesc(k))}" ${can(D.cost) && !lim ? '' : 'disabled'}>${icon.building(k)}<b class="nm">${bShort(k)}</b><span>${lim ? t('cmd.limit', { n: CFG.LIMIT[k]! }) : costTxt(D.cost)}${kb(BUILD_KEY[k])}</span></button>`; }).join('')
        + (us.some(u => u.k !== 'isci') ? amoveBtn : '') + bayBtn + medBtn
        + `<button class="act alt" data-stop="1">${t('cmd.stop')}</button><button class="act alt" data-desel="1">${t('cmd.desel')}</button>`;
    } else if (us.length && us.every(u => u.k === 'nusret')) {
      const night = isNight(st);
      sub = night ? t('cmd.nusretNight', { act: tap ? t('cmd.tap') : t('cmd.rclick') }) : t('cmd.nusretDay');
      h = `<button class="act" data-mine="1" ${play && night && st.res.cephane >= CFG.MINE_COST && st.mines.length < CFG.MINE_MAX ? '' : 'disabled'} title="${t('cmd.mineT')}">${t('cmd.mine')}<span>${t('cmd.mineSub', { n: CFG.MINE_COST, c: st.mines.length, max: CFG.MINE_MAX })}${kb(MINE_KEY)}</span></button>`
        + `<button class="act alt" data-stop="1">${t('cmd.stop')}</button><button class="act alt" data-focus="1">${t('cmd.focus')}</button><button class="act alt" data-desel="1">${t('cmd.desel')}</button>`;
    } else if (us.length) {
      sub = tap ? t('cmd.unit') : t('cmd.unitGroups');
      h = amoveBtn + bayBtn + medBtn + `<button class="act alt" data-stop="1">${t('cmd.stop')}<span>${t('cmd.stopSub')}</span></button><button class="act alt" data-focus="1">${t('cmd.focus')}</button><button class="act alt" data-desel="1">${t('cmd.desel')}</button>`;
    } else if (!h) sub = n ? t('cmd.res') : t('cmd.pick'); // karargâhın eğitim yazısını ezme
    if (h + sub !== this.sigC) { this.sigC = h + sub; $('cmds').innerHTML = h; $('cmdsub').textContent = sub; }
    document.body.classList.toggle('hassel', !!(us.length || b || n));
    ($('mdesel') as HTMLButtonElement).hidden = !(us.length || b || n || cs.placing || cs.amove || cs.rallying || cs.recon);
    $('hint').textContent = tap
      ? (cs.recon ? t('hint.reconTap') : cs.rallying ? t('hint.rallyTap')
        : cs.amove ? t('hint.amoveTap')
        : cs.placing ? t('hint.placeTap', { name: bName(cs.placing) })
        : document.body.classList.contains('mob') ? '' : t('hint.tap'))
      : cs.recon ? t('hint.recon')
      : cs.amove ? t('hint.amove')
      : cs.placing ? t('hint.place', { name: bName(cs.placing) })
      : t('hint.default');
    if (st.log.length !== this.logN || st.log.length === 80) {
      this.logN = st.log.length;
      // yeni telgraflar: sondan geriye, en son görülene kadar (liste 80'de kaydığı için uzunluğa bakılmaz)
      const last = st.log[st.log.length - 1];
      if (this.seenLog && last !== this.seenLog) {
        for (let i = st.log.length - 1; i >= 0 && st.log[i] !== this.seenLog; i--) {
          const l = st.log[i]; if (l.m && PHONE_MSG.has(l.m) && (l.p === undefined || l.p === cs.me || l.p === A)) { audio.play('phone', .5); break; }
        }
      }
      this.seenLog = last ?? null;
      $('log').innerHTML = st.log.filter(l => l.p === undefined || l.p === cs.me || l.p === A).slice(-40).reverse().map(l => l.kind === 'letter'
        ? `<p class="letter"><time>${dateOf(F.start, l.day, true)}</time><b>✉ ${esc(l.from ? sx(l.from) : t('log.letter'))}</b>${esc(logText(l))}${l.from === M.ateskesGunu ? '' : `<em>${t('log.letterNote')}</em>`}</p>`
        : `<p class="${l.kind}"><time>${dateOf(F.start, l.day, true)}</time>${l.from ? `<b class="tel">${esc(sx(l.from))}:</b> ` : ''}${esc(logText(l))}</p>`).join('');
    }
  }
  private seenLog: { day: number } | null = null;
  reset() { this.sigS = this.sigC = ''; this.logN = -1; this.seenLog = null; }
}
function moraleWord(m: number) { return t(m >= 85 ? 'mor.high' : m >= 60 ? 'mor.good' : m >= 40 ? 'mor.shaken' : m >= CFG.MOR_BREAK ? 'mor.broken' : 'mor.routed'); }
