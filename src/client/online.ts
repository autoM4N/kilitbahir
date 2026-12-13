// Çevrimiçi düello: sunucuya WebSocket bağlantısı ve lobi penceresi (oda kur, koda katıl, bekle, sonuç).
// Oyunun kendisi LockstepClient’ta (src/net/lockstep.ts); bu dosya yalnızca bağlantıyı ve ekranı yönetir.
import { CFG, createGame, type CommandBody, type GameState, type Nation, type Side } from '../sim';
import { NATION_NAME, NATION_SHORT, natFlag } from './nations';
import { LockstepClient } from '../net/lockstep';
import { CODE_ABC, CODE_LEN, NATIONS, PROTO_V, allied, isCode, isNation, type ServerMsg } from '../net/protocol';
import { esc } from './state';
import { t, type Key } from '../i18n';

export interface OnlineEvents {
  /** İki oyuncu da geldi: oyun kuruldu. */
  start(st: GameState, me: Side): void;
  /** Lobi kapatıldı ya da bağlantı bitti; ana menüye dön. */
  quit(): void;
}

/** Sekmenin sürmekte olan maçı: sayfa yenilenince aynı koltuğa dönmek için (sessionStorage sekmeye özeldir). */
const KEY = 'canakkale1915-duello';
type Seat = { code: string; tok: string };
const loadSeat = (): Seat | null => { try { const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); return s && isCode(s.code) && typeof s.tok === 'string' ? s : null; } catch { return null; } };
const saveSeat = (s: Seat | null) => { try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch { /* depolama kapalı */ } };
/** Kopan bağlantıyı yeniden deneme aralıkları (ms). Sunucu 60 sn bekler. */
const RETRY = [500, 1500, 3000, 6000, 10_000, 15_000, 20_000];

/** Oyun sonu karşılaştırma tablosu (sen ve rakip). */
function table(st: GameState, me: Side) {
  const S = st.pst; if (!S) return '';
  const o = me ? 0 : 1, min = Math.floor(st.t * CFG.TICK_MS / 60000);
  const row = (ad: string, v: [number, number]) => `<tr><th>${ad}</th><td>${v[me]}</td><td>${v[o]}</td></tr>`;
  const n = st.nat ?? ['tr', 'tr'];
  return `<table class="dstat"><tr><th>${t('on.min', { n: min })}</th><td>${t('on.you', { n: NATION_SHORT(n[me]) })}</td><td>${t('on.rival', { n: NATION_SHORT(n[o]) })}</td></tr>${row(t('on.gathered'), S.gathered)}${row(t('on.trained'), S.trained)}${row(t('on.unitsLost'), S.lost)}${row(t('on.built'), S.built)}${row(t('on.bldLost'), S.bldLost)}</table>`;
}

/** Bayrak küçük resmi (lobi düğmeleri için). */
const flagUrl = (n: Nation) => { const cv = document.createElement('canvas'); cv.width = 40; cv.height = 26; natFlag(cv.getContext('2d')!, n, 0, 0, 2); return cv.toDataURL(); };
const natBtn = (n: Nation, sub: string) => `<button class="act nat" data-on="nat" data-nat="${n}"><img src="${flagUrl(n)}" alt="" width="40" height="26">${NATION_NAME(n)}<span>${sub}</span></button>`;


const newCode = () => { const r = crypto.getRandomValues(new Uint32Array(CODE_LEN)); return Array.from(r, x => CODE_ABC[x % CODE_ABC.length]).join(''); };

/** Lobi penceresi: .modal/.box görünümünü kullanır. */
class Lobby {
  private el: HTMLElement; private box: HTMLElement;
  constructor(onClick: (act: string, el: HTMLElement) => void) {
    this.el = document.createElement('div'); this.el.className = 'modal lobby'; this.el.hidden = true;
    this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true');
    this.box = document.createElement('div'); this.box.className = 'box'; this.el.append(this.box); document.body.append(this.el);
    this.box.addEventListener('click', e => { const b = (e.target as Element).closest('[data-on]') as HTMLElement | null; if (b) onClick(b.dataset.on!, b); });
    this.box.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target as HTMLElement).id === 'ocode') onClick('join', e.target as HTMLElement); });
  }
  show(html: string) { this.box.innerHTML = html; this.el.hidden = false; this.box.querySelector<HTMLElement>('[autofocus]')?.focus(); }
  hide() { this.el.hidden = true; }
  get open() { return !this.el.hidden; }
}

export class Online {
  lc: LockstepClient | null = null;
  private ws: WebSocket | null = null;
  private code = '';
  private lobby: Lobby;
  /** Oyun bitti ya da rakip ayrıldı: sonuç penceresi gösterildi. */
  private over = false;
  /** Sunucunun verdiği koltuk (hello ile gelir). */
  private me: Side = 0;
  private tok = '';
  private tries = 0;
  private retry: number | null = null;
  /** Seçilen ülke (oda kurarken ya da katılınca seçildiyse). */
  private nat: Nation | null = null;
  /** Ülke seçimi ne için: oda kurmak mı, katıldığımız odada mı. */
  private picking: 'create' | 'join' = 'create';
  constructor(private on: OnlineEvents) {
    this.lobby = new Lobby((a, el) => this.click(a, el));
  }
  get playing() { return !!this.lc && !this.over; }
  /** Bu sekmede yarıda kalmış bir maç var mı (sayfa yenilendiyse). */
  static get saved() { return !!loadSeat(); }

