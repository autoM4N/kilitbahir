import type { BuildingKind, GameState, Side } from '../sim';

/** İstemciye özel durum: seçim, kamera, hız. Simülasyona girmez (online’da her oyuncunun kendi seçimi olur). */
export interface ClientState {
  st: GameState;
  /** Bu ekrandaki oyuncunun tarafı: hikâyede hep 0, düelloda sunucunun verdiği koltuk. */
  me: Side;
  /** Çevrimiçi düello sürüyor: hız düğmesi, durdurma, kayıt ve hileler kapalı. */
  online?: boolean;
  sel: Set<number>;
  selB: number;       // seçili bina
  selN: number;       // seçili kaynak
  placing: BuildingKind | null;
  confirmDemolish: number; // yıkma onayı bekleyen bina
  amove: boolean;          // hücumla ilerle: hedef noktası bekleniyor
  rallying?: boolean;      // dokunmatik: seçili binanın toplanma noktası için dokunuş bekleniyor
  groups: number[][];      // kontrol grupları (1–9)
  speed: number;
  paused: boolean;
  cam: { x: number; y: number; z: number };
  view: { w: number; h: number };
}

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export function dateOf(start: [number, number, number], d: number, short = false) {
  const x = new Date(start[0], start[1] - 1, start[2] + d);
  return short ? `${x.getDate()} ${MONTHS[x.getMonth()].slice(0, 3)}` : `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`;
}
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
/**
 * Rumi (Mali) takvim tarihi: dönemin Osmanlı resmî yazışmalarında kullanılırdı.
 * Jülyen takvimine dayanır (1915’te Miladi’den 13 gün geri); yıl 1 Mart’ta başlar. Ör. 18 Mart 1915 = 5 Mart 1331.
 */
export function rumiOf(start: [number, number, number], d: number) {
  const x = new Date(start[0], start[1] - 1, start[2] + d - 13);
  const y = x.getFullYear() - 584 - (x.getMonth() < 2 ? 1 : 0);
  return `${x.getDate()} ${MONTHS[x.getMonth()]} ${y}`;
}
