// Cloudflare Worker: statik oyunu sunar, /api/oda/KOD adresinde düello odalarına WebSocket açar.
// Her oda bir Durable Object’tir (DuelRoom): aynı koddaki iki oyuncu dünyanın neresinde olursa olsun aynı nesneye bağlanır.
// Oda simülasyonu koşturmaz; yalnızca komutları 100 ms’lik karelere toplar ve iki oyuncuya yayınlar (src/net/room.ts).
import { DurableObject } from 'cloudflare:workers';
import { PROTO_V, allied, isCode, isNation, parseClientMsg, type ErrCode, type ServerMsg } from '../src/net/protocol';
import { Room } from '../src/net/room';
import { CFG } from '../src/sim/config';
import type { Nation, Side } from '../src/sim/types';

export interface Env {
  ROOMS: DurableObjectNamespace<DuelRoom>;
  ASSETS: Fetcher;
}

/** Tek kişi bu kadar beklerse oda kapanır (ms). */
const WAIT_MS = 15 * 60_000;
/** Maç sırasında bağlantısı kopan oyuncunun geri dönmesi için beklenen süre (ms). Bu sırada oyun durur. */
const BACK_MS = 60_000;
/** Bir maçın en uzun süresi (ms): unutulmuş sekmeler odayı sonsuza dek açık tutmasın. */
const MAX_GAME_MS = 3 * 3600_000;

const newTok = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

export class DuelRoom extends DurableObject<Env> {
  private socks: [WebSocket | null, WebSocket | null] = [null, null];
  /** Koltuk anahtarları: bağlantısı kopan oyuncu aynı koltuğa bununla döner. */
  private toks: [string, string] = ['', ''];
  /** Oyuncuların ülkeleri. İkisi karşı cephelerden olmalı (biri Osmanlı, öteki İtilaf). */
  private nats: [Nation | null, Nation | null] = [null, null];
  private room: Room | null = null;
  private seed = 0;
  private timer: number | null = null;
  private guard: number | null = null;
  private back: number | null = null;
  private code = '';

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket bekleniyor', { status: 426 });
    const url = new URL(req.url);
    this.code = url.pathname.split('/').pop() ?? '';
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const reply = () => new Response(null, { status: 101, webSocket: client });
    const refuse = (msg: string, code: ErrCode) => { this.post(ws, { t: 'error', msg, code }); ws.close(4000, 'reddedildi'); return reply(); };

    if (Number(url.searchParams.get('v')) !== PROTO_V) return refuse('Oyunun sürümü rakibinkinden farklı. Sayfayı yenileyin.', 'version');
    const tok = url.searchParams.get('tok') ?? '';
    const re: Side | -1 = tok && tok === this.toks[0] ? 0 : tok && tok === this.toks[1] ? 1 : -1;
    if (re !== -1 && this.room) return this.rejoin(re, ws), reply();
    if (this.room) return refuse('Bu odada oyun sürüyor. Yeni bir oda kurun.', 'running');
    const p: Side | -1 = !this.socks[0] ? 0 : !this.socks[1] ? 1 : -1;
    if (p === -1) return refuse('Oda dolu.', 'full');

    this.seat(p, ws); this.toks[p] = newTok();
    // ülke: kurucu adreste seçip gelir (?nat=). Katılan seçmeden gelir: rakip İtilaf’sa Osmanlı olur, rakip Osmanlı’ysa ülkesini seçer (nat mesajı).
    const q = url.searchParams.get('nat'), o = this.nats[p ? 0 : 1];
    this.nats[p] = isNation(q) && (!o || allied(q) !== allied(o)) ? q : o ? (allied(o) ? 'tr' : null) : 'tr';
    if (o === null && this.socks[p ? 0 : 1] && !allied(this.nats[p]!)) this.post(this.socks[p ? 0 : 1]!, { t: 'hello', p: p ? 0 : 1, code: this.code, tok: this.toks[p ? 0 : 1], foe: 'tr' }); // bekleyen seçmemişse artık seçsin
    this.post(ws, { t: 'hello', p, code: this.code, tok: this.toks[p], ...(o ? { foe: o } : {}) });

