import '../style.css';
import { CFG, FRONTS, TS, actor, applyCmd, bRect, buildableFor, createGame, damaged, hq, isNight, mineU, nightLevel, rainAt, loadGame, rebuild, saveGame, step, teamOf, type Command, type CommandBody, type FrontId, type GameState, type Pid, type Zorluk } from '../sim';
import { audio } from './audio';
import { Input, type HoverKind } from './input';
import { Renderer } from './render/world';
import { dateOf, type ClientState } from './state';
import { ABILITY_KEY, BAYONET_KEY, BUILD_KEY, Hud, MINE_KEY, REPAIR_KEY, TRAIN_KEY } from './ui/hud';
import { icon, initIcons, onIconsChanged } from './ui/icons';
import { Timeline } from './ui/timeline';
import { showGuide } from './ui/guide';
import { setupTanri } from './ui/tanri';
import { hideMenu, showMenu, type SaveInfo } from './ui/menu';
import { Modal, loadZorluk, showFrontSelect } from './ui/screens';
import { Online } from './online';
import { FACTION, NATION_NAME, natOf } from './nations';
import { t } from '../i18n';

/** Sağ tık imleçleri (fare altındaki şeye göre). */
const CURSOR: Record<Exclude<HoverKind, '' | 'select'>, string> = {
  "attack": "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2732%27%20height%3D%2732%27%20viewBox%3D%270%200%2032%2032%27%3E%3Ccircle%20cx%3D%2716%27%20cy%3D%2716%27%20r%3D%2710%27%20fill%3D%27none%27%20stroke%3D%27%23000%27%20stroke-width%3D%275%27%20opacity%3D%27.5%27%2F%3E%3Ccircle%20cx%3D%2716%27%20cy%3D%2716%27%20r%3D%2710%27%20fill%3D%27none%27%20stroke%3D%27%23ff3a3a%27%20stroke-width%3D%272.5%27%2F%3E%3Cpath%20d%3D%27M16%201v9M16%2022v9M1%2016h9M22%2016h9%27%20stroke%3D%27%23000%27%20stroke-width%3D%275%27%20opacity%3D%27.5%27%2F%3E%3Cpath%20d%3D%27M16%202v8M16%2022v8M2%2016h8M22%2016h8%27%20stroke%3D%27%23ff3a3a%27%20stroke-width%3D%272.5%27%2F%3E%3Ccircle%20cx%3D%2716%27%20cy%3D%2716%27%20r%3D%272%27%20fill%3D%27%23ff3a3a%27%2F%3E%3C%2Fsvg%3E\") 16 16, crosshair",
  "gather": "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2732%27%20height%3D%2732%27%20viewBox%3D%270%200%2032%2032%27%3E%3Cpath%20d%3D%27M6%2026L20%2012%27%20stroke%3D%27%233a2410%27%20stroke-width%3D%275%27%20stroke-linecap%3D%27round%27%2F%3E%3Cpath%20d%3D%27M6%2026L20%2012%27%20stroke%3D%27%23b07a3a%27%20stroke-width%3D%273%27%20stroke-linecap%3D%27round%27%2F%3E%3Cpath%20d%3D%27M12%206c6-2%2012%200%2016%206l-4%201c-3-4-7-5-11-4z%27%20fill%3D%27%23e8e2d0%27%20stroke%3D%27%23222%27%20stroke-width%3D%271.5%27%2F%3E%3C%2Fsvg%3E\") 6 26, pointer",
  "build": "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2732%27%20height%3D%2732%27%20viewBox%3D%270%200%2032%2032%27%3E%3Cpath%20d%3D%27M7%2027L19%2015%27%20stroke%3D%27%233a2410%27%20stroke-width%3D%275%27%20stroke-linecap%3D%27round%27%2F%3E%3Cpath%20d%3D%27M7%2027L19%2015%27%20stroke%3D%27%23c08a4a%27%20stroke-width%3D%273%27%20stroke-linecap%3D%27round%27%2F%3E%3Crect%20x%3D%2715%27%20y%3D%274%27%20width%3D%2714%27%20height%3D%279%27%20rx%3D%272%27%20transform%3D%27rotate(45%2022%208.5)%27%20fill%3D%27%239aa3ab%27%20stroke%3D%27%23222%27%20stroke-width%3D%271.5%27%2F%3E%3C%2Fsvg%3E\") 7 27, pointer",
  "repair": "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2732%27%20height%3D%2732%27%20viewBox%3D%270%200%2032%2032%27%3E%3Cpath%20d%3D%27M7%2027L19%2015%27%20stroke%3D%27%233a2410%27%20stroke-width%3D%275%27%20stroke-linecap%3D%27round%27%2F%3E%3Cpath%20d%3D%27M7%2027L19%2015%27%20stroke%3D%27%23c08a4a%27%20stroke-width%3D%273%27%20stroke-linecap%3D%27round%27%2F%3E%3Crect%20x%3D%2715%27%20y%3D%274%27%20width%3D%2714%27%20height%3D%279%27%20rx%3D%272%27%20transform%3D%27rotate(45%2022%208.5)%27%20fill%3D%27%239aa3ab%27%20stroke%3D%27%23222%27%20stroke-width%3D%271.5%27%2F%3E%3C%2Fsvg%3E\") 7 27, pointer",
  "heal": "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2732%27%20height%3D%2732%27%20viewBox%3D%270%200%2032%2032%27%3E%3Ccircle%20cx%3D%2716%27%20cy%3D%2716%27%20r%3D%2712%27%20fill%3D%27%23fff%27%20stroke%3D%27%23222%27%20stroke-width%3D%271.5%27%2F%3E%3Cpath%20d%3D%27M20%208a9%209%200%201%200%200%2016a7%207%200%201%201%200-16z%27%20fill%3D%27%23d01c2c%27%2F%3E%3C%2Fsvg%3E\") 16 16, pointer",
  "drop": "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2732%27%20height%3D%2732%27%20viewBox%3D%270%200%2032%2032%27%3E%3Crect%20x%3D%276%27%20y%3D%2711%27%20width%3D%2720%27%20height%3D%2715%27%20rx%3D%272%27%20fill%3D%27%23b0803e%27%20stroke%3D%27%23222%27%20stroke-width%3D%271.5%27%2F%3E%3Cpath%20d%3D%27M16%202v10M11%207l5%205l5-5%27%20stroke%3D%27%23222%27%20stroke-width%3D%273.5%27%20fill%3D%27none%27%2F%3E%3Cpath%20d%3D%27M16%202v10M11%207l5%205l5-5%27%20stroke%3D%27%23ffd34a%27%20stroke-width%3D%272%27%20fill%3D%27none%27%2F%3E%3C%2Fsvg%3E\") 16 26, pointer",
  "rally": "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2732%27%20height%3D%2732%27%20viewBox%3D%270%200%2032%2032%27%3E%3Cpath%20d%3D%27M8%2030V3%27%20stroke%3D%27%23222%27%20stroke-width%3D%273%27%2F%3E%3Cpath%20d%3D%27M9%204h17l-4%206l4%206H9z%27%20fill%3D%27%23d01c2c%27%20stroke%3D%27%23222%27%20stroke-width%3D%271.5%27%2F%3E%3C%2Fsvg%3E\") 8 30, pointer"
};

