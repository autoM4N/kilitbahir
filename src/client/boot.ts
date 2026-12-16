// Giriş noktası: önce dili yükler ve sayfanın sabit metinlerini çevirir, sonra oyunu başlatır.
// main.ts ve bağlı modüller dil yüklendikten sonra değerlendirilir; böylece modül düzeyindeki t() çağrıları da doğru dili görür.
import { applyI18n, initLang, t } from '../i18n';

await initLang();
applyI18n();
document.querySelector('meta[name="description"]')?.setAttribute('content', t('html.desc'));

/** Ses kayıtlarının kaynakları ve lisansları (bağlantılar ve eser adları çevrilmez). */
const a = (href: string, txt: string) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const BY3 = a('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0'), NC3 = a('https://creativecommons.org/licenses/by-nc/3.0/', 'CC BY-NC 3.0'), NC4 = a('https://creativecommons.org/licenses/by-nc/4.0/', 'CC BY-NC 4.0');
const credits = `${t('cr.pack')} ${a('https://turkraftgames.itch.io/western-front-sounds', 'Western Front Sound Sampler')}, Turkraft Games · ${t('cr.intro')} `
  + `${t('cr.axe')} ${a('https://freesound.org/s/386223/', 'ldezem')} (CC0) · `
  + `${t('cr.axe')} ${a('https://freesound.org/s/544089/', '“axe on wood”')}, Cheney777, ${BY3} · `
  + `${t('cr.hammer')} ${a('https://freesound.org/s/106481/', '“02052 wooden hammering”')} ${t('cr.and')} ${t('cr.horn')} ${a('https://freesound.org/s/371535/', '“06934 distant ship horn”')}, Robinhood76, ${NC4} · `
  + `${t('cr.bugle')} ${a('https://freesound.org/s/329349/', '“a7p2-trumpet”')}, cafeface, ${NC3}.`;
for (const el of document.querySelectorAll('.credits')) el.innerHTML = credits;

await import('./main');
