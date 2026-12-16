// Kahraman portreleri: gerçek portreler gelene kadar kodla çizilen, saygılı ve sade siluetler (SVG).
// Yüz ayrıntısı yok: başlık, üniforma ve rütbe işaretleriyle ayırt edilir.
import type { HeroId } from '../../sim';

const HAT: Record<HeroId, string> = {
  // kalpak (subay)
  kemal: '<rect x="20" y="9" width="24" height="13" rx="3" fill="#2a2420"/><rect x="20" y="19" width="24" height="3" fill="#1a1612"/>',
  cevat: '<rect x="20" y="9" width="24" height="13" rx="3" fill="#3a3430"/><rect x="20" y="19" width="24" height="3" fill="#c9a24a"/>',
  // kabalak (er ve erbaş)
  yahya: '<ellipse cx="32" cy="20" rx="13" ry="8" fill="#8b8053"/><rect x="18" y="19" width="28" height="4" rx="2" fill="#7a7048"/>',
};
const COAT: Record<HeroId, string> = { kemal: '#6e6a4a', cevat: '#4f4a3a', yahya: '#7d7449' };
const MARK: Record<HeroId, string> = {
  kemal: '<rect x="12" y="49" width="9" height="3" fill="#d8b24a"/><rect x="43" y="49" width="9" height="3" fill="#d8b24a"/>', // apolet
  cevat: '<rect x="12" y="49" width="9" height="3" fill="#d8b24a"/><rect x="43" y="49" width="9" height="3" fill="#d8b24a"/><circle cx="32" cy="56" r="2" fill="#d8b24a"/>', // apolet, nişan
  yahya: '<rect x="40" y="52" width="6" height="2" fill="#a3242a"/><rect x="40" y="55" width="6" height="2" fill="#a3242a"/>', // çavuş şeritleri
};

/** 64×64 portre (SVG metni). cls: CSS sınıfı. */
export function portrait(id: HeroId, cls = 'portre') {
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="pg-${id}" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#e8dcc0"/><stop offset="1" stop-color="#a89878"/></radialGradient></defs>`
    + `<rect width="64" height="64" rx="8" fill="url(#pg-${id})"/>`
    + `<path d="M8 64 C10 50 20 46 32 46 C44 46 54 50 56 64 Z" fill="${COAT[id]}"/>`
    + `<rect x="28" y="38" width="8" height="9" fill="#c9a37e"/>`
    + `<ellipse cx="32" cy="29" rx="10" ry="12" fill="#d6b089"/>`
    + `<path d="M25 33 Q32 37 39 33" stroke="#4a3a2a" stroke-width="2" fill="none"/>`
    + HAT[id] + MARK[id]
    + `<rect x="1" y="1" width="62" height="62" rx="8" fill="none" stroke="#c9a24a" stroke-width="2"/></svg>`;
}
