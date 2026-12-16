// Çevrimiçi: hesap (Google ile giriş, kullanıcı adı), lobi (takımlar, ülkeler), maç bağlantısı, sonuç ve sıralama ekranları.
// Oyunun kendisi LockstepClient’ta (src/net/lockstep.ts); bu dosya yalnızca bağlantıyı ve pencereleri yönetir.
import { CFG, createGame, teamOf, type CommandBody, type GameState, type Nation, type Pid, type Side } from '../sim';
import { NATION_NAME, NATION_SHORT, natFlag } from './nations';
import { LockstepClient } from '../net/lockstep';
import { CODE_ABC, CODE_LEN, MAX_TEAM, NATIONS, PROTO_V, allied, isCode, isNation, type PlayerInfo, type RankDelta, type Seat, type ServerMsg } from '../net/protocol';
import { NAME_RE, PLACEMENT, RANKS, rankOf, validName } from '../net/rank';
import { esc } from './state';
import { locale, t, type Key } from '../i18n';

export interface OnlineEvents {
  /** Maç başladı: oyun kuruldu. me: bu ekrandaki oyuncunun numarası. */
  start(st: GameState, me: Pid): void;
  /** Lobi kapatıldı ya da bağlantı bitti; ana menüye dön. */
  quit(): void;
  /** Oyun sırasında kısa bildirim (bir oyuncu koptu, döndü…). */
  note(text: string): void;
}

interface Me { id: number; name: string | null; pts: number; games: number; wins: number }
/** Profil sayfasındaki bir maç (sunucunun /api/oyuncu/:ad cevabı). */
interface ProfMatch { size: number; ranked: boolean; winner: number | null; ended: number; team: number; nat: string; won: boolean; left: boolean; before: number; after: number; others: { name: string; team: number; left: boolean }[] }
interface Profile { name: string; pts: number; games: number; wins: number; since: number; matches: ProfMatch[] }

/** Sekmenin sürmekte olan maçı: sayfa yenilenince aynı odaya dönmek için (kimlik hesaptan gelir). */
const KEY = 'canakkale1915-oda';
const loadRoom = (): string | null => { try { const s = sessionStorage.getItem(KEY); return s && isCode(s) ? s : null; } catch { return null; } };
const saveRoom = (c: string | null) => { try { if (c) sessionStorage.setItem(KEY, c); else sessionStorage.removeItem(KEY); } catch { /* depolama kapalı */ } };
/** Kopan bağlantıyı yeniden deneme aralıkları (ms). Sunucu üç dakika boyunca maçı bırakmış saymaz. */
const RETRY = [500, 1500, 3000, 6000, 10_000, 15_000, 20_000, 30_000];

/** Rütbe rozeti: ad ve puan. */
export const rankBadge = (pts: number, games: number) => {
  const r = rankOf(pts, games);
  return `<span class="rank r-${r}" title="${games < PLACEMENT ? t('rk.placement', { n: PLACEMENT - games }) : t('rk.pts', { n: pts })}">${t(`rank.${r}` as Key)}${games < PLACEMENT ? '' : ` · ${pts}`}</span>`;
};

/** Oyun sonu tablosu: her oyuncunun istatistikleri, takımlarına göre. */
function table(st: GameState, pl: PlayerInfo[], me: Pid) {
  const S = st.pst; if (!S) return '';
  const min = Math.floor(st.t * CFG.TICK_MS / 60000);
  const order = pl.map((_, p) => p).sort((a, b) => pl[a].team - pl[b].team || a - b);
  const rows = order.map(p => `<tr class="${p === me ? 'me' : ''} t${pl[p].team}"><th>${esc(pl[p].name)} <small>${NATION_SHORT(pl[p].nat)}</small></th><td>${S.gathered[p] ?? 0}</td><td>${S.trained[p] ?? 0}</td><td>${S.lost[p] ?? 0}</td><td>${S.built[p] ?? 0}</td><td>${S.bldLost[p] ?? 0}</td></tr>`).join('');
  return `<table class="dstat"><tr><th>${t('on.min', { n: min })}</th><td>${t('on.gathered')}</td><td>${t('on.trained')}</td><td>${t('on.unitsLost')}</td><td>${t('on.built')}</td><td>${t('on.bldLost')}</td></tr>${rows}</table>`;
}

