// Sunucu odası: komutları toplar, her tick’te kare yayınlar, checksum’ları çoğunluğa göre karşılaştırır, sonucu oylatır.
// Simülasyonu koşturmaz (yalnızca komut taşır); bu yüzden Worker’a simülasyon girmez, oda hafif kalır.
// Bir oyuncunun durumu yenilenecekse (ayrışma ya da geri dönüş) durum bağlı başka bir oyuncudan istenir ve aktarılır.
// Kimin bağlı olduğunu oda bilmez; sahibi (Durable Object ya da test) setAlive ile söyler.
import { SYS } from '../sim/world';
import type { Pid, Side, SysCommand } from '../sim/types';
import type { ClientMsg, Frame, ServerMsg } from './protocol';

/** Bir oyuncunun tek karede gönderebileceği en çok komut (taşkını önler; insan elinin çok üstünde). */
export const MAX_CMDS_PER_FRAME = 40;
/** Sunucunun sakladığı son kareler: aktarılan durumdan sonrasını yeniden yollamak için (60 sn). */
const KEEP = 600;

export class Room {
  private n = 0;
  private queue: Frame['cmds'] = [];
  private count: number[];
  private hashes = new Map<number, Map<Pid, number>>();
  private hist: Frame[] = [];
  /** Bağlı oyuncular. Bağlı olmayanın checksum’ı ve oyu beklenmez, ondan durum istenmez. */
  alive: boolean[];
  /** Durumu yenilenecek oyuncular. Bir kaynak oyuncu kendi durumunu yollayınca hepsine aktarılır. */
  want = new Set<Pid>();
  /** Durumu istenen oyuncu (yoksa −1). */
  private src: Pid = -1;
  /** Eşitleme dönemi: her durum aktarımında bir artar. */
  epoch = 0;
  /** Bu dönemde bildirilen ayrışmanın karesi (yoksa −1). Toplam ayrışma sayısı desyncs’te. */
  desyncAt = -1;
  desyncs = 0;
  /** Oyun sonu bildirimleri: oyuncu → kazanan takım. */
  votes = new Map<Pid, Side>();

  constructor(readonly players: number, private send: (to: Pid | 'all', m: ServerMsg) => void) {
    this.count = Array.from({ length: players }, () => 0);
    this.alive = Array.from({ length: players }, () => true);
  }

  /** Yayınlanan kare sayısı. */
  get frames() { return this.n; }

  /** Bağlantı durumu değişti. Kaynak oyuncu koptuysa durum başka birinden istenir. */
  setAlive(p: Pid, on: boolean) {
    this.alive[p] = on;
    if (!on) { this.want.delete(p); this.votes.delete(p); if (this.src === p) { this.src = -1; this.ask(); } }
  }

  /** p’nin durumu yenilenmeli (bağlantısı kopup geri döndü ya da ayrıştı): bağlı başka bir oyuncudan durum iste. */
  refresh(p: Pid) { this.want.add(p); this.ask(); }

  /** Henüz kaynak yoksa durumu çoğunluktaki ilk bağlı oyuncudan iste. */
  private ask(prefer: Pid[] = []) {
    if (this.src !== -1 || !this.want.size) return;
    const ok = (q: Pid) => this.alive[q] && !this.want.has(q);
    const q = prefer.find(ok) ?? this.alive.findIndex((_, i) => ok(i));
    if (q < 0) return; // herkes ya kopuk ya bekliyor: biri dönünce yeniden denenir
    this.src = q; this.send(q, { t: 'need' });
  }

  /** Sunucunun kendi komutu: bir sonraki kareye girer. */
  sys(c: SysCommand) { this.queue.push({ ...c, p: SYS }); }

  /** Bir oyuncudan (doğrulanmış) mesaj geldi. p’yi bağlantı söyler (kim olduğu), mesajın içeriği değil. */
  receive(p: Pid, m: ClientMsg) {
    if (p < 0 || p >= this.players) return;
    if (m.t === 'cmd') { if (this.count[p]++ < MAX_CMDS_PER_FRAME) this.queue.push({ ...m.cmd, p } as Frame['cmds'][number]); }
    else if (m.t === 'hash') {
      if (m.e !== this.epoch || this.want.size || !this.alive[p]) return; // eski dönemden ya da aktarım sürerken: yok say
      const e = this.hashes.get(m.n) ?? new Map<Pid, number>(); e.set(p, m.h); this.hashes.set(m.n, e);
      this.judge(m.n);
    } else if (m.t === 'snap' && p === this.src) {
      // durum geldi: bekleyenlere aktar, sonrasındaki kareleri arkadan yolla; yeni dönem başlar
      this.src = -1; this.epoch++; this.desyncAt = -1; this.hashes.clear();
      const ws = [...this.want]; this.want.clear();
      for (const w of ws) {
        this.send(w, { t: 'snap', n: m.n, data: m.data, e: this.epoch });
        for (const f of this.hist) if (f.n >= m.n) this.send(w, { t: 'frame', f });
      }
      for (let q = 0; q < this.players; q++) if (!ws.includes(q) && this.alive[q]) this.send(q, { t: 'epoch', e: this.epoch });
    } else if (m.t === 'end') this.votes.set(p, m.win);
    if (this.hashes.size > 200) this.hashes.clear(); // eksik kalmış eski girdiler birikmesin
  }

  /** n karesinin checksum’ları tamamsa çoğunluğa bak; çoğunluktan ayrışanların durumunu yenile. */
  private judge(n: number) {
    const e = this.hashes.get(n)!, need = this.alive.filter((a, q) => a && !this.want.has(q)).length;
    if (e.size < need) return;
    this.hashes.delete(n);
    const groups = new Map<number, Pid[]>();
    for (const [q, h] of e) { if (!this.alive[q]) continue; const g = groups.get(h) ?? []; g.push(q); groups.set(h, g); }
    if (groups.size < 2) return;
    // en kalabalık grup esastır; eşitlikte en küçük oyuncu numarasını içeren (1v1’de oyuncu 0)
    const best = [...groups.values()].sort((a, b) => b.length - a.length || Math.min(...a) - Math.min(...b))[0];
    this.desyncAt = n; this.desyncs++;
    this.send('all', { t: 'desync', n });
    for (const g of groups.values()) if (g !== best) for (const q of g) this.want.add(q);
    this.ask([...best].sort((a, b) => a - b));
  }

  /**
   * Oyunun sonucu: bağlı oyuncuların hepsi bildirdiyse (ya da force ise) çoğunluğun dediği takım; anlaşma yoksa null.
   * Henüz karar verilemiyorsa undefined.
   */
  verdict(force = false): Side | null | undefined {
    const voters = this.alive.map((a, q) => a ? q : -1).filter(q => q >= 0);
    if (!this.votes.size || (!force && voters.some(q => !this.votes.has(q)))) return undefined;
    let w0 = 0, w1 = 0; for (const [q, w] of this.votes) if (this.alive[q]) { if (w) w1++; else w0++; }
    const all = w0 + w1;
    if (w0 * 2 > all) return 0;
    if (w1 * 2 > all) return 1;
    return null;
  }

  /** 100 ms’de bir çağrılır: biriken komutları tek kare olarak yayınlar. */
  tick() {
    const f: Frame = { n: this.n++, cmds: this.queue };
    this.queue = []; this.count.fill(0);
    this.hist.push(f); if (this.hist.length > KEEP) this.hist.shift();
    this.send('all', { t: 'frame', f });
    return f;
  }
}