const $ = (id: string) => document.getElementById(id)!;
const cv = $('cv') as HTMLCanvasElement, ctx = cv.getContext('2d')!;
// mobil arayüz: parmakla kullanılan cihazda kendiliğinden açılır; ?mobil=1 zorla açar, ?mobil=0 kapatır (yalnız düzen değişir, oyun aynı)
{
  const q = new URLSearchParams(location.search).get('mobil');
  document.body.classList.toggle('mob', q === '1' || (q !== '0' && matchMedia('(pointer: coarse)').matches));
}
const MOB = document.body.classList.contains('mob');

const cs: ClientState = { st: createGame('ariburnu', 1), me: 0, team: 0, sel: new Set(), selB: 0, selN: 0, placing: null, confirmDemolish: 0, amove: false, groups: [], speed: 1, paused: false, cam: { x: 0, y: 0, z: 1 }, view: { w: 1, h: 1 } };
let cmds: Command[] = [], acc = 0, last = performance.now(), dpr = 1, started = false;
/** Oyuncunun emri: hikâyede sıradaki tick’e, çevrimiçi düelloda sunucuya gider (sunucudan kare olarak dönünce uygulanır). */
const send = (c: Command) => { if (cs.online) online.issue(c as CommandBody); else cmds.push(c); }; // oyuncu sistem komutu üretmez

