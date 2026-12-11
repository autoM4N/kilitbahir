import type { Command, GameState, TanriOp } from '../../sim/types';

/**
 * God modu paneli (test için). F9 ile açılır/kapanır.
 * Oyunu değiştiren işlemler Command olarak simülasyona gider; sis ve hız yalnızca görüntü tarafıdır.
 * Hile kullanılan oyunun sonucu harekât ilerlemesine yazılmaz.
 */
interface Hooks {
  send: (c: Command) => void;
  st: () => GameState;
  fog: (on?: boolean) => boolean;   // sis açık mı; parametreyle değiştirilir
  speed: (v: number) => void;
  inGame: () => boolean;
}

const OPS: [TanriOp | 'sis' | 'hiz', string, string][] = [
  ['kaynak', '+1000 kaynak', 'Erzak, kereste ve cephaneye 1000 ekler'],
  ['olumsuz', 'Ölümsüzlük', 'Askerlerin ve binaların can kaybetmez (aç/kapa)'],
  ['hizli', 'Anında inşa', 'Binalar işçi beklemeden biter, eğitim anında olur (aç/kapa)'],
  ['asker', '+5 piyade', 'Karargâhın yanına 5 piyade çıkarır'],
  ['temizle', 'Düşmanları sil', 'Haritadaki bütün düşman askerlerini ve gemilerini yok eder'],
  ['sis', 'Sisi kaldır', 'Bütün haritayı görünür yapar (aç/kapa)'],
  ['gece', 'Geceye geç', 'Gündüzse geceye, geceyse sabaha atlar'],
  ['gun', 'Sonraki gün', 'Bir sonraki günün şafağına atlar (günlük olaylar tetiklenir)'],
  ['hiz', 'Hız 10×', 'Oyunu 10 kat hızlı oynatır'],
  ['kazan', 'Kazan', 'Bölümü hemen kazanılmış sayar'],
  ['kaybet', 'Kaybet', 'Bölümü hemen kaybedilmiş sayar'],
];

export function setupTanri(h: Hooks) {
  const el = document.createElement('div');
  el.className = 'tanri'; el.id = 'tanri'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'God modu');
  el.innerHTML = `<header><b>God modu</b><small>F9 · test için</small><button type="button" data-x aria-label="Kapat">×</button></header>
    <div class="tg">${OPS.map(([op, l, t]) => `<button type="button" data-op="${op}" title="${t}">${l}</button>`).join('')}</div>
    <p>Hile kullanılan oyunun sonucu harekât ilerlemesine ve madalyalara yazılmaz.</p>`;
  document.querySelector('.stage')!.appendChild(el);
  let fast = false;

  const refresh = () => {
    const f = h.st().flags;
    const on: Record<string, boolean> = { olumsuz: !!f.olumsuz, hizli: !!f.hizli, sis: !h.fog(), hiz: fast };
    el.querySelectorAll<HTMLButtonElement>('[data-op]').forEach(b => { const v = on[b.dataset.op!]; if (v !== undefined) b.setAttribute('aria-pressed', String(v)); });
  };
  const toggle = (open = el.hidden) => { if (open && !h.inGame()) return; el.hidden = !open; if (open) refresh(); };

  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return;
    if (b.hasAttribute('data-x')) { toggle(false); return; }
    const op = b.dataset.op as TanriOp | 'sis' | 'hiz';
    if (op === 'sis') h.fog(!h.fog());
    else if (op === 'hiz') { fast = !fast; h.speed(fast ? 10 : 1); }
    else h.send({ t: 'tanri', op });
    setTimeout(refresh, 150);
  });
  document.addEventListener('keydown', e => { if (e.key === 'F9') { e.preventDefault(); toggle(); } });
  return { refresh, close: () => toggle(false), resetSpeed: () => { fast = false; } };
}
