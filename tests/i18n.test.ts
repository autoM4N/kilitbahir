// Çeviri dosyalarının tutarlılığı: her dil, Türkçedeki bütün anahtarları ve aynı {yer tutucuları} ve HTML etiketlerini taşımalı.
import { describe, expect, it } from 'vitest';
import { TR, type Key } from '../src/i18n/tr';

const packs = import.meta.glob<{ default: Record<string, string> }>('../src/i18n/lang/*.ts', { eager: true });
const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
const tags = (s: string) => [...s.matchAll(/<\/?([a-z]+)[^>]*>/g)].map(m => m[0].startsWith('</') ? '/' + m[1] : m[1]).sort();

describe('çeviriler', () => {
  it('on dil paketi var', () => expect(Object.keys(packs).length).toBe(10));
  for (const [path, mod] of Object.entries(packs)) {
    const l = path.match(/(\w+)\.ts$/)![1], D = mod.default;
    it(`${l}: her anahtar var, yer tutucular ve etiketler Türkçeyle aynı`, () => {
      const bad: string[] = [];
      for (const k of Object.keys(TR) as Key[]) {
        const s = D[k];
        if (typeof s !== 'string' || !s) { bad.push(`${k}: eksik`); continue; }
        if (holes(s).join() !== holes(TR[k]).join()) bad.push(`${k}: yer tutucu ${holes(s)} ≠ ${holes(TR[k])}`);
        if (tags(s).join() !== tags(TR[k]).join()) bad.push(`${k}: etiketler farklı`);
      }
      expect(bad).toEqual([]);
    });
  }
});