const renderer = new Renderer(ctx, cs);
renderer.minimapOn = !MOB; // mobilde küçük harita yok: oynanan alan büyüsün
if (MOB) { // mobil üst şerit: kısa düğme yazıları
  $('tomenu').textContent = '☰'; $('tomenu').setAttribute('aria-label', t('btn.menu'));
  const p = document.querySelector<HTMLButtonElement>('#speed [data-sp="0"]')!; p.textContent = '⏸'; p.setAttribute('aria-label', 'Durdur / devam');
}
const hud = new Hud(cs);
const timeline = new Timeline();
// ikonlar: oyundaki çizimlerden üretilir; atlas yüklenince yenilenir
initIcons(renderer);
function paintResBar() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-ri]')) {
    const h = icon.res(el.dataset.ri as 'erzak', 'ri'); if (!h) continue;
    el.innerHTML = h; el.classList.add('has');
  }
}
paintResBar(); onIconsChanged(() => { paintResBar(); hud.reset(); });
const modal = new Modal(() => cs.st, {
  decide: i => { applyCmd(cs.st, { t: 'decide', i }); audio.play('click'); },
  map: f => chooseFront(f), replay: () => startFront(cs.st.front, cs.st.zor), next: f => chooseFront(f), menu: () => openMenu(),
});
const input = new Input(cv, cs, renderer, send, { pause: () => setSpeed(0), glob, mute: toggleMute, demolish, hotkey });
/** Harf kısayolları: eğitim binası seçiliyse birim eğit (Shift: 5 tane), işçi seçiliyse bina yerleştirme moduna geç. */
function hotkey(k: string, shift: boolean) {
  const st = cs.st, b = cs.selB ? st.blds.find(x => x.id === cs.selB) : undefined;
  if (b) {
    if (k === REPAIR_KEY && damaged(b)) return repair();
    if (k === ABILITY_KEY && b.k === 'tayyare' && b.done) { cs.recon = !cs.recon; cs.placing = null; cs.amove = false; return true; } // keşif uçuşu hedefi
    const uk = b.done ? CFG.B[b.k].trains?.find(u => TRAIN_KEY[u] === k) : undefined; if (!uk) return false;
    for (let i = 0; i < (shift ? 5 : 1); i++) send({ t: 'train', bid: b.id, k: uk }); // sim sıra sınırını ve maliyeti kendi denetler
    audio.play('click', .5); return true;
  }
  if (k === BAYONET_KEY && bayonet()) return true;
  if (k === ABILITY_KEY && ability()) return true;
  if (k === MINE_KEY && mine()) return true;
  const bk = buildableFor(st).find(x => BUILD_KEY[x] === k);
  if (!bk || ![...cs.sel].some(id => st.uIdx.get(id)?.k === 'isci')) return false;
  cs.placing = cs.placing === bk ? null : bk; cs.amove = false; audio.play('click', .5); return true;
}
/** Seçili hasarlı binaya en yakın 3 işçiyi tamire gönder (zaten onu onaranlar hariç). */
function repair() {
  const st = cs.st, b = cs.selB ? st.blds.find(x => x.id === cs.selB) : undefined; if (!b || !damaged(b)) return false;
  const R = bRect(b), cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2;
  const ws = st.units.filter(u => mineU(st, cs.me, u) && u.k === 'isci' && !(u.s === 'repair' && u.bid === b.id))
    .sort((a, c) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(c.x - cx, c.y - cy)).slice(0, 3);
  if (!ws.length) return false;
  send({ t: 'repair', ids: ws.map(u => u.id), bid: b.id }); audio.play('hammer', .6); return true;
}
/** Nusret: bulunduğu yere mayın dök. */
function mine() {
  const ids = [...cs.sel].filter(id => cs.st.uIdx.get(id)?.k === 'nusret'); if (!ids.length) return false;
  send({ t: 'mine', ids }); return true;
}
/** Kahramanın emri (kahraman seçiliyken). */
function ability() {
  if (![...cs.sel].some(id => cs.st.uIdx.get(id)?.k === 'komutan')) return false;
  send({ t: 'ability' }); return true;
}
/** Süngü tak: seçili piyade en yakın düşmana hücum eder. */
function bayonet() {
  const ids = [...cs.sel].filter(id => cs.st.uIdx.get(id)?.k === 'piyade'); if (!ids.length) return false;
  send({ t: 'bayonet', ids }); audio.play('charge', .8); return true;
}
function demolish() { if (!cs.selB) return; if (cs.confirmDemolish === cs.selB) { send({ t: 'demolish', bid: cs.selB }); cs.confirmDemolish = 0; cs.selB = 0; } else cs.confirmDemolish = cs.selB; hud.update(performance.now(), true); }