/** Bayrak küçük resmi (lobi düğmeleri için). */
const flags = new Map<Nation, string>();
const flagUrl = (n: Nation) => { let u = flags.get(n); if (!u) { const cv = document.createElement('canvas'); cv.width = 40; cv.height = 26; natFlag(cv.getContext('2d')!, n, 0, 0, 2); u = cv.toDataURL(); flags.set(n, u); } return u; };
const flagImgTag = (n: Nation, w = 30) => `<img class="flag" src="${flagUrl(n)}" alt="${esc(NATION_NAME(n))}" width="${w}" height="${Math.round(w * .65)}">`;

const newCode = () => { const r = crypto.getRandomValues(new Uint32Array(CODE_LEN)); return Array.from(r, x => CODE_ABC[x % CODE_ABC.length]).join(''); };

/** Lobi penceresi: .modal/.box görünümünü kullanır. */
class Box {
  private el: HTMLElement; private box: HTMLElement;
  constructor(onClick: (act: string, el: HTMLElement) => void, onEnter: (id: string) => void) {
    this.el = document.createElement('div'); this.el.className = 'modal lobby'; this.el.hidden = true;
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true');
    this.box = document.createElement('div'); this.box.className = 'box'; this.el.append(this.box); document.body.append(this.el);
    this.box.addEventListener('click', e => { const b = (e.target as Element).closest('[data-on]') as HTMLElement | null; if (b && !(b as HTMLButtonElement).disabled) onClick(b.dataset.on!, b); });
    this.box.addEventListener('keydown', e => { if (e.key === 'Enter') onEnter((e.target as HTMLElement).id); });
  }
  show(html: string) { this.box.innerHTML = html; this.el.hidden = false; this.box.querySelector<HTMLElement>('[autofocus]')?.focus(); }
  hide() { this.el.hidden = true; }
  get open() { return !this.el.hidden; }
}

export class Online {
  lc: LockstepClient | null = null;
  private ws: WebSocket | null = null;
  private code = '';
  private box: Box;
  private user: Me | null = null;
  /** Oyun bitti ya da bağlantı bitti: sonuç penceresi gösterildi. */
  private over = false;
  /** Oyun bende bitti; sunucunun sonucu (puanlar) bekleniyor. */
  private ended: GameState | null = null;
  private tries = 0;
  private retry: number | null = null;
  /** Oda kurarken seçilenler (bağlantı adresine eklenir). */
  private make: { size: number; ranked: boolean } | null = null;
  private seats: Extract<ServerMsg, { t: 'lobby' }> | null = null;
  private pl: PlayerInfo[] = [];
  private ranked = true;
  /** Profilden “Geri” denince dönülecek sayfa. */
  private from: 'home' | 'board' | 'quit' = 'home';
  /** Sunucu yok (tek dosyalık sürüm): ana menü her açılışta yeniden sormasın. */
  private noServer = false;
  constructor(private on: OnlineEvents) {
    this.box = new Box((a, el) => this.click(a, el), id => { if (id === 'ocode') this.click('join', document.getElementById(id)!); else if (id === 'oname') this.click('name', document.getElementById(id)!); });
  }
  get playing() { return !!this.lc && !this.over && !this.ended; }
  /** Bu sekmede yarıda kalmış bir maç var mı (sayfa yenilendiyse). */
  static get saved() { return !!loadRoom(); }

