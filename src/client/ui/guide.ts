// "Nasıl oynanır" rehberi: bir asker (Mehmet Onbaşı) oyunu sayfa sayfa anlatır. Menüden açılır.
// Portre atlastaki 'portre' parçasıdır; atlas yüklenmezse yalnızca isim levhası görünür.
import { sprites } from '../render/sprites';

const $ = (id: string) => document.getElementById(id)!;
const K = (k: string) => `<kbd>${k}</kbd>`;

/** Rehber sayfaları: başlık ve askerin ağzından anlatım. */
const PAGES: { t: string; h: string }[] = [
  { t: 'Hoş geldin kumandanım', h: `
    <p>Ben Mehmet Onbaşı. Bu cephede sana yol göstereceğim.</p>
    <p>Harekât dört bölümden oluşur. Tarihteki sırayla gider: önce <b>18 Mart’ta Boğaz</b>, sonra <b>Arıburnu</b>, <b>Seddülbahir</b> ve <b>Anafartalar</b>. Bir bölümü tutarsan sıradaki açılır.</p>
    <p>Her bölümün sonunda madalya alırsın. Daha iyisi için bölümü yeniden oynayabilirsin.</p>` },
  { t: 'Kumanda nasıl verilir', h: `
    <ul>
      <li><b>Sol tık</b> ile birlik ya da bina seç. Sol tıkı basılı tutup sürüklersen bir grubu birden seçersin.</li>
      <li><b>Sağ tık</b> emir verir: yere tıklarsan oraya yürür, düşmana tıklarsan saldırır, ağaca ya da tarlaya tıklarsan işçi toplamaya gider.</li>
      <li>${K('W')}${K('A')}${K('S')}${K('D')} ya da ekranın kenarı kamerayı kaydırır. <b>Fare tekerleği</b> yakınlaştırır.</li>
      <li>${K('Boşluk')} oyunu durdurur. Sağ üstteki <b>1× 2× 3×</b> zamanı hızlandırır.</li>
      <li>Alttaki <b>Komutlar</b> panelinde seçtiğin şeyin yapabildikleri yazar. Kısayol harfi düğmenin köşesindedir.</li>
    </ul>` },
  { t: 'Erzak, kereste, cephane', h: `
    <p>Askerin karnı doymazsa tüfeği ağır gelir, kumandanım.</p>
    <ul>
      <li><b>Erzak</b>: zeytinlik, böğürtlen çalısı, koyun ve tarladan gelir. Her sabah askerlere <b>tayın</b> (günlük yiyecek payı) dağıtılır. Yaklaşık 7 askere günde 1 erzak gider; işçi ve kağnı yemez. Erzak sayacının yanındaki <b>−3/gün</b> gibi yazı bunu gösterir. Erzak biterse askerler aç kalır, zayıf vurur, morali düşer.</li>
      <li><b>Kereste</b>: ağaçtan kesilir. İnşaatın çoğu kereste ister.</li>
      <li><b>Cephane</b>: ikmal iskelesinden <b>kağnılarla</b> taşınır. Asker eğitmek, top, tabya ve mayın cephane ister.</li>
    </ul>
    <p><b>İşçiyi</b> seçip kaynağa sağ tıkla. Yükünü en yakın depoya ya da karargâha getirir. Uzaktaki kaynakların yanına <b>depo</b> kur, yol kısalsın. Nüfus dolunca <b>çadır</b> kur.</p>` },
  { t: 'İnşaat ve asker', h: `
    <ul>
      <li>İşçi seçiliyken alttaki panelden bir bina seç ve haritaya yerleştir. İşçiler gidip kurar.</li>
      <li><b>Karargâh</b> işçi ve kağnı yetiştirir. <b>Kışla</b> piyade ve makineli tüfek, <b>ahır</b> sipahi (atlı asker) verir.</li>
      <li><b>Siper</b> askeri korur. <b>Topçu</b> uzağı döver. <b>Sığınak</b> bombardımandan saklar. <b>Sıhhiye</b> çadırı yaralıyı iyileştirir.</li>
      <li>Eğitim düğmesine ${K('Shift')} basılıyken tıklarsan <b>5 tane</b> birden sıraya girer.</li>
      <li>Morali yüksek piyade ${K('G')} ile <b>süngü takar</b> ve en yakın düşmana koşar.</li>
      <li>${K('Ctrl')}+${K('1')}…${K('9')} bir birliği gruba atar, ${K('1')}…${K('9')} o grubu çağırır.</li>
    </ul>
    <p>Karargâh düşerse cephe dağılır. Gözün hep onun üstünde olsun.</p>` },
  { t: 'Gündüz, gece, zaman şeridi', h: `
    <p>Haritanın üstündeki <b>zaman şeridi</b> günleri gösterir. Her kutunun solu gündüz, sağı gecedir. Kırmızı çizgi şimdiki saati gösterir.</p>
    <ul>
      <li>Kutudaki <b>kırmızı nokta</b> o gün düşman gelecek demektir. Turuncu nokta ilk çıkarma, yeşil nokta bölümün son günüdür.</li>
      <li><b>Gece</b> düşman donanması ateş etmez, düşman yeni baskın çıkarmaz, görüş kısalır.</li>
      <li>Gözcü “yarın bombalanacak” derse haritada işaretli yeri boşalt ya da askerini sığınağa al.</li>
    </ul>
    <p>Sağdaki <b>Telgraflar</b> cepheden gelen haberlerdir. Okumadan geçme, kumandanım.</p>` },
  { t: 'Boğaz: tabyalar', h: `
    <p>18 Mart’ta düşman donanması Boğaz’ı geçmeye çalışacak. <b>Tek bir zırhlı bile</b> dar boğazı geçerse İstanbul yolu açılır, bölümü kaybederiz.</p>
    <ul>
      <li><b>Tabyalar</b> menzile giren gemiyi kendiliğinden döver. İşçiyle kıyıya yeni tabya kurabilirsin.</li>
      <li>Tabyayı seçince menzili çemberle görünür. <b>Yükselt</b> düğmesiyle kereste ve cephane karşılığında menzili ve hasarı artar.</li>
      <li>Gemi batıran tabya tecrübe kazanır: 2 gemide 2. seviye, 4 gemide 3. seviye olur. Altındaki yıldızlar seviyesini gösterir.</li>
    </ul>` },
  { t: 'Boğaz: ışıldaklar', h: `
    <p>Gece karanlıkta topçu gemiyi göremez, kumandanım. Işıldak bunun için var.</p>
    <ul>
      <li>Gece tabyalar <b>yalnızca ışıldağın aydınlattığı</b> gemiyi vurabilir.</li>
      <li><b>Mayın tarama gemileri</b> ışık altında mayın tarayamaz. Işıldağın yoksa geceleri mayınlarını temizlerler.</li>
      <li>Işıldağı kıyıya, tabyaların yanına, kanalın dar yerine bakacak şekilde kur.</li>
    </ul>` },
  { t: 'Boğaz: Nusret ve mayın', h: `
    <p>Asıl kozumuz mayın gemisi <b>Nusret</b>.</p>
    <ul>
      <li>Nusret’i seçip denize sağ tıkla, oraya yüzer. Karaya çıkamaz.</li>
      <li>Mayın <b>yalnızca gece</b> dökülür. Gündüzden Nusret’i mayın döşeyeceğin yere götür, geceyi bekle. Gece olunca ${K('N')}’ye bas, biraz ilerlet, yine ${K('N')}.</li>
      <li>Her mayın 25 cephane ister. Mayına çarpan <b>zırhlı batar</b>.</li>
      <li>Mayınları kanalın <b>dar yerine</b> dök. Geniş yerde gemiler aradan geçip gider.</li>
      <li>Zırhlılar yaklaşınca Nusret’i dar boğazın arkasına çek. Onu da vururlar.</li>
    </ul>` },
  { t: 'Kararlar ve kayıt', h: `
    <ul>
      <li>Bazı günler karargâhtan <b>karar</b> gelir. Oyun durur, seçimini yaparsın. Her seçeneğin bir bedeli vardır.</li>
      <li>Oyun <b>her yeni günde</b> kendiliğinden kaydedilir. Üstteki <b>Kaydet</b> düğmesiyle de kaydedebilirsin.</li>
      <li><b>Menü</b> düğmesi buraya döner. “Devam et” ile kaldığın yerden sürersin.</li>
    </ul>
    <p>Hepsi bu kadar, kumandanım. Boğaz sana emanet. <b>Çanakkale geçilmez!</b></p>` },
];

