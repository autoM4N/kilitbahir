// Online düello mesajları. Taşıma (WebSocket, test içi sahte ağ) bu dosyayı bilmez; düz JSON taşınır.
//
// Model: sunucu üzerinden kilitli adım (server-stamped lockstep).
// - İstemci komutunu sunucuya yollar, kendisi uygulamaz.
// - Sunucu her 100 ms’de bir “kare” (frame) yayınlar: o arada gelen komutlar, gönderen oyuncu damgasıyla.
// - İki istemci de kareleri aynı sırayla step()’e verir. Simülasyon belirlenimci olduğundan durumlar aynı kalır.
// - Her HASH_EVERY karede istemciler checksum yollar; sunucu karşılaştırır.
// - Ayrışma (desync) olursa oyuncu 0’ın durumu oyuncu 1’e gönderilir ve “dönem” (e) bir artar.
//   Eski dönemden kalan checksum’lar yok sayılır; böylece yolda kalmış eski mesajlar yanlış alarm vermez.
// - Bağlantısı kopan oyuncu, koltuk anahtarıyla (tok) aynı odaya geri döner. O sırada kareler durur.
//   Sunucu oyunu tutmaz: dönen oyuncunun durumu karşı oyuncudan istenir (need → snap) ve aradaki kareler geçmişten yeniden yollanır.
import { CFG } from '../sim/config';
import type { CommandBody, FrontId, Nation, Side } from '../sim/types';

/** Protokol sürümü. Simülasyon ya da mesajlar değişince artırılır: farklı sürümlü iki istemci aynı odaya giremez (ayrışırlardı). */
export const PROTO_V = 3;

/** Düello ülkeleri. Osmanlı bir cephe, ötekiler İtilaf; iki oyuncu karşı cephelerden olmalı. */
export const NATIONS: readonly Nation[] = ['tr', 'gb', 'fr', 'au', 'nz'];
/** Sunucu hata kodu: istemci kendi dilinde gösterir (msg Türkçe yedektir). */
export type ErrCode = 'version' | 'running' | 'full' | 'noFoe' | 'timeUp';
export const isNation = (s: unknown): s is Nation => typeof s === 'string' && (NATIONS as readonly string[]).includes(s);
/** İtilaf’tan mı (Osmanlı değil). */
export const allied = (n: Nation) => n !== 'tr';
/** Kaç karede bir checksum karşılaştırılır (5 sn). */
export const HASH_EVERY = 50;
/** Oda kodu: karıştırılması kolay harfler (0/O, 1/I/L) yok. */
export const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CODE_LEN = 5;
export const isCode = (s: string) => s.length === CODE_LEN && [...s].every(c => CODE_ABC.includes(c));

/** Bir karede uygulanacak komutlar. p’yi sunucu yazar; istemcinin yazdığı yok sayılır. */
export interface Frame { n: number; cmds: (CommandBody & { p: Side })[] }

/** İstemciden sunucuya. */
export type ClientMsg =
  | { t: 'cmd'; cmd: CommandBody }
  | { t: 'hash'; n: number; h: number; e: number }
  | { t: 'snap'; n: number; data: string } // istenen tam durum (n: o ana kadar uygulanan kare)
  | { t: 'nat'; nat: Nation }              // ülkemi seçtim (odaya ülkesiz katılan, kurucu Osmanlı’ysa)
  | { t: 'bye' };                          // bilerek çıkıyorum: geri dönmem beklenmesin

