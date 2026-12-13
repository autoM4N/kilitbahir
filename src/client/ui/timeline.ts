// Zaman şeridi: haritanın üstünde günler soldan sağa akar. Her gün kutusu solda gündüz (güneş), sağda gece (ay).
// Bugünün kutusunda bir çizgi saati gösterir: şafaktan geceye kayar. Düşman dalgası, filo ve zafer günleri işaretlenir.
import { CFG, FRONTS, isNight, type GameState } from '../../sim';
import { dateOf, dayOf, esc } from '../state';
import { t } from '../../i18n';

const $ = (id: string) => document.getElementById(id)!;
const BEFORE = 2, AFTER = 11; // gösterilen gün aralığı: bugünden önce ve sonra

/** Bir günün senaryo işareti: düşman (dalga, filo), çıkarma ya da zafer. */
function marks(st: GameState) {
  const F = FRONTS[st.front], m = new Map<number, { k: 'foe' | 'win' | 'land'; t: string }>();
  for (const e of F.script) {
    if (e.type === 'win') m.set(e.d, { k: 'win', t: t('tl.win') });
    else if ((e.type === 'wave' || e.type === 'fleet') && !m.has(e.d)) m.set(e.d, { k: 'foe', t: e.type === 'fleet' ? t(e.push ? 'tl.push' : e.k === 'tarak' ? 'tl.sweep' : 'tl.fleet') : t('tl.wave') });
  }
  if (!F.naval && F.landingDay > 0) m.set(F.landingDay, { k: 'land', t: t('tl.land') });
  return m;
}

export class Timeline {
  private day = -1; private front = ''; private cur: HTMLElement | null = null; private night: boolean | null = null;
  reset() { this.day = -1; this.front = ''; this.night = null; }
  update(st: GameState) {
    const el = $('tl');
    if (st.status === 'intro' || st.mode) { el.hidden = true; return; } // düelloda senaryo takvimi yok
    el.hidden = false;
    if (st.day !== this.day || st.front !== this.front) {
      this.day = st.day; this.front = st.front; this.night = null;
      const F = FRONTS[st.front], M = marks(st), cells: string[] = [];
      for (let d = st.day - BEFORE; d <= st.day + AFTER; d++) {
        if (d < 0 || d > F.endDay) continue; // harekât dışındaki günler gösterilmez
        const mk = M.get(d), tip = `${dateOf(F.start, d)}${mk ? ' · ' + mk.t : ''}`;
        cells.push(`<i class="tc${d < st.day ? ' past' : ''}${d === st.day ? ' now' : ''}" title="${esc(tip)}"><span class="dy">☀</span><span class="nt">☾</span><small>${dayOf(F.start, d)}</small>${d === st.day ? '<u></u>' : ''}${mk ? `<em class="${mk.k}"></em>` : ''}</i>`);
      }
      const left = F.endDay - st.day;
      el.innerHTML = `<span class="tl-lbl">${t('tl.day', { n: st.day, max: F.endDay })}<small><b class="ph"></b> · ${left > 0 ? t('tl.left', { n: left }) : t('tl.last')}</small></span><div class="tl-days" style="--nf:${CFG.NIGHT_FROM * 100}%">${cells.join('')}</div>`;
      this.cur = el.querySelector('.now u');
    }
    // saat çizgisi: bugünün içinde şafaktan geceye kayar
    if (this.cur) this.cur.style.left = `${(st.t % CFG.DAY) / CFG.DAY * 100}%`;
    const n = isNight(st);
    if (n !== this.night) { this.night = n; const ph = el.querySelector('.ph'); if (ph) { ph.textContent = t(n ? 'date.night' : 'date.day'); ph.className = 'ph' + (n ? ' n' : ''); } }
  }
}