/** Oyunu istemciye yerleştirir: seçimleri, kuyruğu ve çizim önbelleklerini sıfırlar. */
function setGame(st: GameState, me: Pid = 0, online = false) {
  cs.st = st; cs.me = me; cs.team = teamOf(st, me); cs.online = online; lastSaveDay = st.day;
  if (online) { cs.speed = 1; cs.paused = false; setSpeed(1); }
  cs.sel.clear(); cs.selB = 0; cs.selN = 0; cs.placing = null; cs.amove = false; cs.groups = []; cmds = []; acc = 0;
  renderer.reset(); hud.reset(); modal.reset(); timeline.reset();
}
function startFront(f: FrontId, z: Zorluk = loadZorluk()) {
  setGame(createGame(f, Date.now() & 0x7fffffff, z));
  const H = hq(cs.st)!; const F = FRONTS[f];
  if (!F.beaches.length) { input.centerOn((F.base[0] - 4) * TS, (F.base[1] + 8) * TS); applyCmd(cs.st, { t: 'start' }); started = true; audio.unlock(); audio.play('bugle', .7); return; } // 18 Mart: dar boğaz
  const bx = F.beaches.reduce((s, b) => s + (b.x0 + b.x1) / 2, 0) / F.beaches.length, by = F.beaches.reduce((s, b) => s + (b.y0 + b.y1) / 2, 0) / F.beaches.length;
  if (document.body.classList.contains('mob')) input.centerOn((H.tx + 1.5) * TS, (H.ty + 1.5) * TS); // dar ekranda karargâh kaçmasın
  else input.centerOn(((H.tx + 1.5) * 2 + bx) / 3 * TS, ((H.ty + 1.5) * 2 + by) / 3 * TS);
  applyCmd(cs.st, { t: 'start' }); started = true;
  audio.unlock(); audio.play('bugle', .7);
}
/** Çevrimiçi maç başladı: kendi karargâhımıza bak, hemen oyna. */
function startDuel(st: GameState, me: Pid) {
  setGame(st, me, true);
  const H = hq(st, me); if (H) input.centerOn((H.tx + 1.5) * TS, (H.ty + 1.5) * TS);
  started = true; audio.unlock(); audio.play('bugle', .7);
  const n = natOf(st, me); toast(t('toast.commander', { nation: NATION_NAME(n), faction: FACTION(n), dir: t(cs.team ? 'dir.west' : 'dir.east') }));
}
const online = new Online({ start: startDuel, quit: () => { cs.online = false; started = false; openMenu(); }, note: msg => { toast(msg); audio.play('phone', .5); } }); // takım arkadaşı koptu, döndü, bıraktı: sahra telefonu
function chooseFront(f?: FrontId) { if (started) autosave(); started = false; showFrontSelect(startFront, openMenu, f); }

