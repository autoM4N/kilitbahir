// Oyundaki adların çevirisi: birim, bina, kaynak, cephe. Simülasyondaki Türkçe adlar (config.ts, fronts.ts) yedek olarak kalır.
import { CFG, FRONTS, type BuildingKind, type FrontId, type NodeKind, type ResKind, type UnitKind } from '../sim';
import { t, tk } from '../i18n';

const U = CFG.U as Record<string, { name: string; desc?: string }>, E = CFG.E as Record<string, { name: string }>;
export const uName = (k: UnitKind) => tk('u.' + k, U[k]?.name ?? E[k]?.name ?? k);
export const uDesc = (k: UnitKind) => tk('u.' + k + '.d', U[k]?.desc ?? '');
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
