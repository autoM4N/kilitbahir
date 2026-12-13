// Çevrimiçi düello: sunucuya WebSocket bağlantısı ve lobi penceresi (oda kur, koda katıl, bekle, sonuç).
// Oyunun kendisi LockstepClient’ta (src/net/lockstep.ts); bu dosya yalnızca bağlantıyı ve ekranı yönetir.
import { CFG, createGame, type CommandBody, type GameState, type Nation, type Side } from '../sim';
import { NATION_NAME, NATION_SHORT, natFlag } from './nations';
import { LockstepClient } from '../net/lockstep';
import { CODE_ABC, CODE_LEN, NATIONS, PROTO_V, allied, isCode, isNation, type ServerMsg } from '../net/protocol';
import { esc } from './state';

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
  return `<table class="dstat"><tr><th>${min} dakika</th><td>Sen · ${NATION_SHORT[n[me]]}</td><td>Rakip · ${NATION_SHORT[n[o]]}</td></tr>${row('Toplanan kaynak', S.gathered)}${row('Yetiştirilen birlik', S.trained)}${row('Kaybedilen birlik', S.lost)}${row('Kurulan bina', S.built)}${row('Kaybedilen bina', S.bldLost)}</table>`;
}

/** Bayrak küçük resmi (lobi düğmeleri için). */
const flagUrl = (n: Nation) => { const cv = document.createElement('canvas'); cv.width = 40; cv.height = 26; natFlag(cv.getContext('2d')!, n, 0, 0, 2); return cv.toDataURL(); };
const natBtn = (n: Nation, sub: string) => `<button class="act nat" data-on="nat" data-nat="${n}"><img src="${flagUrl(n)}" alt="" width="40" height="26">${NATION_NAME[n]}<span>${sub}</span></button>`;