// ---------- Kayıt ----------
const SAVE_KEY = 'kilitbahir.kayit.v1', PROG_KEY = 'kilitbahir.ilerleme.v1';
let lastSaveDay = -1;
function toast(msg: string) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(+(t.dataset.h || 0)); t.dataset.h = String(setTimeout(() => t.classList.remove('on'), 1800)); }
/** Süren oyunu yerel depoya yazar. Bitmiş oyunun kaydı silinir. */
function writeSave(): boolean {
  const st = cs.st;
  try {
    if (st.status === 'won' || st.status === 'lost') { localStorage.removeItem(SAVE_KEY); return false; }
    if (!started || st.status !== 'play' || cs.online) return false; // düello kaydedilmez
    localStorage.setItem(SAVE_KEY, saveGame(st)); lastSaveDay = st.day; return true;
  } catch { return false; }
}
const autosave = () => { writeSave(); };
function saveInfo(): SaveInfo | null {
  try { const s = localStorage.getItem(SAVE_KEY); if (!s) return null; const o = JSON.parse(s) as { front: FrontId; day: number }; return FRONTS[o.front] ? { front: o.front, date: dateOf(FRONTS[o.front].start, o.day) } : null; } catch { return null; }
}
function continueSave() {
  try { setGame(loadGame(localStorage.getItem(SAVE_KEY) ?? '')); }
  catch { localStorage.removeItem(SAVE_KEY); toast(t('toast.badSave')); openMenu(); return; }
  const H = hq(cs.st); if (H) input.centerOn((H.tx + 1.5) * TS, (H.ty + 1.5) * TS); else input.centerOn(cs.st.map.w / 2 * TS, cs.st.map.h / 2 * TS);
  started = true; audio.unlock(); audio.play('bugle', .5); toast(t('toast.loaded'));
}
function openMenu() {
  autosave(); started = false; $('modal').hidden = true;
  audio.setScene(0, false); audio.setPlanes(0); audio.setRain(0); audio.setWar(.35); audio.setAmbience(.8); // menü: deniz, uzaktan top; yağmur ve uçak sesi susar
  showMenu(saveInfo(), {
    cont: continueSave, campaign: () => chooseFront(), duel: () => online.open(),
    // yeni harekât: kayıt ve ilerleme silinir, menü kapanır, harekât haritası 1. bölümle açılır
    fresh: () => { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(PROG_KEY); } catch { /* yok */ } hideMenu(); chooseFront('bogaz'); },
    mute: toggleMute, muted: () => audio.muted,
    me: () => online.me(), profile: () => online.openProfile(),
  });
}
$('save').addEventListener('click', () => { audio.unlock(); toast(writeSave() ? t('toast.savedAt', { date: dateOf(FRONTS[cs.st.front].start, cs.st.day) }) : t('toast.noSave')); });
$('tomenu').addEventListener('click', () => { audio.play('click', .5); if (cs.online) { online.quit(); return; } if (writeSave()) toast(t('toast.saved')); openMenu(); });
addEventListener('pagehide', autosave);
document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });

