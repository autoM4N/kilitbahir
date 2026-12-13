// Çevrilecek simülasyon metinlerinin tam listesi (Türkçe kaynaklar). Testler ve çeviri dosyaları buna bakar.
import { DECISIONS, FRONTS, LETTERS, M, STORIES } from '../sim';

export function simSources(): string[] {
  const out = new Set<string>();
  const add = (s?: string) => { if (s) out.add(s); };
  Object.values(M).forEach(add);
  for (const F of Object.values(FRONTS)) for (const e of F.script) {
    if ('text' in e) add(e.text);
    if ('from' in e) add(e.from);
    if ('msg' in e) add(e.msg);
  }
  for (const L of LETTERS) { add(L.from); add(L.text); }
  for (const S of Object.values(STORIES)) { add(S.title); add(S.when); S.text.forEach(add); add(S.src); }
  for (const D of Object.values(DECISIONS)) { add(D.title); add(D.text); for (const o of D.opts) { add(o.label); add(o.desc); } }
  return [...out];
}