  /** Girişli oyuncunun adı (ana menüdeki “Profilim” için). Giriş yoksa, ad seçilmemişse ya da sunucu yoksa null. Hata göstermez. */
  async me(): Promise<string | null> {
    if (this.user) return this.user.name;
    if (this.noServer) return null;
    try {
      const r = await fetch('/api/me', { credentials: 'same-origin' });
      if (r.status === 401) return null;
      if (!r.ok || !(r.headers.get('Content-Type') ?? '').includes('json')) { this.noServer = true; return null; }
      this.user = await r.json() as Me; return this.user.name;
    } catch { return null; }
  }

  /** Ana menüden kendi profilini aç; “Geri” ana menüye döner. */
  async openProfile() {
    const n = await this.me();
    if (!n) { this.open(); return; }
    this.from = 'quit'; this.profile(n);
  }

  /** Çevrimiçi penceresini aç: önce hesap, sonra (yarıda kalan maç ya da ?oda= bağlantısı varsa) doğrudan oda. */
  async open() {
    this.from = 'home';
    this.box.show(`<h2>${t('on.title')}</h2><p>${t('on.connecting')}</p>`);
    let r: Response;
    try { r = await fetch('/api/me', { credentials: 'same-origin' }); } catch { r = new Response(null, { status: 503 }); }
    if (r.status === 401) { this.login(); return; }
    if (!r.ok || !(r.headers.get('Content-Type') ?? '').includes('json')) { // tek dosyalık sürüm ya da sunucu yok
      this.box.show(`<h2>${t('on.title')}</h2><p>${t('on.noServer')}</p><div class="lrow"><button class="act alt" data-on="quit">${t('on.mainMenu')}</button></div>`); return;
    }
    this.user = await r.json() as Me;
    if (!this.user.name) { this.askName(); return; }
    const s = loadRoom(); if (s) { this.connect(s); return; }
    const q = new URLSearchParams(location.search).get('oda')?.toUpperCase() ?? '';
    if (isCode(q)) { this.connect(q); return; }
    this.home();
  }

  private login() {
    this.box.show(`<h2>${t('on.title')}</h2><p>${t('acc.why')}</p>
      <div class="lrow"><button class="act main google" data-on="google">${t('acc.google')}</button></div>
      <p class="small">${t('acc.privacy')}</p>
      <div class="lrow"><button class="act alt" data-on="quit">${t('on.mainMenu')}</button></div>`);
  }

  private askName(err = '') {
    const cur = this.user?.name ?? '';
    this.box.show(`<h2>${t(cur ? 'prof.rename' : 'acc.nameTitle')}</h2><p>${t('acc.nameIntro')}</p>
      <div class="lrow"><input id="oname" maxlength="16" autocomplete="nickname" spellcheck="false" aria-label="${t('acc.nameTitle')}" pattern="${esc(NAME_RE.source)}" value="${esc(cur)}" autofocus><button class="act main" data-on="name">${t('acc.save')}</button></div>
      <p class="lerr" id="oerr">${esc(err)}</p><p class="small">${t('acc.nameRule')}</p>
      <div class="lrow">${cur ? `<button class="act alt" data-on="prof" data-name="${esc(cur)}">${t('on.cancel')}</button>` : `<button class="act alt" data-on="quit">${t('on.mainMenu')}</button>`}</div>`);
  }