let page = 0, onClose: (() => void) | null = null;
/** Rehberi açar (menünün ya da oyunun üstünde). Kapanınca onClose çağrılır (oyun içinde: duraklatmayı geri al). */
export function showGuide(close?: () => void) {
  const el = $('guide'); if (!el.hidden) return; el.hidden = false; page = 0; onClose = close ?? null;
  // portre: alttaki yeşil şerit kırpılır
  const cv = $('gport') as HTMLCanvasElement, c = cv.getContext('2d')!;
  const paint = () => { c.clearRect(0, 0, cv.width, cv.height); sprites.draw(c, 'portre', cv.width / 2, cv.height + 10, cv.width); };
  sprites.onReady(paint); paint();
  render();
  el.onclick = e => {
    const b = (e.target as Element).closest('[data-g]') as HTMLElement | null;
    if (!b) { if (e.target === el) hideGuide(); return; }
    const g = b.dataset.g;
    if (g === 'next') { if (page < PAGES.length - 1) { page++; render(); } else hideGuide(); }
    else if (g === 'prev') { if (page > 0) { page--; render(); } }
    else if (g === 'close') hideGuide();
    else if (g?.startsWith('p')) { page = +g.slice(1); render(); }
  };
  document.addEventListener('keydown', onKey, true); // yakalama evresi: rehber açıkken oyun kısayolları çalışmaz
  ($('gnext') as HTMLButtonElement).focus();
}
function hideGuide() { $('guide').hidden = true; document.removeEventListener('keydown', onKey, true); const f = onClose; onClose = null; f?.(); }
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') hideGuide();
  else if (e.key === 'ArrowRight' && page < PAGES.length - 1) { page++; render(); }
  else if (e.key === 'ArrowLeft' && page > 0) { page--; render(); }
  else if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); return; } // düğmeler klavyeyle kullanılabilsin
  else { e.stopPropagation(); return; }
  e.preventDefault(); e.stopPropagation();
}
function render() {
  const P = PAGES[page], last = page === PAGES.length - 1;
  $('gtitle').textContent = P.t;
  $('gtext').innerHTML = P.h;
  $('gdots').innerHTML = PAGES.map((p, i) => `<button class="${i === page ? 'on' : ''}" data-g="p${i}" title="${p.t}" aria-label="${i + 1}. sayfa: ${p.t}"></button>`).join('');
  $('gcount').textContent = `${page + 1} / ${PAGES.length}`;
  ($('gprev') as HTMLButtonElement).disabled = page === 0;
  $('gnext').textContent = last ? 'Anlaşıldı!' : 'İleri ›';
}
