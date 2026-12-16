// Oyundaki adların çevirisi: birim, bina, kaynak, cephe. Simülasyondaki Türkçe adlar (config.ts, fronts.ts) yedek olarak kalır.
import { CFG, FRONTS, M, type BuildingKind, type FrontId, type HeroId, type LogEntry, type MsgId, type NodeKind, type ResKind, type UnitKind } from '../sim';
import { locale, sx, t, tk } from '../i18n';

const U = CFG.U as Record<string, { name: string; desc?: string }>, E = CFG.E as Record<string, { name: string }>;
export const uName = (k: UnitKind) => tk('u.' + k, U[k]?.name ?? E[k]?.name ?? k);
export const uDesc = (k: UnitKind) => tk('u.' + k + '.d', U[k]?.desc ?? '');
/** Kahramanın adı ve emri (komutan birimi bunlarla gösterilir). */
export const heroName = (h: HeroId) => t(`hero.${h}` as const);
export const heroAb = (h: HeroId) => t(`hero.${h}.ab` as const);
export const heroAbT = (h: HeroId) => t(`hero.${h}.abT` as const, { s: Math.round(CFG.HERO.dur * CFG.TICK_MS / 1000), d: CFG.HERO.cd });
export const bName = (k: BuildingKind) => tk('b.' + k, CFG.B[k].name);
/** Komut düğmelerindeki kısa ad. */
export const bShort = (k: BuildingKind) => tk('bs.' + k, bName(k));
export const bDesc = (k: BuildingKind) => tk('b.' + k + '.d', CFG.B[k].desc);
export const nName = (k: NodeKind) => tk('n.' + k, CFG.NODES[k].name);
export const nDesc = (k: NodeKind) => tk('n.' + k + '.d', '');
/** Kaynak adı, cümle içinde (küçük harf). */
export const rName = (r: ResKind) => tk('resl.' + r, r);
export const zorName = (i: number) => tk('zor.' + i, CFG.ZOR.ad[i] ?? '');
export const fName = (id: FrontId) => tk('f.' + id, FRONTS[id].name);
export const fSub = (id: FrontId) => tk('f.' + id + '.s', FRONTS[id].sub);
export { t };
export const fBlurb = (id: FrontId) => tk('f.' + id + '.b', FRONTS[id].blurb);
export const fEpilogue = (id: FrontId) => tk('f.' + id + '.e', FRONTS[id].epilogue);
/** Harita yer adı: genel adı olanlar çevrilir (Adalar Denizi → Aegean Sea), özel adlar (Conkbayırı) olduğu gibi kalır. */
export const place = (s: string) => tk('pl.' + s, s);

/** msg.ts kalıbındaki değişkeni seçilen dile çevirir (anlamı adından: msg.ts başındaki not). */
function arg(n: string, v: string | number): string {
  if (n === 'b') return bName(v as BuildingKind);
  if (n === 'r') return new Intl.ListFormat(locale(), { type: 'conjunction' }).format(String(v).split(',').map(k => rName(k as ResKind)));
  if (n === 'y') return place(String(v));
  if (typeof v === 'string') return sx(v);
  return v.toLocaleString(locale());
}
/** Telgrafın metni, seçilen dilde. */
export function logText(e: LogEntry): string {
  if (e.m && Object.hasOwn(M, e.m)) {
    const a: Record<string, string> = {};
    for (const [n, v] of Object.entries(e.a ?? {})) a[n] = arg(n, v);
    return sx(M[e.m as MsgId], a);
  }
  return sx(e.text);
}
export { sx };
