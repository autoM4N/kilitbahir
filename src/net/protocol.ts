// Çok oyunculu maç mesajları (1v1’den 4v4’e). Taşıma (WebSocket, test içi sahte ağ) bu dosyayı bilmez; düz JSON taşınır.
//
// Model: sunucu üzerinden kilitli adım (server-stamped lockstep).
// - İstemci komutunu sunucuya yollar, kendisi uygulamaz.
// - Sunucu her 100 ms’de bir “kare” (frame) yayınlar: o arada gelen komutlar, gönderen oyuncu damgasıyla (p).
//   Sunucunun kendi komutları (bağlantısı kopanın birliklerini devretmek, takımın maçı bırakması) p = SYS ile aynı karelere girer.
// - Bütün istemciler kareleri aynı sırayla step()’e verir. Simülasyon belirlenimci olduğundan durumlar aynı kalır.
// - Her HASH_EVERY karede istemciler checksum yollar; sunucu çoğunluğa bakar. Çoğunluktan ayrışan oyuncunun durumu
//   çoğunluktaki bir oyuncudan istenip ona aktarılır ve “dönem” (e) bir artar. Eski dönemden kalan checksum’lar yok sayılır.
// - Bağlantısı kopan oyuncu hesabıyla aynı odaya geri döner. Oyun durmaz (takımında bağlı kimse kalmadıysa durur):
//   dönen oyuncunun durumu bağlı bir oyuncudan istenir (need → snap) ve aradaki kareler geçmişten yeniden yollanır.
// - Oyun bitince istemciler sonucu (kazanan takım) bildirir; sunucu çoğunluğun dediğini kabul eder ve sıralamayı günceller.
import { CFG } from '../sim/config';
import type { CommandBody, FrontId, Nation, Pid, Side, SysCommand } from '../sim/types';

/** Protokol sürümü. Simülasyon ya da mesajlar değişince artırılır: farklı sürümlü istemciler aynı odaya giremez (ayrışırlardı). */
export const PROTO_V = 4;

/** Ülkeler. Osmanlı taraf 0, ötekiler İtilaf (taraf 1). Ülke yalnızca görünümü değiştirir. */
export const NATIONS: readonly Nation[] = ['tr', 'gb', 'fr', 'au', 'nz'];
/** Sunucu hata kodu: istemci kendi dilinde gösterir (msg Türkçe yedektir). */
export type ErrCode = 'version' | 'running' | 'full' | 'noFoe' | 'timeUp' | 'auth' | 'kicked';
export const isNation = (s: unknown): s is Nation => typeof s === 'string' && (NATIONS as readonly string[]).includes(s);
/** İtilaf’tan mı (Osmanlı değil). */
export const allied = (n: Nation) => n !== 'tr';
/** Takımın varsayılan ülkesi. */
export const teamNat = (team: Side, n?: Nation | null): Nation => team ? (n && allied(n) ? n : 'gb') : 'tr';
/** Kaç karede bir checksum karşılaştırılır (5 sn). */
export const HASH_EVERY = 50;
/** Takım büyüklüğü: 1v1 … 4v4 (en çok 8 oyuncu). */
export const MAX_TEAM = 4;
/** Oda kodu: karıştırılması kolay harfler (0/O, 1/I/L) yok. */
export const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CODE_LEN = 5;
export const isCode = (s: string) => s.length === CODE_LEN && [...s].every(c => CODE_ABC.includes(c));

/** Bir karede uygulanacak komutlar. p’yi sunucu yazar; istemcinin yazdığı yok sayılır. */
export interface Frame { n: number; cmds: ((CommandBody | SysCommand) & { p: Pid })[] }

/** Lobide bir oyuncu. pts: sıralama puanı, games: oynadığı dereceli maç (rütbe için). */
export interface Seat { uid: number; name: string; team: Side; nat: Nation; pts: number; games: number; on: boolean }
/** Maçtaki bir oyuncu (oyuncu numarası dizideki yeri). */
export interface PlayerInfo { uid: number; name: string; team: Side; nat: Nation; pts: number; games: number }
/** Maç sonunda bir oyuncunun puan değişimi. */
export interface RankDelta { uid: number; name: string; before: number; after: number; games: number; left: boolean; won: boolean }