  /** Lobiyi aç. Yarıda kalmış maç varsa ona döner; adreste ?oda=KOD varsa doğrudan o odaya katılır. */
  open() {
    const s = loadSeat(); if (s) { this.connect(s.code, s.tok); return; }
    const q = new URLSearchParams(location.search).get('oda')?.toUpperCase() ?? '';
    if (isCode(q)) { this.connect(q); return; }
    this.lobby.show(`<h2>${t('on.title')}</h2>
      <p>${t('on.intro')}</p>
      <div class="lrow"><button class="act main" data-on="create">${t('on.create')}<span>${t('on.createSub')}</span></button></div>
      <div class="lrow"><input id="ocode" maxlength="${CODE_LEN}" placeholder="${t('on.code')}" autocomplete="off" spellcheck="false" aria-label="${t('on.codeAria')}" dir="ltr"><button class="act" data-on="join">${t('on.join')}</button></div>
      <p class="lerr" id="oerr"></p>
      <div class="lrow"><button class="act alt" data-on="quit">${t('on.mainMenu')}</button></div>`);
  }

  private click(a: string, el: HTMLElement) {
    if (a === 'create') this.pick('create');
    else if (a === 'nat') {
      const n = el.dataset.nat; if (!isNation(n)) return;
      if (this.picking === 'create') this.connect(newCode(), '', n);
      else { this.nat = n; this.ws?.send(JSON.stringify({ t: 'nat', nat: n })); this.lobby.show(`<h2>${t('on.starting')}</h2><p>${t('on.youAre', { nation: NATION_NAME(n) })}</p>`); }
    }
    else if (a === 'join') {
      const v = (document.getElementById('ocode') as HTMLInputElement).value.trim().toUpperCase();
      if (!isCode(v)) { document.getElementById('oerr')!.textContent = t('on.badCode', { n: CODE_LEN }); return; }
      this.connect(v);
    } else if (a === 'copy') {
      const link = `${location.origin}${location.pathname}?oda=${this.code}`;
      navigator.clipboard?.writeText(link).then(() => { el.querySelector('span')!.textContent = t('on.copied'); }, () => { el.querySelector('span')!.textContent = link; });
    } else if (a === 'quit') this.quit();
    else if (a === 'again' || a === 'back') { this.close(); this.open(); }
  }

  /**
   * Ülke seçimi. Oda kurarken her ülke seçilebilir; katılırken (rakip Osmanlı’ysa) yalnızca İtilaf ülkeleri.
   * Kurallar ve birlikler iki tarafta aynıdır; yalnızca kıyafetler ve bayraklar değişir.
   */
  private pick(why: 'create' | 'join') {
    this.picking = why;
    const ally = NATIONS.filter(allied).map(n => natBtn(n, t(`nat.sub.${n}` as Key))).join('');
    this.lobby.show(why === 'create'
      ? `<h2>${t('on.pickTitle')}</h2><p>${t('on.pickIntro')}</p>
        <div class="lrow">${natBtn('tr', t('on.trSub'))}</div>
        <h3>${t('on.allies')}</h3><div class="lrow nats">${ally}</div>
        <div class="lrow"><button class="act alt" data-on="back">${t('on.back')}</button></div>`
      : `<h2>${t('on.foeTr')}</h2><p>${t('on.pickAlly')}</p><div class="lrow nats">${ally}</div>
        <div class="lrow"><button class="act alt" data-on="quit">${t('on.cancel')}</button></div>`);
  }

  /** Odaya bağlan. tok verilirse maçtaki koltuğa geri dönülür; nat: oda kurarken seçilen ülke. */
  private connect(code: string, tok = '', nat: Nation | null = null) {
    this.close(); this.code = code; this.tok = tok; this.nat = nat; this.over = false; this.lc = null; this.tries = 0;
    this.lobby.show(`<h2>${t(tok ? 'on.rejoining' : 'on.connecting')}</h2><p>${t('on.room')} <b class="ocode" dir="ltr">${esc(code)}</b></p><div class="lrow"><button class="act alt" data-on="quit">${t('on.cancel')}</button></div>`);
    this.dial();
  }

