// Çok dilli metinler. Kaynak dil Türkçe (tr.ts); öteki diller lang/ altında, yalnızca seçilen dil yüklenir.
// Kullanım: t('menu.cont'), t('menu.contSub', { name, date }). Eksik çeviri Türkçeye düşer.
// Simülasyon (src/sim) bu modülü kullanmaz: oyun durumu dilden bağımsızdır, metinler çizimde çevrilir.
import { TR, type Key } from './tr';

export type { Key };
export type Lang = 'tr' | 'en' | 'de' | 'fr' | 'es' | 'it' | 'pt' | 'ru' | 'ar' | 'zh' | 'ja';
export type Dict = Record<Key, string>;

/** Diller: kendi dilinde adı, tarih biçimi için yerel ayar, yazı yönü. Sıra: seçicideki sıra. */
export const LANGS: Record<Lang, { name: string; locale: string; rtl?: boolean }> = {
  tr: { name: 'Türkçe', locale: 'tr-TR' },
  en: { name: 'English', locale: 'en-GB' },
  de: { name: 'Deutsch', locale: 'de-DE' },
  fr: { name: 'Français', locale: 'fr-FR' },
  es: { name: 'Español', locale: 'es-ES' },
  it: { name: 'Italiano', locale: 'it-IT' },
  pt: { name: 'Português', locale: 'pt-BR' },
  ru: { name: 'Русский', locale: 'ru-RU' },
  ar: { name: 'العربية', locale: 'ar', rtl: true },
  zh: { name: '中文', locale: 'zh-CN' },
  ja: { name: '日本語', locale: 'ja-JP' },
};
export const isLang = (s: unknown): s is Lang => typeof s === 'string' && Object.hasOwn(LANGS, s);

const STORE = 'canakkale1915-dil';
const packs = import.meta.glob<{ default: Partial<Dict> }>('./lang/*.ts');
const simPacks = import.meta.glob<{ default: Record<string, string> }>('./sim/*.ts');
let cur: Lang = 'tr';
let dict: Partial<Dict> = {};
let simDict: Record<string, string> = {};

/** Şu anki dil. */
export const lang = () => cur;
export const locale = () => LANGS[cur].locale;

/** Tarayıcının dilinden ya da kayıtlı seçimden dili bulur. */
function pick(): Lang {
  try { const s = localStorage.getItem(STORE); if (isLang(s)) return s; } catch { /* depolama kapalı */ }
  for (const l of navigator.languages ?? [navigator.language]) { const k = l.toLowerCase().split('-')[0]; if (isLang(k)) return k; }
  return 'tr';
}

/** Dili yükler (oyun başlamadan önce bir kez). */
export async function initLang(l: Lang = pick()) {
  cur = l;
  if (l !== 'tr') {
    const p = packs[`./lang/${l}.ts`], q = simPacks[`./sim/${l}.ts`];
    [dict, simDict] = await Promise.all([p ? p().then(m => m.default) : {}, q ? q().then(m => m.default) : {}]);
  }
  document.documentElement.lang = l;
  document.documentElement.dir = LANGS[l].rtl ? 'rtl' : 'ltr';
}

/** Dili değiştirir: seçim saklanır, sayfa yeniden yüklenir (bütün metinler baştan kurulur). */
export function setLang(l: Lang) {
  try { localStorage.setItem(STORE, l); } catch { /* depolama kapalı */ }
  location.reload();
}

/** Çeviri. {ad} yer tutucuları p’den doldurulur. */
export function t(k: Key, p?: Record<string, string | number>): string {
  let s: string = dict[k] ?? TR[k];
  if (p) s = s.replace(/\{(\w+)\}/g, (m, n: string) => (n in p ? String(p[n]) : m));
  return s;
}
/** Anahtar dizgeden kurulduğunda (ör. 'u.' + tür). Bilinmeyen anahtarda yedeği döner. */
export function tk(k: string, fallback = k, p?: Record<string, string | number>): string {
  return Object.hasOwn(TR, k) ? t(k as Key, p) : fallback;
}

/**
 * Sayfadaki sabit metinleri çevirir:
 * data-i18n → içerik, data-i18n-html → HTML içerik, data-i18n-title → title, data-i18n-aria → aria-label,
 * data-i18n-ph → placeholder.
 */
export function applyI18n(root: ParentNode = document) {
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n]')) el.textContent = t(el.dataset.i18n as Key);
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml as Key);
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle as Key);
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria as Key));
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-ph]')) el.setAttribute('placeholder', t(el.dataset.i18nPh as Key));
}

/**
 * Simülasyon metinlerinin kimliği: Türkçe kaynağın kısa özeti (FNV-1a, 36 tabanında).
 * Senaryo, karar, hikâye ve mektup metinlerinin anahtarı budur (gettext gibi): Türkçe değişince çevirisi eksik sayılır.
 */
export function hid(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
const hids = new Map<string, string>();
/** Simülasyonun Türkçe metnini (src/sim) seçilen dile çevirir; çevirisi yoksa Türkçesi. {ad} yer tutucuları p’den. */
export function sx(s: string, p?: Record<string, string | number>): string {
  let id = hids.get(s); if (id === undefined) { id = hid(s); hids.set(s, id); }
  let r = simDict[id] ?? s;
  if (p) r = r.replace(/\{(\w+)\}/g, (m, n: string) => (n in p ? String(p[n]) : m));
  return r;
}