/** İstemciden sunucuya. */
export type ClientMsg =
  | { t: 'cmd'; cmd: CommandBody }
  | { t: 'hash'; n: number; h: number; e: number }
  | { t: 'snap'; n: number; data: string } // istenen tam durum (n: o ana kadar uygulanan kare)
  | { t: 'team'; team: Side }              // lobide takım değiştir
  | { t: 'nat'; nat: Nation }              // lobide ülkemi seçtim (İtilaf takımındaysa)
  | { t: 'go' }                            // kurucu: maçı başlat
  | { t: 'kick'; uid: number }             // kurucu: oyuncuyu lobiden çıkar
  | { t: 'end'; n: number; win: Side }     // oyun bende bitti: kazanan takım
  | { t: 'bye' };                          // bilerek çıkıyorum: geri dönmem beklenmesin

/** Sunucudan istemciye. */
export type ServerMsg =
  | { t: 'hello'; code: string; uid: number; re?: boolean }  // bağlandın (re: süren maça geri döndün; ardından start gelir)
  | { t: 'lobby'; code: string; size: number; ranked: boolean; host: number; seats: Seat[] } // lobinin durumu (her değişiklikte)
  | { t: 'start'; front: FrontId; seed: number; me: Pid; pl: PlayerInfo[]; ranked: boolean; re?: boolean } // oyunu kur; me: senin oyuncu numaran
  | { t: 'frame'; f: Frame }
  | { t: 'desync'; n: number }
  | { t: 'need' }                                     // tam durumunu yolla (biri geri döndü ya da ayrıştı)
  | { t: 'snap'; n: number; data: string; e: number } // bu durumu yükle, sonraki kareler arkadan gelir
  | { t: 'epoch'; e: number }                          // eşitleme tamam, yeni dönem
  | { t: 'gone'; p: Pid; ms: number }                 // p’nin bağlantısı koptu; ms içinde dönmezse birlikleri takım arkadaşına geçer
  | { t: 'wait'; p: Pid; ms: number }                 // p’nin takımında bağlı kimse kalmadı: oyun durdu, ms boyunca beklenir
  | { t: 'back'; p: Pid }                              // p geri döndü
  | { t: 'left'; p: Pid }                              // p maçı bıraktı (bilerek ya da dönmedi): kaybetmiş sayılır
  | { t: 'result'; win: Side | null; ranked: boolean; deltas: RankDelta[] } // sunucunun kabul ettiği sonuç ve puan değişimleri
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
    case 'recon': return num(o.x) && num(o.y) ? { t: 'recon', x: o.x, y: o.y } : null;
    case 'ability': return { t: 'ability' };
    case 'train': return int(o.bid) && key(CFG.U, o.k) ? { t: 'train', bid: o.bid, k: o.k as keyof typeof CFG.U } : null;
    case 'cancel': case 'demolish': case 'upgrade': return int(o.bid) ? { t: o.t, bid: o.bid } : null;
    case 'rally': return int(o.bid) && num(o.x) && num(o.y) && int(o.node) ? { t: 'rally', bid: o.bid, x: o.x, y: o.y, node: o.node } : null;
    default: return null; // start, decide, tanri: çok oyunculuda yok; ctl, gg: yalnızca sunucu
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
  if (m.t === 'go') return { t: 'go' };
  if (m.t === 'nat') return isNation(m.nat) ? { t: 'nat', nat: m.nat } : null;
  if (m.t === 'team') return m.team === 0 || m.team === 1 ? { t: 'team', team: m.team } : null;
  if (m.t === 'kick') return int(m.uid) ? { t: 'kick', uid: m.uid } : null;
  if (m.t === 'end') return int(m.n) && (m.win === 0 || m.win === 1) ? { t: 'end', n: m.n, win: m.win } : null;
  return null;
}
