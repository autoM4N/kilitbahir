// İstemci tarafı kilitli adım (sunucu tarafı: room.ts). Taşımadan bağımsızdır: mesajları dışarıdan alır, gönderilecekleri send ile verir.
// DOM, zaman ve rastgelelik kullanmaz; testte sahte ağla da, tarayıcıda WebSocket ile de aynen çalışır.
import { checksum, step } from '../sim/game';
import { loadGame, saveGame } from '../sim/save';
import type { CommandBody, GameState, Pid, Side } from '../sim/types';
import { HASH_EVERY, type ClientMsg, type Frame, type ServerMsg } from './protocol';

/** İstemcinin geriye dönük sakladığı kare sayısı: eşitlemede anlık görüntüden sonrasını yeniden oynatmak için. */
const KEEP = 600;

/** İstemci: kareleri sırayla uygular; kendi komutlarını yalnızca sunucuya yollar. */
export class LockstepClient {
  /** Uygulanan kare sayısı (bir sonraki beklenen kare numarası). */
  n = 0;
  /** Eşitleme dönemi (sunucudan). */
  e = 0;
  /** Sunucu ayrışma bildirdiyse karesi; durum düzelince −1. */
  desync = -1;
  private buf = new Map<number, Frame>();
  private past = new Map<number, Frame>();
  /** Sonucu sunucuya bildirdik mi (oyun bizde bittiğinde bir kez). */
  private told = false;
  constructor(public st: GameState, public readonly me: Pid, private send: (m: ClientMsg) => void) {}

  /** Oyuncunun emri: yerelde uygulanmaz, sunucudan kare olarak geri gelince uygulanır. */
  issue(cmd: CommandBody) { this.send({ t: 'cmd', cmd }); }

  receive(m: ServerMsg) {
    if (m.t === 'frame') { if (m.f.n >= this.n) this.buf.set(m.f.n, m.f); }
    else if (m.t === 'desync') this.desync = m.n;
    else if (m.t === 'need') this.send({ t: 'snap', n: this.n, data: saveGame(this.st) }); // birinin durumu yenilenecek: bizimki esas alınır
    else if (m.t === 'epoch') { this.e = m.e; this.desync = -1; }
    else if (m.t === 'snap') { this.e = m.e; this.restore(m.n, m.data); }
  }

  /** Elde sıradaki kare kaç tane var (çizim hızını ayarlamak için: çok birikirse hızlanılır). */
  get ready() { let k = 0; while (this.buf.has(this.n + k)) k++; return k; }

  /** En çok max kare ilerler; ilerlenen kare sayısını döner. Sıradaki kare gelmediyse bekler (0). */
  advance(max = 1) {
    let k = 0;
    while (k < max) {
      const f = this.buf.get(this.n); if (!f) break;
      this.buf.delete(this.n); this.past.set(this.n, f); this.past.delete(this.n - KEEP);
      step(this.st, f.cmds);
      this.n++; k++;
      if (this.n % HASH_EVERY === 0) this.send({ t: 'hash', n: this.n, h: checksum(this.st), e: this.e });
      if (this.st.winner !== undefined && !this.told) { this.told = true; this.send({ t: 'end', n: this.n, win: this.st.winner as Side }); }
    }
    return k;
  }

  /**
   * Başka bir oyuncunun durumunu yükle (ayrışmadan ya da geri dönüşten sonra). n: o durumda uygulanmış kare sayısı.
   * Biz o kareden ilerideysek aradaki kareler geçmişten yeniden kuyruğa girer ve aynen tekrar oynanır.
   */
  restore(n: number, data: string) {
    for (const [k, f] of this.past) if (k >= n) this.buf.set(k, f);
    for (const k of [...this.buf.keys()]) if (k < n) this.buf.delete(k);
    this.past.clear();
    this.st = loadGame(data); this.n = n; this.desync = -1; this.told = this.st.winner !== undefined;
  }
}