function glob(g: string) {
  const st = cs.st;
  if (g === 'hq') { const H = hq(st, actor(st, cs.me)); if (H) { cs.sel.clear(); cs.selN = 0; cs.selB = H.id; input.centerOn((H.tx + 1.5) * TS, (H.ty + 1.5) * TS); } }
  else if (g === 'army') input.select(st.units.filter(u => mineU(st, cs.me, u) && u.k !== 'isci'));
  else if (g === 'idle') {
    const idle = st.units.filter(u => mineU(st, cs.me, u) && u.k === 'isci' && u.s === 'idle'); if (!idle.length) return;
    const cur = [...cs.sel][0], i = (idle.findIndex(u => u.id === cur) + 1) % idle.length; input.select([idle[i]]); input.centerOn(idle[i].x, idle[i].y);
  }
}
const spBtns = [...document.querySelectorAll<HTMLButtonElement>('#speed button')];
function setSpeed(v: number) {
  if (cs.online && v !== 1) { toast(t('toast.onlineSpeed')); v = 1; } // iki oyuncu aynı saatte ilerler
  if (v === 0) cs.paused = !cs.paused; else { cs.speed = v; cs.paused = false; }
  spBtns.forEach(b => { const x = +b.dataset.sp!; b.setAttribute('aria-pressed', String(x === 0 ? cs.paused : (!cs.paused && x === cs.speed))); });
  spBtns[0].textContent = MOB ? (cs.paused ? '▶' : '⏸') : cs.paused ? t('speed.resume') : t('speed.pause');
  $('mspeed').textContent = `${cs.speed}×`;
}
function toggleMute() { audio.unlock(); audio.setMuted(!audio.muted); $('mute').textContent = t(audio.muted ? 'snd.off' : 'snd.on'); $('mute').setAttribute('aria-pressed', String(!audio.muted)); }
$('speed').addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b) setSpeed(+b.dataset.sp!); });
$('mute').addEventListener('click', toggleMute);
// rehber: açıkken oyun durur, kapanınca önceki hâline döner
$('guideb').addEventListener('click', () => { audio.play('click', .5); const was = cs.paused; if (!was) setSpeed(0); showGuide(() => { if (!was && cs.paused) setSpeed(0); }); });
($('vol') as HTMLInputElement).addEventListener('input', e => { audio.unlock(); audio.setVolume(+(e.target as HTMLInputElement).value / 100); });
document.querySelector('.hud')!.addEventListener('click', e => {
  const b = (e.target as Element).closest('button') as HTMLButtonElement | null; if (!b || b.disabled) return;
  audio.unlock(); audio.play('click', .5);
  const d = b.dataset, own = () => [...cs.sel];
  if (d.g) glob(d.g);
  else if (d.log) { const on = document.body.classList.toggle('showlog'); b.setAttribute('aria-pressed', String(on)); if (on) (b.closest('.hud') as HTMLElement).scrollTop = 0; }
  else if (d.amove) { cs.amove = !cs.amove; cs.placing = null; }
  else if (d.bayonet) bayonet();
  else if (d.ability) ability();
  else if (d.recon) { cs.recon = !cs.recon; cs.placing = null; cs.amove = false; }
  else if (d.mine) mine();
  else if (d.medic) input.toMedic();
  else if (d.build) cs.placing = cs.placing === d.build ? null : d.build as typeof cs.placing;
  else if (d.train) for (let i = 0; i < ((e as MouseEvent).shiftKey ? 5 : 1); i++) send({ t: 'train', bid: cs.selB, k: d.train as 'isci' }); // Shift+tık: 5 tane sıraya
  else if (d.cancel) send({ t: 'cancel', bid: cs.selB });
  else if (d.stop) send({ t: 'stop', ids: own() });
  else if (d.desel) { cs.sel.clear(); cs.selB = 0; cs.selN = 0; cs.placing = null; cs.amove = false; cs.rallying = false; }
  else if (d.rally) { cs.rallying = !cs.rallying; cs.placing = null; cs.amove = false; }
  else if (d.repair) repair();
  else if (d.upgrade) send({ t: 'upgrade', bid: cs.selB });
  else if (d.demolish) demolish();
  else if (d.nodemolish) cs.confirmDemolish = 0;
  else if (d.focus) { const u = cs.st.uIdx.get(own()[0]); if (u) input.centerOn(u.x, u.y); }
});

new ResizeObserver(() => {
  const cx = cs.cam.x + cs.view.w / cs.cam.z / 2, cy = cs.cam.y + cs.view.h / cs.cam.z / 2, first = cs.view.w <= 1;
  dpr = Math.min(2, window.devicePixelRatio || 1); cs.view.w = cv.clientWidth; cs.view.h = cv.clientHeight;
  cv.width = Math.round(cs.view.w * dpr); cv.height = Math.round(cs.view.h * dpr);
  if (first) cs.cam.z = document.body.classList.contains('mob') ? .8 : Math.max(.55, Math.min(1.15, cs.view.w / 1050)); // mobilde birimler parmakla seçilebilecek büyüklükte
  input.centerOn(cx, cy);
}).observe(cv);

