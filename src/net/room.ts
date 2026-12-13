// Sunucu odası: komutları toplar, her tick’te kare yayınlar, checksum’ları karşılaştırır.
// Simülasyonu koşturmaz (yalnızca komut taşır); bu yüzden Worker’a simülasyon girmez, oda hafif kalır.
// Bir oyuncunun durumu yenilenecekse (ayrışma ya da geri dönüş) durum öbür oyuncudan istenir ve aktarılır.
import type { Side } from '../sim/types';
import type { ClientMsg, Frame, ServerMsg } from './protocol';

/** Bir oyuncunun tek karede gönderebileceği en çok komut (taşkını önler; insan elinin çok üstünde). */
export const MAX_CMDS_PER_FRAME = 40;
/** Sunucunun sakladığı son kareler: aktarılan durumdan sonrasını yeniden yollamak için (60 sn). */
const KEEP = 600;

export class Room {
  private n = 0;
  private queue: Frame['cmds'] = [];
  private count: [number, number] = [0, 0];
  private hashes = new Map<number, [number?, number?]>();
  private hist: Frame[] = [];
  /** Durumu yenilenecek oyuncu (yoksa null). Öbür oyuncu kendi durumunu yollayana kadar bekler. */
  want: Side | null = null;
  /** Eşitleme dönemi: her durum aktarımında bir artar. */
  epoch = 0;
  /** Bu dönemde bildirilen ayrışmanın karesi (yoksa −1). Toplam ayrışma sayısı desyncs’te. */
  desyncAt = -1;
  desyncs = 0;
  constructor(private send: (to: Side | 'all', m: ServerMsg) => void) {}

  /** Yayınlanan kare sayısı. */
  get frames() { return this.n; }

  /** p’nin durumu yenilenmeli (ör. bağlantısı kopup geri döndü): öbür oyuncudan durumunu iste. */
  refresh(p: Side) { this.want = p; this.send(p ? 0 : 1, { t: 'need' }); }

  /** Bir oyuncudan (doğrulanmış) mesaj geldi. p’yi bağlantı söyler (kim olduğu), mesajın içeriği değil. */
  receive(p: Side, m: ClientMsg) {
    if (m.t === 'cmd') { if (this.count[p]++ < MAX_CMDS_PER_FRAME) this.queue.push({ ...m.cmd, p } as Frame['cmds'][number]); }
    else if (m.t === 'hash') {
      if (m.e !== this.epoch || this.want !== null) return; // eski dönemden ya da aktarım sürerken: yok say
      const e = this.hashes.get(m.n) ?? []; e[p] = m.h; this.hashes.set(m.n, e);
      if (e[0] === undefined || e[1] === undefined) return;
      this.hashes.delete(m.n);
      if (e[0] !== e[1]) { this.desyncAt = m.n; this.desyncs++; this.send('all', { t: 'desync', n: m.n }); this.refresh(1); } // oyuncu 0’ın durumu esas
    } else if (m.t === 'snap' && this.want !== null && p !== this.want) {
      // durum geldi: yenilenecek oyuncuya aktar, sonrasındaki kareleri arkadan yolla; yeni dönem başlar
      const w = this.want; this.want = null; this.epoch++; this.desyncAt = -1; this.hashes.clear();
      this.send(w, { t: 'snap', n: m.n, data: m.data, e: this.epoch });
      for (const f of this.hist) if (f.n >= m.n) this.send(w, { t: 'frame', f });
      this.send(p, { t: 'epoch', e: this.epoch });
    }
    if (this.hashes.size > 200) this.hashes.clear(); // tek taraflı kalmış eski girdiler birikmesin
  }

  /** 100 ms’de bir çağrılır: biriken komutları tek kare olarak yayınlar. */
  tick() {
    const f: Frame = { n: this.n++, cmds: this.queue };
    this.queue = []; this.count = [0, 0];
    this.hist.push(f); if (this.hist.length > KEEP) this.hist.shift();
    this.send('all', { t: 'frame', f });
    return f;
  }
}
