import { locale } from '../i18n';
import type { BuildingKind, GameState, Pid, Side } from '../sim';

/** İstemciye özel durum: seçim, kamera, hız. Simülasyona girmez (online’da her oyuncunun kendi seçimi olur). */
export interface ClientState {
  st: GameState;
  /** Bu ekrandaki oyuncu: hikâyede hep 0, çok oyunculuda sunucunun verdiği oyuncu numarası. */
  me: Pid;
  /** Oyuncunun tarafı (takımı): sis, dost ve düşman buna göre. */
  team: Side;
  /** Çevrimiçi maç sürüyor: hız düğmesi, durdurma, kayıt ve hileler kapalı. */
  online?: boolean;
  sel: Set<number>;
  selB: number;       // seçili bina
  selN: number;       // seçili kaynak
  placing: BuildingKind | null;
  confirmDemolish: number; // yıkma onayı bekleyen bina
  amove: boolean;          // hücumla ilerle: hedef noktası bekleniyor
  recon?: boolean;         // keşif uçuşu: hedef için tık bekleniyor
  rallying?: boolean;      // dokunmatik: seçili binanın toplanma noktası için dokunuş bekleniyor
  groups: number[][];      // kontrol grupları (1–9)
  speed: number;
  paused: boolean;
  cam: { x: number; y: number; z: number };
  view: { w: number; h: number };
}

/** Tarih biçimleri seçilen dile göre (Intl). Arapçada rakamlar Batı rakamı kalır (haritadaki sayılarla uyumlu). */
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale() === 'ar' ? 'ar-u-nu-latn' : locale(), o);
let F_LONG: Intl.DateTimeFormat | null = null, F_SHORT: Intl.DateTimeFormat | null = null;
export function dateOf(start: [number, number, number], d: number, short = false) {
  const x = new Date(start[0], start[1] - 1, start[2] + d);
  return short ? (F_SHORT ??= fmt({ day: 'numeric', month: 'short' })).format(x) : (F_LONG ??= fmt({ day: 'numeric', month: 'long', year: 'numeric' })).format(x);
}
/** Ayın günü (sayı): zaman şeridi kutuları için. */
export const dayOf = (start: [number, number, number], d: number) => new Date(start[0], start[1] - 1, start[2] + d).getDate();
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
/**
 * Rumi (Mali) takvim tarihi: dönemin Osmanlı resmî yazışmalarında kullanılırdı.
 * Jülyen takvimine dayanır (1915’te Miladi’den 13 gün geri); yıl 1 Mart’ta başlar. Ör. 18 Mart 1915 = 5 Mart 1331.
 */
export function rumiOf(start: [number, number, number], d: number) {
  const x = new Date(start[0], start[1] - 1, start[2] + d - 13);
  const y = x.getFullYear() - 584 - (x.getMonth() < 2 ? 1 : 0);
  const r = new Date(x); r.setFullYear(y); // yalnızca gün ve ay adı için; yıl Rumi yılıdır
  return (F_LONG ??= fmt({ day: 'numeric', month: 'long', year: 'numeric' })).format(r);
}