  /** Çevrimiçi ana sayfası: hesap, oda kur, koda katıl, sıralama. */
  private home() {
    const u = this.user!;
    const fmt = [1, 2, 3, 4].filter(k => k <= MAX_TEAM).map(k => `<button class="act fmt${k === 1 ? ' main' : ''}" data-on="create" data-size="${k}">${k}v${k}<span>${t(k === 1 ? 'on.fmt1' : 'on.fmtN', { n: k * 2 })}</span></button>`).join('');
    this.box.show(`<h2>${t('on.title')}</h2>
      <p class="who">${t('acc.signedIn', { name: `<b>${esc(u.name!)}</b>` })} ${rankBadge(u.pts, u.games)} <button class="link" data-on="prof" data-name="${esc(u.name!)}">${t('prof.mine')}</button> <button class="link" data-on="logout">${t('acc.logout')}</button></p>
      <p>${t('on.intro')}</p>
      <h3>${t('on.create')}</h3><div class="lrow fmts">${fmt}</div>
      <label class="lrow chk"><input type="checkbox" id="oranked" checked> ${t('on.ranked')}</label>
      <h3>${t('on.join')}</h3>
      <div class="lrow"><input id="ocode" maxlength="${CODE_LEN}" placeholder="${t('on.code')}" autocomplete="off" spellcheck="false" aria-label="${t('on.codeAria')}" dir="ltr"><button class="act" data-on="join">${t('on.join')}</button></div>
      <p class="lerr" id="oerr"></p>
      <div class="lrow"><button class="act" data-on="prof" data-name="${esc(u.name!)}">${t('prof.mine')}</button><button class="act" data-on="board">${t('lb.title')}</button><button class="act alt" data-on="quit">${t('on.mainMenu')}</button></div>`);
  }