    if (!this.ready()) { this.clear('guard'); this.guard = setTimeout(() => this.reset('Rakip gelmedi, oda kapandı.', 'noFoe'), WAIT_MS); }
    return reply();
  }

  /** Bağlantıyı p koltuğuna oturtur (mesajlar oyuna, kapanış leave’e gider). */
  private seat(p: Side, ws: WebSocket) {
    this.socks[p] = ws;
    ws.addEventListener('message', e => {
      if (this.socks[p] !== ws || typeof e.data !== 'string') return;
      const m = parseClientMsg(e.data); if (!m) return;
      if (m.t === 'bye') { if (this.room) this.quit(p); else ws.close(1000, 'çıktı'); }
      else if (m.t === 'nat') { // maç öncesi ülke seçimi: rakibin karşı cephesinden olmalı
        const o = this.nats[p ? 0 : 1];
        if (!this.room && !this.nats[p] && o && allied(m.nat) !== allied(o)) { this.nats[p] = m.nat; this.ready(); }
      } else this.room?.receive(p, m);
    });
    const gone = () => this.leave(p, ws);
    ws.addEventListener('close', gone); ws.addEventListener('error', gone);
  }

  /** İki oyuncu da geldi ve ülkeleri belliyse maçı başlatır. Başladıysa true. */
  private ready() {
    if (this.room) return true;
    if (!this.socks[0] || !this.socks[1] || !this.nats[0] || !this.nats[1]) return false;
    this.begin(); return true;
  }

  /** İki oyuncu da geldi: tohumu seç, oyunu başlat, kareleri yayınlamaya başla. */
  private begin() {
    this.seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1 || 1;
    this.room = new Room((to, m) => {
      const s = JSON.stringify(m);
      for (const p of to === 'all' ? [0, 1] as const : [to]) { try { this.socks[p]?.send(s); } catch { /* kapanmış */ } }
    });
    for (const ws of this.socks) if (ws) this.post(ws, { t: 'start', front: 'duello', seed: this.seed, nat: this.nations() });
    this.run();
    this.clear('guard'); this.guard = setTimeout(() => this.reset('Maç süresi doldu.', 'timeUp'), MAX_GAME_MS);
  }

  private nations(): [Nation, Nation] { return [this.nats[0] ?? 'tr', this.nats[1] ?? 'gb']; }

  private run() { if (this.timer === null) this.timer = setInterval(() => this.room?.tick(), CFG.TICK_MS); }

  /**
   * Maça geri dönüş (sayfa yenilendi ya da ağ koptu). Oyunu baştan kurar, durumunu rakipten alır (Room.refresh).
   * Eski bağlantı hâlâ açık görünüyorsa (kopuş henüz fark edilmediyse) yenisi onun yerine geçer.
   */
  private rejoin(p: Side, ws: WebSocket) {
    const old = this.socks[p]; this.socks[p] = null; try { old?.close(4002, 'yeni bağlantı'); } catch { /* zaten kapalı */ }
    this.seat(p, ws);
    this.post(ws, { t: 'hello', p, code: this.code, tok: this.toks[p], re: true });
    this.post(ws, { t: 'start', front: 'duello', seed: this.seed, nat: this.nations(), re: true });
    const other = this.socks[p ? 0 : 1];
    if (!other) return; // rakip de kopmuş: o dönünce ikisi de devam eder
    this.clear('back'); this.post(other, { t: 'back', p });
    this.room!.refresh(p); this.run();
  }

  /** Bir bağlantı kapandı. Maç sürüyorsa kareler durur, rakibe haber verilir ve dönmesi BACK_MS beklenir. */
  private leave(p: Side, ws: WebSocket) {
    if (this.socks[p] !== ws) return;
    this.socks[p] = null;
    if (!this.socks[0] && !this.socks[1]) { this.reset(); return; }
    if (!this.room) { this.toks[p] = ''; this.nats[p] = null; return; } // maç başlamadan çıktı: koltuk boşalır
    this.clear('timer');
    this.post(this.socks[p ? 0 : 1]!, { t: 'wait', p, ms: BACK_MS });
    this.clear('back'); this.back = setTimeout(() => this.quit(p), BACK_MS);
  }

  /** p maçtan çıktı (bilerek ya da dönmedi): rakibe haber ver, odayı kapat. */
  private quit(p: Side) {
    const other = this.socks[p ? 0 : 1];
    if (other) this.post(other, { t: 'left', p });
    this.reset();
  }

  private clear(k: 'timer' | 'guard' | 'back') {
    const id = this[k]; if (id === null) return;
    if (k === 'timer') clearInterval(id); else clearTimeout(id);
    this[k] = null;
  }

  /** Odayı kapatır: kalan bağlantılara (varsa) sebebi yazar, durumu temizler. Aynı kod sonra yeniden kullanılabilir. */
  private reset(msg?: string, code?: ErrCode) {
    this.clear('timer'); this.clear('guard'); this.clear('back');
    const socks = this.socks; this.socks = [null, null]; this.toks = ['', '']; this.nats = [null, null]; this.room = null;
    for (const ws of socks) if (ws) { if (msg) this.post(ws, { t: 'error', msg, code }); try { ws.close(4001, 'kapandı'); } catch { /* zaten kapalı */ } }
  }

  private post(ws: WebSocket, m: ServerMsg) { try { ws.send(JSON.stringify(m)); } catch { /* kapanmış */ } }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), m = url.pathname.match(/^\/api\/oda\/([A-Z0-9]+)$/);
    if (m) {
      if (!isCode(m[1])) return new Response('Geçersiz oda kodu', { status: 400 });
      return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    }
    if (url.pathname.startsWith('/api/')) return new Response('Bulunamadı', { status: 404 });
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
