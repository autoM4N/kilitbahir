import type { Unit, UnitKind } from '../../sim';
import { animName, ProceduralSkin, type AnimInfo, type UnitSkin } from './skins';

/**
 * Aseprite “Export Sprite Sheet” (JSON Hash + frame tags) çıktısını oynatan görünüm.
 * Etiket adları: `<birim>_<anim>`  örn. piyade_walk, piyade_fire, isci_gather, inf_idle.
 * Bir birim için sheet yoksa prosedürel çizime düşer; parça parça geçiş yapabilirsin.
 * Kullanım ve çizim kuralları: docs/ANIMASYON.md
 */
interface AseFrame { frame: { x: number; y: number; w: number; h: number }; duration: number }
interface AseJson { frames: Record<string, AseFrame> | (AseFrame & { filename: string })[]; meta: { frameTags?: { name: string; from: number; to: number }[] } }
interface Tag { frames: AseFrame[]; total: number }

export class SheetSkin implements UnitSkin {
  private img: HTMLImageElement | null = null;
  private tags = new Map<string, Tag>();
  private fallback = new ProceduralSkin();
  /** Ayakların sheet karesindeki konumu (kare tabanından yukarı piksel) ve ölçek. */
  constructor(private footY = 2, private scale = 1) {}

  async load(pngUrl: string, json: AseJson) {
    const img = new Image(); img.src = pngUrl; await img.decode(); this.img = img;
    const list = Array.isArray(json.frames) ? json.frames : Object.values(json.frames);
    for (const t of json.meta.frameTags ?? []) {
      const frames = list.slice(t.from, t.to + 1);
      this.tags.set(t.name, { frames, total: frames.reduce((s, f) => s + f.duration, 0) });
    }
    return this;
  }
  has(k: UnitKind) { return [...this.tags.keys()].some(n => n.startsWith(k + '_')); }

  draw(c: CanvasRenderingContext2D, u: Unit, a: AnimInfo) {
    const an = animName(u, a);
    const tag = this.tags.get(`${u.k}_${an}`) ?? this.tags.get(`${u.k}_${an === 'carry' ? 'walk' : 'idle'}`);
    if (!this.img || !tag) return this.fallback.draw(c, u, a);
    // yürürken kare süresi hızı izlesin, diğerlerinde zamanı kullan
    let t = an === 'walk' || an === 'carry' ? (a.phase / (Math.PI * 2)) * tag.total : (an === 'fire' ? a.actAge : a.now + u.id * 37) % tag.total;
    t = ((t % tag.total) + tag.total) % tag.total;
    let fr = tag.frames[0];
    for (const f of tag.frames) { fr = f; if ((t -= f.duration) < 0) break; }
    const { x, y, w, h } = fr.frame, s = this.scale;
    c.save(); c.translate(u.x, u.y + 9 - (h - this.footY) * s + h * s / 2); if (u.face < 0) c.scale(-1, 1);
    c.drawImage(this.img, x, y, w, h, -w * s / 2, -h * s / 2, w * s, h * s); c.restore();
  }
  drawCorpse(c: CanvasRenderingContext2D, x: number, y: number, k: UnitKind, side: 0 | 1, age: number, own?: number) {
    const tag = this.tags.get(`${k}_die`);
    if (!this.img || !tag) return this.fallback.drawCorpse(c, x, y, k, side, age, own);
    const al = Math.max(0, 1 - Math.max(0, age - 2500) / 1500); if (al <= 0) return;
    let t = Math.min(age, tag.total - 1), fr = tag.frames[0];
    for (const f of tag.frames) { fr = f; if ((t -= f.duration) < 0) break; }
    const { x: sx, y: sy, w, h } = fr.frame, s = this.scale;
    c.save(); c.globalAlpha = al; c.drawImage(this.img, sx, sy, w, h, x - w * s / 2, y + 9 - (h - this.footY) * s, w * s, h * s); c.restore();
  }
}