/** Sunucudan istemciye. */
export type ServerMsg =
  | { t: 'hello'; p: Side; code: string; tok: string; re?: boolean; foe?: Nation } // bağlandın, oyuncu p’sin (re: maça geri döndün); tok ile geri dönülür. foe: rakibin ülkesi (seçtiyse)
  | { t: 'start'; front: FrontId; seed: number; nat: [Nation, Nation]; re?: boolean } // oyunu bu tohumla, bu ülkelerle kur (re: ardından snap gelecek)
  | { t: 'frame'; f: Frame }
  | { t: 'desync'; n: number }
  | { t: 'need' }                                     // tam durumunu yolla (rakip geri döndü ya da ayrışma oldu)
  | { t: 'snap'; n: number; data: string; e: number } // bu durumu yükle, sonraki kareler arkadan gelir
  | { t: 'epoch'; e: number }                          // oyuncu 0’a: eşitleme tamam, yeni dönem
  | { t: 'wait'; p: Side; ms: number }                // p’nin bağlantısı koptu: ms boyunca dönmesi beklenir, oyun durur
  | { t: 'back'; p: Side }                             // p geri döndü, oyun sürüyor
  | { t: 'left'; p: Side }                             // rakip ayrıldı (dönmedi)
  | { t: 'error'; msg: string; code?: ErrCode };

// ---- gelen mesajların doğrulanması (sunucuda) ----
// Kötü niyetli ya da bozuk bir istemci, karşı tarafın simülasyonunu çökertecek bir komut yollayabilir
// (ör. ids dizi değilse applyCmd hata fırlatır). Sunucu her komutu yalnızca bilinen alanlarla yeniden kurar.

const int = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && Math.abs(v) < 1e9;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7;
const ids = (v: unknown): v is number[] => Array.isArray(v) && v.length <= 200 && v.every(int);
const key = (o: object, v: unknown): v is string => typeof v === 'string' && Object.hasOwn(o, v);

/** Düelloda geçerli bir oyuncu komutu ise temiz bir kopyasını, değilse null döner. */
export function cleanCmd(c: unknown): CommandBody | null {
  if (!c || typeof c !== 'object') return null;
  const o = c as Record<string, unknown>;
  switch (o.t) {
    case 'move': case 'amove': return ids(o.ids) && num(o.x) && num(o.y) ? { t: o.t, ids: o.ids, x: o.x, y: o.y } : null;
    case 'bayonet': case 'mine': case 'dropoff': case 'stop': return ids(o.ids) ? { t: o.t, ids: o.ids } : null;
    case 'attack': return ids(o.ids) && int(o.target) ? { t: 'attack', ids: o.ids, target: o.target } : null;
    case 'gather': return ids(o.ids) && int(o.node) ? { t: 'gather', ids: o.ids, node: o.node } : null;
    case 'build': return ids(o.ids) && key(CFG.B, o.k) && int(o.tx) && int(o.ty) ? { t: 'build', ids: o.ids, k: o.k as keyof typeof CFG.B, tx: o.tx, ty: o.ty } : null;
    case 'help': case 'repair': return ids(o.ids) && int(o.bid) ? { t: o.t, ids: o.ids, bid: o.bid } : null;
    case 'train': return int(o.bid) && key(CFG.U, o.k) ? { t: 'train', bid: o.bid, k: o.k as keyof typeof CFG.U } : null;
    case 'cancel': case 'demolish': case 'upgrade': return int(o.bid) ? { t: o.t, bid: o.bid } : null;
    case 'rally': return int(o.bid) && num(o.x) && num(o.y) && int(o.node) ? { t: 'rally', bid: o.bid, x: o.x, y: o.y, node: o.node } : null;
    default: return null; // start, decide, tanri: düelloda yok
  }
}

/** Sunucuya gelen ham metni doğrular. Geçersizse null. */
export function parseClientMsg(raw: string): ClientMsg | null {
  if (raw.length > 4_000_000) return null;
  let m: Record<string, unknown>;
  try { m = JSON.parse(raw); } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  if (m.t === 'cmd') { if (raw.length > 8000) return null; const cmd = cleanCmd(m.cmd); return cmd ? { t: 'cmd', cmd } : null; }
  if (m.t === 'hash') return int(m.n) && int(m.h) && int(m.e) ? { t: 'hash', n: m.n, h: m.h, e: m.e } : null;
  if (m.t === 'snap') return int(m.n) && typeof m.data === 'string' ? { t: 'snap', n: m.n, data: m.data } : null;
  if (m.t === 'bye') return { t: 'bye' };
  if (m.t === 'nat') return isNation(m.nat) ? { t: 'nat', nat: m.nat } : null;
  return null;
}