  private async board() {
    this.box.show(`<h2>${t('lb.title')}</h2><p>${t('on.connecting')}</p>`);
    let rows: { name: string; pts: number; games: number; wins: number }[] = [];
    try { const r = await fetch('/api/siralama'); if (r.ok) rows = await r.json(); } catch { /* boş kalır */ }
    const me = this.user?.name;
    const body = rows.map((r, i) => `<tr class="${r.name === me ? 'me' : ''}"><td>${i + 1}</td><th><button class="link" data-on="prof" data-name="${esc(r.name)}">${esc(r.name)}</button></th><td>${rankBadge(r.pts, r.games)}</td><td>${r.games}</td><td>${r.games ? Math.round(r.wins / r.games * 100) : 0}%</td></tr>`).join('');
    this.box.show(`<h2>${t('lb.title')}</h2><p class="small">${t('lb.intro', { n: PLACEMENT })}</p>
      ${rows.length ? `<div class="lbwrap"><table class="lb"><tr><td>#</td><th>${t('lb.player')}</th><td>${t('lb.rank')}</td><td>${t('lb.games')}</td><td>${t('lb.winRate')}</td></tr>${body}</table></div>` : `<p>${t('lb.empty')}</p>`}
      <div class="lrow"><button class="act alt" data-on="home">${t('on.back')}</button></div>`);
  }

  /** Oyuncu profili: rütbe, sonraki rütbeye kalan puan, istatistikler ve son 20 maç. Kendi profilinde ad değiştirme ve çıkış. */
  private async profile(name: string) {
    this.box.show(`<h2>${esc(name)}</h2><p>${t('on.connecting')}</p>`);
    let P: Profile | null = null;
    try { const r = await fetch(`/api/oyuncu/${encodeURIComponent(name)}`); if (r.ok) P = await r.json() as Profile; } catch { /* aşağıda */ }
    const back = `<button class="act alt" data-on="${this.from}">${t('on.back')}</button>`;
    if (!P) { this.box.show(`<h2>${esc(name)}</h2><p>${t('prof.notFound')}</p><div class="lrow">${back}</div>`); return; }
    const mine = P.name === this.user?.name, day = (s: number) => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(s * 1000);
    if (mine && this.user) Object.assign(this.user, { pts: P.pts, games: P.games, wins: P.wins });
    // sonraki rütbe
    let next: string;
    if (P.games < PLACEMENT) next = t('rk.placement', { n: PLACEMENT - P.games });
    else { const nx = RANKS.find(([, min]) => min > P!.pts); next = nx ? t('prof.next', { rank: t(`rank.${nx[0]}` as Key), n: nx[1] - P.pts }) : t('prof.top'); }
    const who = (o: { name: string; left: boolean }) => `<button class="link" data-on="prof" data-name="${esc(o.name)}">${esc(o.name)}</button>${o.left ? ` <span class="small">${t('out.left')}</span>` : ''}`;
    const rows = P.matches.map(m => {
      const res = m.left ? 'left' : m.winner === null ? 'void' : m.won ? 'win' : 'loss', d = m.after - m.before;
      const pts = !m.ranked ? `<span class="small">${t('prof.friendly')}</span>` : `<span class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' : ''}${d}</span>`;
      const mates = m.others.filter(o => o.team === m.team), foes = m.others.filter(o => o.team !== m.team);
      return `<tr class="r-${res}"><td>${day(m.ended)}</td><td dir="ltr">${m.size}v${m.size}</td><td>${isNation(m.nat) ? flagImgTag(m.nat, 22) : ''}</td><th>${t(`prof.${res}` as Key)}</th><td>${pts}</td>
        <td class="ppl">${mates.map(who).join(', ') || '–'}</td><td class="ppl">${foes.map(who).join(', ') || '–'}</td></tr>`;
    }).join('');
    const rate = P.games ? Math.round(P.wins / P.games * 100) : 0;
    this.box.show(`<h2>${esc(P.name)} ${rankBadge(P.pts, P.games)}</h2>
      <p class="small">${t('prof.since', { date: day(P.since) })}</p>
      <p>${next}</p>
      <table class="dstat"><tr><th>${t('lb.games')}</th><td>${P.games}</td></tr><tr><th>${t('prof.won')}</th><td>${P.wins}</td></tr><tr><th>${t('lb.winRate')}</th><td>${rate}%</td></tr></table>
      <h3>${t('prof.history')}</h3>
      ${rows ? `<div class="lbwrap"><table class="lb prof"><tr><td>${t('prof.date')}</td><td>${t('prof.fmt')}</td><td></td><th>${t('prof.result')}</th><td>${t('out.title')}</td><td>${t('prof.with')}</td><td>${t('prof.vs')}</td></tr>${rows}</table></div>` : `<p>${t('prof.noGames')}</p>`}
      <div class="lrow">${mine ? `<button class="act" data-on="rename">${t('prof.rename')}</button><button class="act alt" data-on="logout">${t('acc.logout')}</button>` : ''}${back}</div>`);
  }

  private async click(a: string, el: HTMLElement) {
    if (a === 'google') { location.href = `/api/auth/google?to=${encodeURIComponent(location.pathname + location.search)}`; return; }
    if (a === 'name') {
      const v = (document.getElementById('oname') as HTMLInputElement).value.trim(), err = document.getElementById('oerr')!;
      if (!validName(v)) { err.textContent = t('acc.nameBad'); return; }
      const r = await fetch('/api/me/name', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: v }) }).catch(() => null);
      if (!r || !r.ok) { err.textContent = t(r?.status === 409 ? 'acc.nameTaken' : 'acc.nameBad'); return; }
      if (this.user?.name) { this.user.name = v; if (this.from !== 'quit') this.from = 'home'; this.profile(v); return; } // ad değişti: profile dön
      this.open(); return;
    }
    if (a === 'logout') { await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null); this.user = null; this.login(); return; }
    if (a === 'board') { this.from = 'board'; this.board(); return; }
    if (a === 'home') { this.from = 'home'; this.home(); return; }
    if (a === 'prof') { const n = el.dataset.name; if (n) this.profile(n); return; }
    if (a === 'rename') { this.askName(); return; }
    if (a === 'create') {
      const ranked = (document.getElementById('oranked') as HTMLInputElement | null)?.checked ?? true;
      this.make = { size: Number(el.dataset.size) || 1, ranked }; this.connect(newCode()); return;
    }
    if (a === 'join') {
      const v = (document.getElementById('ocode') as HTMLInputElement).value.trim().toUpperCase();
      if (!isCode(v)) { document.getElementById('oerr')!.textContent = t('on.badCode', { n: CODE_LEN }); return; }
      this.make = null; this.connect(v); return;
    }
    if (a === 'team') { this.send({ t: 'team', team: Number(el.dataset.team) as Side }); return; }
    if (a === 'nat') { const n = el.dataset.nat; if (isNation(n)) this.send({ t: 'nat', nat: n }); return; }
    if (a === 'go') { this.send({ t: 'go' }); return; }
    if (a === 'kick') { this.send({ t: 'kick', uid: Number(el.dataset.uid) }); return; }
    if (a === 'copy') {
      const link = `${location.origin}${location.pathname}?oda=${this.code}`;
      navigator.clipboard?.writeText(link).then(() => { el.querySelector('span')!.textContent = t('on.copied'); }, () => { el.querySelector('span')!.textContent = link; });
      return;
    }
    if (a === 'quit') { this.quit(); return; }
    if (a === 'again') { this.close(); this.home(); }
  }

  private send(m: object) { try { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); } catch { /* kapanmış */ } }

  /** Odaya bağlan. Oda kurarken takım büyüklüğü ve dereceli mi adrese eklenir. */
  private connect(code: string) {
    this.close(); this.code = code; this.over = false; this.ended = null; this.lc = null; this.tries = 0; this.seats = null;
    this.box.show(`<h2>${t('on.connecting')}</h2><p>${t('on.room')} <b class="ocode" dir="ltr">${esc(code)}</b></p><div class="lrow"><button class="act alt" data-on="quit">${t('on.cancel')}</button></div>`);
    this.dial();
  }

  private dial() {
    const mk = this.make ? `&size=${this.make.size}&ranked=${this.make.ranked ? 1 : 0}` : '';
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/oda/${this.code}?v=${PROTO_V}${mk}`);
    this.ws = ws;
    ws.addEventListener('message', e => { if (this.ws === ws) this.msg(JSON.parse(String(e.data)) as ServerMsg); });
    ws.addEventListener('close', () => {
      if (this.ws !== ws) return; this.ws = null;
      if (this.over) return;
      if (this.ended) { this.result(null); return; } // sonuç gelmeden koptu
      // maç sürerken koptuysa odaya geri dönmeyi dene; sunucu birkaç dakika bekler
      if (this.lc && this.tries < RETRY.length) {
        this.box.show(`<h2>${t('on.lost')}</h2><p>${t('on.retry', { n: this.tries + 1, max: RETRY.length })}</p><div class="lrow"><button class="act alt" data-on="quit">${t('on.leave')}</button></div>`);
        this.retry = window.setTimeout(() => { this.retry = null; this.dial(); }, RETRY[this.tries++]);
      } else this.end(t('on.serverLost'));
    });
  }

  /** Lobi: iki takımın koltukları, ülke seçimi, başlat. */
  private lobby(L: Extract<ServerMsg, { t: 'lobby' }>) {
    this.seats = L; this.make = null; // oda kuruldu: yeniden bağlanınca baştan kurulmasın
    const me = this.user!.id, mine = L.seats.find(s => s.uid === me), host = L.host === me;
    const full = [0, 1].every(tm => L.seats.filter(s => s.team === tm && s.on).length === L.size);
    const col = (team: Side) => {
      const ss = L.seats.filter(s => s.team === team), rows: string[] = ss.map((s: Seat) => `<li class="${s.uid === me ? 'me' : ''}${s.on ? '' : ' off'}">${flagImgTag(s.nat)}<b>${esc(s.name)}</b>${s.uid === L.host ? ` <span class="host" title="${t('lob.host')}">★</span>` : ''} ${rankBadge(s.pts, s.games)}${host && s.uid !== me ? ` <button class="link" data-on="kick" data-uid="${s.uid}" aria-label="${t('lob.kick')}">✕</button>` : ''}</li>`);
      for (let i = ss.length; i < L.size; i++) rows.push(`<li class="empty">${t('lob.empty')}</li>`);
      const join = mine && mine.team !== team && ss.length < L.size ? `<button class="act" data-on="team" data-team="${team}">${t('lob.switch')}</button>` : '';
      return `<div class="tcol t${team}"><h3>${t(team ? 'fac.ally' : 'fac.tr')}</h3><ul>${rows.join('')}</ul>${join}</div>`;
    };
    const nats = mine?.team === 1 ? `<div class="lrow nats">${NATIONS.filter(allied).map(n => `<button class="act nat${mine.nat === n ? ' on' : ''}" data-on="nat" data-nat="${n}">${flagImgTag(n, 40)}${NATION_NAME(n)}</button>`).join('')}</div>` : '';
    this.box.show(`<h2>${t('lob.title', { n: L.size })} · ${t(L.ranked ? 'lob.ranked' : 'lob.friendly')}</h2>
      <p>${t('on.roomCode')} <b class="ocode" dir="ltr">${esc(L.code)}</b> <button class="act small" data-on="copy">${t('on.copy')}<span dir="ltr">${esc(location.host)}/?oda=${esc(L.code)}</span></button></p>
      <div class="teams">${col(0)}${col(1)}</div>
      ${nats}
      <p class="small">${host ? t(full ? 'lob.ready' : 'lob.waitFull') : t('lob.waitHost')}</p>
      <div class="lrow">${host ? `<button class="act main" data-on="go"${full ? '' : ' disabled'}>${t('lob.start')}</button>` : ''}<button class="act alt" data-on="quit">${t('on.cancel')}</button></div>`);
  }

  private name(p: Pid) { return this.pl[p]?.name ?? '?'; }

  private msg(m: ServerMsg) {
    if (m.t === 'hello') { saveRoom(this.code); this.tries = 0; return; }
    if (m.t === 'lobby') { this.lobby(m); return; }
    if (m.t === 'start') {
      this.tries = 0; this.pl = m.pl; this.ranked = m.ranked;
      if (m.re && this.lc) { this.box.hide(); return; } // ağ kopmuştu, oyun elimizde: durum birazdan gelir
      const st = createGame(m.front, m.seed, 1, m.pl.length); // geri dönüşte boş oyun: başka bir oyuncunun durumu (snap) birazdan yüklenir
      st.nat = m.pl.map(p => p.nat);
      this.lc = new LockstepClient(st, m.me, c => this.send(c));
      this.box.hide(); history.replaceState(null, '', location.pathname + location.hash); // ?oda= adresten silinsin
      this.on.start(st, m.me);
      return;
    }
    if (m.t === 'gone') { this.on.note(t('on.gone', { name: this.name(m.p), n: Math.round(m.ms / 1000) })); return; }
    if (m.t === 'wait') {
      if (this.ended) return;
      const mineTeam = this.lc && teamOf(this.lc.st, this.lc.me) === teamOf(this.lc.st, m.p);
      this.box.show(`<h2>${t('on.paused')}</h2><p>${t(mineTeam ? 'on.waitOurs' : 'on.waitFoe', { name: esc(this.name(m.p)), n: Math.round(m.ms / 1000) })}</p><div class="lrow"><button class="act alt" data-on="quit">${t('on.leave')}</button></div>`);
      return;
    }
    if (m.t === 'back') { if (!this.ended) this.box.hide(); this.on.note(t('on.back2', { name: this.name(m.p) })); return; }
    if (m.t === 'left') { this.on.note(t('on.left', { name: this.name(m.p) })); return; }
    if (m.t === 'result') { this.result(m); return; }
    if (m.t === 'error') { if (this.ended) return; this.end(m.code ? t(`on.err.${m.code}` as Key) : m.msg); return; }
    this.lc?.receive(m);
  }

  /** Oyuncunun emri (oyun sürerken). */
  issue(c: CommandBody) { if (this.playing) this.lc!.issue(c); }

  /** Oyun bizde bitti: sonucu göster, sunucunun kararını (puanlar) bekle. */
  finish(st: GameState) {
    if (this.over || this.ended || !this.lc) return;
    this.ended = st;
    const won = st.winner === teamOf(st, this.lc.me);
    this.box.show(`<h2>${t(won ? 'on.won' : 'on.lostGame')}</h2><p>${t(won ? 'on.foeHqDown' : 'on.hqDown')}</p>${table(st, this.pl, this.lc.me)}
      <p id="ores">${this.ranked ? t('out.waiting') : ''}</p>
      <div class="lrow"><button class="act main" data-on="again">${t('on.again')}</button><button class="act alt" data-on="quit">${t('on.mainMenu')}</button></div>`);
  }

  /** Sunucunun sonucu geldi (ya da gelmeden bağlantı bitti: m = null). */
  private result(m: Extract<ServerMsg, { t: 'result' }> | null) {
    if (!this.ended) { // oyun bizde bitmeden sonuç geldi (ör. takım maçı bıraktı)
      if (!m || !this.lc) { this.end(t('on.serverLost')); return; }
      const won = m.win !== null && m.win === teamOf(this.lc.st, this.lc.me);
      this.end(t(m.win === null ? 'out.void' : won ? 'on.foeLeft' : 'on.weLeft'), m.win === null ? undefined : won, this.deltas(m));
      return;
    }
    this.over = true; saveRoom(null); this.close();
    const el = document.getElementById('ores'); if (!el) return;
    el.outerHTML = m ? this.deltas(m) : `<p>${t('out.unknown')}</p>`;
  }

  private deltas(m: Extract<ServerMsg, { t: 'result' }>) {
    if (!m.ranked) return `<p class="small">${t(m.win === null ? 'out.void' : 'out.unranked')}</p>`;
    const me = this.user?.id, row = (d: RankDelta) => {
      const ch = d.after - d.before, before = rankOf(d.before, d.games - 1), after = rankOf(d.after, d.games);
      return `<tr class="${d.uid === me ? 'me' : ''}"><th>${esc(d.name)}${d.left ? ` <small>${t('out.left')}</small>` : ''}</th><td>${rankBadge(d.after, d.games)}</td><td class="${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '+' : ''}${ch}</td><td>${before !== after ? t(ch >= 0 ? 'out.promoted' : 'out.demoted') : ''}</td></tr>`;
    };
    const mine = m.deltas.find(d => d.uid === me);
    if (mine && this.user) { this.user.pts = mine.after; this.user.games = mine.games; }
    return `<h3>${t('out.title')}</h3><table class="dstat res">${m.deltas.map(row).join('')}</table>`;
  }

  private end(why: string, won?: boolean, extra = '') {
    this.over = true; this.bye(); saveRoom(null);
    const title = t(won === undefined ? 'on.ended' : won ? 'on.won' : 'on.lostGame');
    this.box.show(`<h2>${title}</h2><p>${esc(why)}</p>${extra}
      <div class="lrow">${this.user?.name ? `<button class="act main" data-on="again">${t('on.again')}</button>` : ''}<button class="act alt" data-on="quit">${t('on.mainMenu')}</button></div>`);
  }

  private close() {
    if (this.retry !== null) { clearTimeout(this.retry); this.retry = null; }
    const ws = this.ws; this.ws = null; try { ws?.close(); } catch { /* zaten kapalı */ }
  }
  /** Bilerek çıkış: sunucu dönmemizi beklemesin, takıma hemen haber versin. */
  private bye() { this.send({ t: 'bye' }); this.close(); }

  /** Lobiden ya da oyundan çık. Oyun bittiyse ama sonuç gelmediyse bye yollanmaz (maçı bırakmış sayılmayalım). */
  quit() { const leaving = !this.ended; this.over = true; if (leaving) this.bye(); else this.close(); saveRoom(null); this.lc = null; this.ended = null; this.box.hide(); this.on.quit(); }
}