// mobil ana menü: ses kaynakları (atıf) katlanır yazının arkasında
$('mcred').addEventListener('click', () => { const on = $('mcred').closest('.mpanel')!.classList.toggle('showcred'); $('mcred').setAttribute('aria-expanded', String(on)); });
// mobil hız: her dokunuşta 1× → 2× → 3× → 1×
$('mspeed').addEventListener('click', () => { audio.unlock(); setSpeed(cs.speed % 3 + 1); });
// tam ekran: Android ve masaüstü tarayıcılarında Fullscreen API; iPhone Safari desteklemez, orada "Ana Ekrana Ekle" ile tam ekran açılır
$('mfull').addEventListener('click', async () => {
  audio.unlock();
  const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  try {
    if (d.fullscreenElement || d.webkitFullscreenElement) { if (d.exitFullscreen) await d.exitFullscreen(); else d.webkitExitFullscreen?.(); }
    else if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else toast(t('toast.noFull'));
  } catch { toast(t('toast.fullFail')); }
});
document.addEventListener('fullscreenchange', () => { $('mfull').textContent = document.fullscreenElement ? '✕' : '⛶'; });

// dokunmatik düğmeler: yakınlaştır, uzaklaştır, iptal (Esc ile aynı)
$('tbtns').addEventListener('click', e => {
  const z = (e.target as HTMLElement).closest('button')?.dataset.z; if (!z) return;
  audio.unlock();
  if (z === 'in') input.zoomBy(1.25); else if (z === 'out') input.zoomBy(.8); else input.cancel();
});

// otomatik arayüz testleri için (yalnız geliştirme sunucusunda): ilk işçinin ve karargâhın ekran konumu, kamera
if (import.meta.env.DEV) (window as unknown as { __test: () => unknown }).__test = () => {
  const r = cv.getBoundingClientRect(), { cam } = cs, scr = (x: number, y: number) => ({ x: r.x + (x - cam.x) * cam.z, y: r.y + (y - cam.y) * cam.z });
  const w = cs.st.units.find(u => !u.side && u.k === 'isci'), H = hq(cs.st);
  return { worker: w ? scr(w.x, w.y - 4) : null, hq: H ? scr((H.tx + 1.5) * TS, (H.ty + 1.2) * TS) : null, cam: { ...cam }, sel: [...cs.sel], selB: cs.selB, rally: H?.rally ?? null };
};

// hata ayıklama katmanı (F8): birim, bina ve kaynakların iç verisini üzerlerine yazar
document.addEventListener('keydown', e => { if (e.key === 'F8') { e.preventDefault(); renderer.debug = !renderer.debug; } });

// god modu (F9): test hileleri
setupTanri({
  send, st: () => cs.st, inGame: () => started && !!$('menu').hidden && !cs.online,
  fog: on => { if (on !== undefined) renderer.fog.enabled = on; return renderer.fog.enabled; },
  speed: v => setSpeed(v),
});