  private dial() {
    const tok = this.tok ? `&tok=${encodeURIComponent(this.tok)}` : this.nat ? `&nat=${this.nat}` : '';
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/oda/${this.code}?v=${PROTO_V}${tok}`);
    this.ws = ws;
    ws.addEventListener('message', e => { if (this.ws === ws) this.msg(JSON.parse(String(e.data)) as ServerMsg); });
    ws.addEventListener('close', () => {
      if (this.ws !== ws) return; this.ws = null;
      if (this.over) return;
      // maç sürerken koptuysa koltuğa geri dönmeyi dene; sunucu bir dakika bekler
      if (this.lc && this.tok && this.tries < RETRY.length) {
        this.lobby.show(`<h2>${t('on.lost')}</h2><p>${t('on.retry', { n: this.tries + 1, max: RETRY.length })}</p><div class="lrow"><button class="act alt" data-on="quit">${t('on.leave')}</button></div>`);
        this.retry = window.setTimeout(() => { this.retry = null; this.dial(); }, RETRY[this.tries++]);
      } else this.end(t('on.serverLost'));
    });
  }

  private msg(m: ServerMsg) {
    if (m.t === 'hello') {
      this.me = m.p; this.tok = m.tok; saveSeat({ code: this.code, tok: m.tok });
      if (m.re) return; // maça dönüş: ardından start gelir
      if (!this.nat && m.foe === 'tr') { this.pick('join'); return; } // rakip Osmanlı: ülkeni seç
      if (!this.nat && m.foe) { this.lobby.show(`<h2>${t('on.starting')}</h2><p>${t('on.foeIs', { foe: NATION_NAME(m.foe) })}</p>`); return; }
      this.lobby.show(`<h2>${t('on.waiting')}</h2>
        <p>${this.nat ? t('on.yourSide', { nation: NATION_NAME(this.nat) }) : ''}${t(this.nat && !allied(this.nat) ? 'on.friendAlly' : 'on.friendTr')}</p>
        <p>${t('on.roomCode')} <b class="ocode" dir="ltr">${esc(m.code)}</b></p>
        <p>${t('on.share')}</p>
        <div class="lrow"><button class="act" data-on="copy">${t('on.copy')}<span dir="ltr">${esc(location.host)}/?oda=${esc(m.code)}</span></button><button class="act alt" data-on="quit">${t('on.cancel')}</button></div>`);
    } else if (m.t === 'start') {
      this.tries = 0;
      if (m.re && this.lc) { this.lobby.hide(); return; } // ağ kopmuştu, oyun elimizde: durumu rakipten gelince düzelir
      const me = this.me, st = createGame(m.front, m.seed); // geri dönüşte boş oyun: rakibin durumu (snap) birazdan yüklenir
      st.nat = m.nat; this.nat = m.nat[me];
      this.lc = new LockstepClient(st, me, c => this.ws?.send(JSON.stringify(c)));
      this.lobby.hide(); history.replaceState(null, '', location.pathname + location.hash); // ?oda= adresten silinsin: yenileyince eski odaya girmesin
      this.on.start(st, me);
    } else if (m.t === 'wait') {
      this.lobby.show(`<h2>${t('on.foeLost')}</h2><p>${t('on.foeWait', { n: Math.round(m.ms / 1000) })}</p><div class="lrow"><button class="act alt" data-on="quit">${t('on.leave')}</button></div>`);
    } else if (m.t === 'back') this.lobby.hide();
    else if (m.t === 'left') this.end(t('on.foeLeft'), true);
    else if (m.t === 'error') this.end(m.code ? t(`on.err.${m.code}` as Key) : m.msg);
    else this.lc?.receive(m);
  }

  /** Oyuncunun emri (oyun sürerken). */
  issue(c: CommandBody) { if (this.playing) this.lc!.issue(c); }

  /** Oyun bitti: sonucu göster. */
  finish(st: GameState) {
    if (this.over || !this.lc) return;
    const won = st.winner === this.lc.me;
    // bye yollanmaz: rakip birkaç kare geride olabilir, ‘rakip ayrıldı’ haberi onun kendi sonucunun önüne geçmesin
    this.close(); this.end(t(won ? 'on.foeHqDown' : 'on.hqDown'), won, table(st, this.lc.me));
  }

  private end(why: string, won?: boolean, extra = '') {
    this.over = true; this.bye(); saveSeat(null);
    const title = t(won === undefined ? 'on.ended' : won ? 'on.won' : 'on.lostGame');
    this.lobby.show(`<h2>${title}</h2><p>${esc(why)}</p>${extra}
      <div class="lrow"><button class="act main" data-on="again">${t('on.again')}</button><button class="act alt" data-on="quit">${t('on.mainMenu')}</button></div>`);
  }

  private close() {
    if (this.retry !== null) { clearTimeout(this.retry); this.retry = null; }
    const ws = this.ws; this.ws = null; try { ws?.close(); } catch { /* zaten kapalı */ }
  }
  /** Bilerek çıkış: sunucu dönmemizi beklemesin, rakibe hemen haber versin. */
  private bye() { try { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: 'bye' })); } catch { /* önemli değil */ } this.close(); }

  /** Lobiden ya da oyundan çık. */
  quit() { this.over = true; this.bye(); saveSeat(null); this.lc = null; this.lobby.hide(); this.on.quit(); }
}