const ALLY_SUB: Partial<Record<Nation, string>> = { gb: 'İngiliz piyadesi, Brodie miğferli', fr: 'Doğu Seferi Kolordusu', au: 'Avustralya ve Yeni Zelanda Kolordusu', nz: 'Avustralya ve Yeni Zelanda Kolordusu' };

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
    this.lobby.show(`<h2>Çevrimiçi düello</h2>
      <p>İki komutan, aynı kuvvetlerle, Kilitbahir’de karşı karşıya. Karşı karargâhı ilk düşüren kazanır.</p>
      <div class="lrow"><button class="act main" data-on="create">Oda kur<span>kodu arkadaşına gönder</span></button></div>
      <div class="lrow"><input id="ocode" maxlength="${CODE_LEN}" placeholder="KOD" autocomplete="off" spellcheck="false" aria-label="Oda kodu"><button class="act" data-on="join">Koda katıl</button></div>
      <p class="lerr" id="oerr"></p>
      <div class="lrow"><button class="act alt" data-on="quit">Ana menü</button></div>`);
  }

  private click(a: string, el: HTMLElement) {
    if (a === 'create') this.pick('create');
    else if (a === 'nat') {
      const n = el.dataset.nat; if (!isNation(n)) return;
      if (this.picking === 'create') this.connect(newCode(), '', n);
      else { this.nat = n; this.ws?.send(JSON.stringify({ t: 'nat', nat: n })); this.lobby.show(`<h2>Maç başlıyor…</h2><p>${NATION_NAME[n]} komutanısın.</p>`); }
    }
    else if (a === 'join') {
      const v = (document.getElementById('ocode') as HTMLInputElement).value.trim().toUpperCase();
      if (!isCode(v)) { document.getElementById('oerr')!.textContent = `Kod ${CODE_LEN} harf ya da rakam olmalı.`; return; }
      this.connect(v);
    } else if (a === 'copy') {
      const link = `${location.origin}${location.pathname}?oda=${this.code}`;
      navigator.clipboard?.writeText(link).then(() => { el.querySelector('span')!.textContent = 'kopyalandı'; }, () => { el.querySelector('span')!.textContent = link; });
    } else if (a === 'quit') this.quit();
    else if (a === 'again' || a === 'back') { this.close(); this.open(); }
  }

  /**
   * Ülke seçimi. Oda kurarken her ülke seçilebilir; katılırken (rakip Osmanlı’ysa) yalnızca İtilaf ülkeleri.
   * Kurallar ve birlikler iki tarafta aynıdır; yalnızca kıyafetler ve bayraklar değişir.
   */
  private pick(why: 'create' | 'join') {
    this.picking = why;
    const ally = NATIONS.filter(allied).map(n => natBtn(n, ALLY_SUB[n] ?? '')).join('');
    this.lobby.show(why === 'create'
      ? `<h2>Tarafını seç</h2><p>Arkadaşın karşı cepheden oynar. Kurallar ve birlikler iki tarafta aynı; askerlerin kıyafeti ve bayraklar değişir.</p>
        <div class="lrow">${natBtn('tr', 've destekçileri')}</div>
        <h3>İtilaf Devletleri</h3><div class="lrow nats">${ally}</div>
        <div class="lrow"><button class="act alt" data-on="back">Geri</button></div>`
      : `<h2>Rakibin Osmanlı</h2><p>İtilaf Devletleri’nden ülkeni seç.</p><div class="lrow nats">${ally}</div>
        <div class="lrow"><button class="act alt" data-on="quit">Vazgeç</button></div>`);
  }

  /** Odaya bağlan. tok verilirse maçtaki koltuğa geri dönülür; nat: oda kurarken seçilen ülke. */
  private connect(code: string, tok = '', nat: Nation | null = null) {
    this.close(); this.code = code; this.tok = tok; this.nat = nat; this.over = false; this.lc = null; this.tries = 0;
    this.lobby.show(`<h2>${tok ? 'Maça dönülüyor…' : 'Bağlanılıyor…'}</h2><p>Oda <b class="ocode">${esc(code)}</b></p><div class="lrow"><button class="act alt" data-on="quit">Vazgeç</button></div>`);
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
        this.lobby.show(`<h2>Bağlantı koptu</h2><p>Yeniden bağlanılıyor… (${this.tries + 1}/${RETRY.length})</p><div class="lrow"><button class="act alt" data-on="quit">Maçı bırak</button></div>`);
        this.retry = window.setTimeout(() => { this.retry = null; this.dial(); }, RETRY[this.tries++]);
      } else this.end('Sunucu bağlantısı koptu.');
    });
  }

  private msg(m: ServerMsg) {
    if (m.t === 'hello') {
      this.me = m.p; this.tok = m.tok; saveSeat({ code: this.code, tok: m.tok });
      if (m.re) return; // maça dönüş: ardından start gelir
      if (!this.nat && m.foe === 'tr') { this.pick('join'); return; } // rakip Osmanlı: ülkeni seç
      if (!this.nat && m.foe) { this.lobby.show(`<h2>Maç başlıyor…</h2><p>Rakibin ${NATION_NAME[m.foe]}; sen Osmanlı komutanısın.</p>`); return; }
      this.lobby.show(`<h2>Rakip bekleniyor</h2>
        <p>${this.nat ? `Tarafın: <b>${NATION_NAME[this.nat]}</b>. ` : ''}Arkadaşın ${this.nat && !allied(this.nat) ? 'İtilaf ülkelerinden birini seçerek' : 'Osmanlı tarafında'} katılacak.</p>
        <p>Oda kodu: <b class="ocode">${esc(m.code)}</b></p>
        <p>Kodu ya da bağlantıyı arkadaşına gönder. Katıldığı anda oyun başlar.</p>
        <div class="lrow"><button class="act" data-on="copy">Bağlantıyı kopyala<span>${esc(location.host)}/?oda=${esc(m.code)}</span></button><button class="act alt" data-on="quit">Vazgeç</button></div>`);
    } else if (m.t === 'start') {
      this.tries = 0;
      if (m.re && this.lc) { this.lobby.hide(); return; } // ağ kopmuştu, oyun elimizde: durumu rakipten gelince düzelir
      const me = this.me, st = createGame(m.front, m.seed); // geri dönüşte boş oyun: rakibin durumu (snap) birazdan yüklenir
      st.nat = m.nat; this.nat = m.nat[me];
      this.lc = new LockstepClient(st, me, c => this.ws?.send(JSON.stringify(c)));
      this.lobby.hide(); history.replaceState(null, '', location.pathname + location.hash); // ?oda= adresten silinsin: yenileyince eski odaya girmesin
      this.on.start(st, me);
    } else if (m.t === 'wait') {
      this.lobby.show(`<h2>Rakibin bağlantısı koptu</h2><p>Oyun durdu. Dönmesi ${Math.round(m.ms / 1000)} saniye beklenir; dönmezse zafer senin.</p><div class="lrow"><button class="act alt" data-on="quit">Maçı bırak</button></div>`);
    } else if (m.t === 'back') this.lobby.hide();
    else if (m.t === 'left') this.end('Rakip oyundan ayrıldı.', true);
    else if (m.t === 'error') this.end(m.msg);
    else this.lc?.receive(m);
  }

  /** Oyuncunun emri (oyun sürerken). */
  issue(c: CommandBody) { if (this.playing) this.lc!.issue(c); }

  /** Oyun bitti: sonucu göster. */
  finish(st: GameState) {
    if (this.over || !this.lc) return;
    const won = st.winner === this.lc.me;
    // bye yollanmaz: rakip birkaç kare geride olabilir, ‘rakip ayrıldı’ haberi onun kendi sonucunun önüne geçmesin
    this.close(); this.end(won ? 'Karşı karargâh düştü.' : 'Karargâhın düştü.', won, table(st, this.lc.me));
  }

  private end(why: string, won?: boolean, extra = '') {
    this.over = true; this.bye(); saveSeat(null);
    const title = won === undefined ? 'Bağlantı bitti' : won ? 'Zafer!' : 'Yenilgi';
    this.lobby.show(`<h2>${title}</h2><p>${esc(why)}</p>${extra}
      <div class="lrow"><button class="act main" data-on="again">Yeni düello</button><button class="act alt" data-on="quit">Ana menü</button></div>`);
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