function loop(now: number) {
  if (!$('menu').hidden) { last = now; requestAnimationFrame(loop); return; } // menü açıkken oyun çizilmez
  const dt = Math.min(250, now - last); last = now;
  input.tick(dt);
  const st = cs.st, running = started && !cs.paused && st.status === 'play' && !st.pending;
  if (running && cs.online && online.lc) {
    // düello: sunucudan gelen kareleri uygula. Normalde 100 ms’de bir; gecikmeden sonra biriken kare varsa hızlanarak yetiş.
    const lc = online.lc; acc = Math.min(acc + dt, CFG.TICK_MS * 3);
    const want = Math.floor(acc / CFG.TICK_MS) + Math.max(0, lc.ready - 2);
    let n = 0;
    for (; n < want && lc.advance(1); n++) {
      if (lc.st !== cs.st) { cs.st = lc.st; renderer.reset(); } // ayrışma giderildi: sunucunun verdiği durum yüklendi
      renderer.afterStep(cs.st); renderer.ingest(cs.st.fx, now);
    }
    acc = Math.max(0, acc - n * CFG.TICK_MS);
    if (cs.st.status !== 'play') online.finish(cs.st);
  } else if (running) {
    acc += dt * cs.speed; let first = true;
    while (acc >= CFG.TICK_MS) {
      step(st, first ? cmds : []); if (first) cmds = []; first = false;
      renderer.afterStep(st); renderer.ingest(st.fx, now); acc -= CFG.TICK_MS;
      if (st.status !== 'play' || st.pending) { acc = 0; break; }
    }
  } else if (cmds.length) { for (const c of cmds) applyCmd(st, c); cmds = []; if (st.dirty) rebuild(st); }
  // ortam sesi: kamera denize yakınsa dalga sesi artar
  if (started) { const c = st.map, mx = Math.floor((cs.cam.x + cs.view.w / cs.cam.z / 2) / TS), my = Math.floor((cs.cam.y + cs.view.h / cs.cam.z / 2) / TS); let sea = 0, n = 0; for (let y = my - 6; y <= my + 6; y += 2) for (let x = mx - 10; x <= mx + 10; x += 2) { n++; if (x < 0 || y < 0 || x >= c.w || y >= c.h || c.t[y * c.w + x] === 2) sea++; } audio.setAmbience(.35 + sea / n);
    // uzak top sesi: çıkarmadan sonra, gece ve ateşkeste azalır
    const F = FRONTS[st.front], fight = st.status === 'play' && st.day >= F.landingDay && !st.flags.tahliye ? (st.day <= st.quietUntil ? .05 : isNight(st) ? .3 : .75) : 0;
    audio.setScene(nightLevel(st.t), !!F.beaches.length && st.day >= F.landingDay && !F.pvp); // gece cırcır böcekleri
    { // ekranda uçak varsa kısık tayyare sesi (havadaki uçak 60 px yukarıda çizilir; pistteki yerde)
      const vx = cs.cam.x, vy = cs.cam.y, vw = cs.view.w / cs.cam.z, vh = cs.view.h / cs.cam.z;
      const air = [...(st.planes ?? []).map(p => ({ x: p.x, y: p.y - 60 })), ...(st.sorties ?? []).map(s => ({ x: s.x, y: s.y - 60 * (s.alt ?? 1) }))]
        .filter(p => p.x > vx - 40 && p.x < vx + vw + 40 && p.y > vy - 40 && p.y < vy + vh + 40);
      audio.setPlanes(st.status === 'play' && air.length ? 1 : 0, air.length ? (air[0].x - vx) / vw * 2 - 1 : 0);
    }
    audio.setWar(fight); audio.setRain(st.status === 'play' || st.status === 'won' || st.status === 'lost' ? rainAt(st, st.t) : 0); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (cs.confirmDemolish && cs.confirmDemolish !== cs.selB) cs.confirmDemolish = 0;
  if (cs.amove && !input.hasSoldiers()) cs.amove = false; // askerler öldü ya da seçim değişti
  const hk = cs.amove ? 'attack' : cs.placing ? '' : input.hoverKind();
  const cur = cs.placing ? 'crosshair' : hk === 'select' ? 'pointer' : hk ? CURSOR[hk] : ''; if (cv.style.cursor !== cur) cv.style.cursor = cur;
  if (started || renderer.terrain) renderer.draw(now, running ? Math.min(1, acc / CFG.TICK_MS) : 1);
  if (started) { hud.update(now); timeline.update(st); if (!cs.online) modal.update(); if (st.day !== lastSaveDay && st.status === 'play' && !st.pending) writeSave(); else if (st.status !== 'play' && st.status !== 'intro' && lastSaveDay !== -2) { writeSave(); lastSaveDay = -2; } }
  requestAnimationFrame(loop);
}
renderer.reset();
// davet bağlantısı (?oda=KOD) ile açıldıysa doğrudan düello odasına katıl
if (new URLSearchParams(location.search).has('oda') || Online.saved) online.open(); else openMenu(); // yarıda kalan düelloya da döner
requestAnimationFrame(loop);

// Geliştirme/test kancası: adres #debug ile açılırsa konsoldan durum okunabilir.
if (location.hash === '#debug') Object.assign(window as unknown as Record<string, unknown>, { __cs: cs, __step: step, __apply: applyCmd });
if (location.hash === '#debug') Object.assign(window as unknown as Record<string, unknown>, { __r: renderer });
