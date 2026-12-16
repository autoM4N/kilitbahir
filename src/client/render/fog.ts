// Savaş sisi: yalnızca görsel. Simülasyon (ve düşman yapay zekâsı) her şeyi bilir; oyuncu ise
// yalnızca birliklerinin ve binalarının gördüğünü görür. Tepeler ve gözcü kulesi uzağı gösterir, gece görüş kısalır.
import { CFG, FRONTS, TS, T_HILL, bSide, holdsHill, isNight, type GameState, type Side } from '../../sim';
import { kuleSight } from '../../sim/naval';

const UNIT_SIGHT = 7, BLD_SIGHT = 5, HILL_BONUS = 4; // HILL_BONUS: tuttuğumuz tepedeki askerin ek görüşü (kare)

export class Fog {
  /** 0: hiç görülmedi · 1: daha önce görüldü (arazi bilinir) · 2: şu an görülüyor */
  vis = new Uint8Array(0);
  private w = 0; private h = 0; private lastT = -1;
  /** Sisi gösteren küçük tuval: her kare bir piksel, büyütülünce yumuşak kenar verir. */
  canvas = document.createElement('canvas');
  private raw = document.createElement('canvas');
  enabled = true;
  /** Kimin gözünden (taraf): çok oyunculuda takımın bütün birlikleri ve binaları görür. */
  me: Side = 0;

  reset(st: GameState) {
    this.w = st.map.w; this.h = st.map.h; this.vis = new Uint8Array(this.w * this.h); this.lastT = -1;
    this.raw.width = this.w; this.raw.height = this.h; this.canvas.width = this.w * 4; this.canvas.height = this.h * 4;
    this.update(st, true);
  }
  update(st: GameState, force = false) {
    if (!force && (st.t === this.lastT || st.t - this.lastT < 3)) return;
    if (this.vis.length !== st.map.w * st.map.h) { this.reset(st); return; }
    this.lastT = st.t;
    const { w, h } = this, V = this.vis, T = st.map.t, night = isNight(st);
    for (let i = 0; i < V.length; i++) if (V[i] === 2) V[i] = 1;
    const reveal = (px: number, py: number, r: number) => {
      const cx = Math.floor(px / TS), cy = Math.floor(py / TS);
      if (cx >= 0 && cy >= 0 && cx < w && cy < h && T[cy * w + cx] === T_HILL && holdsHill(st, this.me as Side, px, py)) r += HILL_BONUS;
      const R = Math.ceil(r), r2 = r * r;
      for (let dy = -R; dy <= R; dy++) { const y = cy + dy; if (y < 0 || y >= h) continue;
        for (let dx = -R; dx <= R; dx++) { const x = cx + dx; if (x < 0 || x >= w || dx * dx + dy * dy > r2) continue; V[y * w + x] = 2; } }
    };
    for (const u of st.units) if (u.side === this.me) reveal(u.x, u.y, UNIT_SIGHT * (night ? .6 : 1));
    // tuttuğumuz tepe: zirveden çevresi görünür (asker inse de bayrak gözcüsü kalır)
    if (st.hills) FRONTS[st.front].hills.forEach(([cx, cy, rx, ry], i) => { if (st.hills![i].own === this.me) reveal(cx * TS, cy * TS, (Math.max(rx, ry) + 3) * (night ? .6 : 1)); });
    if (this.me === 0) { // keşif tayyaresi (hikâye): havadaki uçak ve geçtiği şerit
      for (const s of st.sorties ?? []) reveal(s.x, s.y, CFG.RECON.sight * (night ? .6 : 1));
      for (const r of st.reveals ?? []) reveal(r.x, r.y, CFG.RECON.trail);
    }
    for (const b of st.blds) {
      if (bSide(b) !== this.me) continue;
      const D = CFG.B[b.k]; if (!b.done && !D.sight) { reveal((b.tx + D.w / 2) * TS, (b.ty + D.h / 2) * TS, 2); continue; }
      const s = (b.k === 'kule' ? kuleSight(b) : D.sight ?? BLD_SIGHT) * (night ? (D.sight ? .9 : .6) : 1); // kule seviyesiyle uzağı görür (naval.ts watchLv ile aynı)
      reveal((b.tx + D.w / 2) * TS, (b.ty + D.h / 2) * TS, b.done ? s : 2);
    }
    this.paint();
  }
  private paint() {
    const c = this.raw.getContext('2d')!, img = c.createImageData(this.w, this.h), d = img.data;
    for (let i = 0; i < this.vis.length; i++) { const v = this.vis[i]; d[i * 4] = 14; d[i * 4 + 1] = 17; d[i * 4 + 2] = 22; d[i * 4 + 3] = v === 2 ? 0 : v === 1 ? 105 : 215; }
    c.putImageData(img, 0, 0);
    // 4 kat büyütüp bulanıklaştır: kare kenarları yumuşak bir sis sınırına dönüşür
    const b = this.canvas.getContext('2d')!; b.clearRect(0, 0, this.canvas.width, this.canvas.height);
    b.imageSmoothingEnabled = true; b.filter = 'blur(3px)'; b.drawImage(this.raw, 0, 0, this.canvas.width, this.canvas.height); b.filter = 'none';
  }
  /** Bu dünya noktası daha önce görüldü mü (keşfedilmiş)? Rakibin binası bir kez görülünce haritada kalır. */
  known(x: number, y: number) {
    if (!this.enabled) return true;
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h && this.vis[ty * this.w + tx] > 0;
  }
  /** Bu dünya noktası şu an görülüyor mu? */
  seen(x: number, y: number) {
    if (!this.enabled) return true;
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return false;
    return this.vis[ty * this.w + tx] === 2;
  }
}
