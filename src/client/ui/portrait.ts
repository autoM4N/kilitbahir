// Kahraman portreleri: gerçek portreler gelene kadar kodla çizilen, saygılı ve sade çizimler (SVG, 64×64).
// Mustafa Kemal: mavi gözlü, açık sarı saçlı, keskin bakışlı; kalpak ve apoletli subay ceketi.
import type { HeroId } from '../../sim';

interface Face { skin: string; hair: string; brow: string; eye: string; must: string; coat: string; collar: string; hat: string; mark: string }
const FACE: Record<HeroId, Face> = {
  kemal: {
    skin: '#e9c7a4', hair: '#d8b868', brow: '#c9a24e', eye: '#3f8fd8', must: '#bd9a58', coat: '#6e6a4a', collar: '#57532f',
    // gri kalpak (astragan), altında sarı saç
    hat: '<path d="M20.5 19.5 L20 6.5 Q32 4.5 44 6.5 L43.5 19.5 Z" fill="#55514b"/><circle cx="22" cy="8" r=".9" fill="#6c6862"/><circle cx="26" cy="8" r=".9" fill="#6c6862"/><circle cx="30" cy="8" r=".9" fill="#6c6862"/><circle cx="34" cy="8" r=".9" fill="#6c6862"/><circle cx="38" cy="8" r=".9" fill="#6c6862"/><circle cx="42" cy="8" r=".9" fill="#6c6862"/><circle cx="24" cy="11.5" r=".9" fill="#6c6862"/><circle cx="28" cy="11.5" r=".9" fill="#6c6862"/><circle cx="32" cy="11.5" r=".9" fill="#6c6862"/><circle cx="36" cy="11.5" r=".9" fill="#6c6862"/><circle cx="40" cy="11.5" r=".9" fill="#6c6862"/><circle cx="22" cy="15" r=".9" fill="#6c6862"/><circle cx="26" cy="15" r=".9" fill="#6c6862"/><circle cx="30" cy="15" r=".9" fill="#6c6862"/><circle cx="34" cy="15" r=".9" fill="#6c6862"/><circle cx="38" cy="15" r=".9" fill="#6c6862"/><circle cx="42" cy="15" r=".9" fill="#6c6862"/><path d="M20 6.5 Q32 4.5 44 6.5" fill="none" stroke="#3e3a36" stroke-width="1"/><rect x="19.5" y="17.5" width="25" height="3" rx="1.2" fill="#403c36"/>',
    mark: '<rect x="11" y="50" width="10" height="3" rx="1" fill="#d8b24a"/><rect x="43" y="50" width="10" height="3" rx="1" fill="#d8b24a"/><circle cx="32" cy="55" r="1.3" fill="#d8b24a"/><circle cx="32" cy="60" r="1.3" fill="#d8b24a"/>',
  },
  cevat: {
    skin: '#d6b089', hair: '#4a3a2a', brow: '#3a2a1a', eye: '#3a2a1a', must: '#5a4a3a', coat: '#4f4a3a', collar: '#3e3a2c',
    hat: '<rect x="20" y="8" width="24" height="12" rx="3" fill="#3a3430"/><rect x="19" y="18" width="26" height="3" fill="#c9a24a"/>',
    mark: '<rect x="11" y="50" width="10" height="3" rx="1" fill="#d8b24a"/><rect x="43" y="50" width="10" height="3" rx="1" fill="#d8b24a"/><circle cx="32" cy="56" r="2" fill="#d8b24a"/>',
  },
  yahya: {
    skin: '#cfa47c', hair: '#3a2a1a', brow: '#2a1d12', eye: '#2a1d12', must: '#2a1d12', coat: '#7d7449', collar: '#6a6240',
    hat: '<ellipse cx="32" cy="17" rx="13" ry="8" fill="#8b8053"/><rect x="18" y="16.5" width="28" height="4" rx="2" fill="#7a7048"/>',
    mark: '<rect x="42" y="53" width="6" height="2" fill="#a3242a"/><rect x="42" y="56" width="6" height="2" fill="#a3242a"/>',
  },
};

/** 64×64 portre (SVG metni). cls: CSS sınıfı. */
export function portrait(id: HeroId, cls = 'portre') {
  const f = FACE[id];
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="pg-${id}" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#ece2c8"/><stop offset="1" stop-color="#a89878"/></radialGradient></defs>`
    + `<rect width="64" height="64" rx="8" fill="url(#pg-${id})"/>`
    // omuzlar ve yaka
    + `<path d="M7 64 C9 50 19 45 32 45 C45 45 55 50 57 64 Z" fill="${f.coat}"/>`
    + `<path d="M26 45 L32 52 L38 45 Z" fill="${f.collar}"/>`
    + `<rect x="28.5" y="37" width="7" height="9" fill="${f.skin}" opacity=".9"/>`
    // yüz: hafif köşeli çene
    + `<path d="M22 24 Q22 16 32 16 Q42 16 42 24 L41.5 32 Q40 40 32 41.5 Q24 40 22.5 32 Z" fill="${f.skin}"/>`
    // şakaklarda saç
    + `<path d="M21.5 18 L23.5 26 L23 18 Z M42.5 18 L40.5 26 L41 18 Z" fill="${f.hair}"/>`
    // kaşlar (keskin, hafif çatık), gözler, burun, bıyık
    + `<path d="M24.5 25 L30 24 M34 24 L39.5 25" stroke="${f.brow}" stroke-width="1.6" stroke-linecap="round"/>`
    + `<ellipse cx="27.3" cy="27.2" rx="2.2" ry="1.25" fill="#f6f2ea"/><ellipse cx="36.7" cy="27.2" rx="2.2" ry="1.25" fill="#f6f2ea"/>`
    + `<circle cx="27.6" cy="27.2" r="1.05" fill="${f.eye}"/><circle cx="37" cy="27.2" r="1.05" fill="${f.eye}"/>`
    + `<circle cx="27.9" cy="26.9" r=".3" fill="#fff"/><circle cx="37.3" cy="26.9" r=".3" fill="#fff"/>`
    + `<path d="M32 28 L31 33 L33 33.2" stroke="#b08a66" stroke-width=".9" fill="none" stroke-linecap="round"/>`
    + `<path d="M27.5 35.3 Q32 33.6 36.5 35.3 Q32 35.2 27.5 35.3 Z" fill="${f.must}" stroke="${f.must}" stroke-width=".9" stroke-linejoin="round"/>`
    + `<path d="M29.5 37.8 Q32 38.6 34.5 37.8" stroke="#a87e5e" stroke-width=".8" fill="none"/>`
    + f.hat + f.mark
    + `<rect x="1" y="1" width="62" height="62" rx="8" fill="none" stroke="#c9a24a" stroke-width="2"/></svg>`;
}
