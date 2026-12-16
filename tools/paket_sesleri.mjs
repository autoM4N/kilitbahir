// Western Front Sound Sampler (Turkraft Games) paketinden oyunun kullandığı sesleri src/client/assets/sfx/ altına kopyalar.
// Dosya adı oyundaki ses adıdır (Sfx); _2, _3 ekleri aynı sesin varyasyonudur.
// Lisans: oyunun içinde dağıtılabilir, ham dosyalar ayrıca paylaşılamaz (bu yüzden paket repoya konmaz). Atıf istenmiyor ama jeneriğe yazıldı.
// Çalıştır: node tools/paket_sesleri.mjs [paketin Audio_OGG klasörü]
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'src/client/assets/sfx');
const SRC = process.argv[2] ?? 'C:/Users/iSA_A/Downloads/western-front-sound-sampler-sounds/WesternFront_Sound_Sampler_v2.1/Audio_OGG';

/** oyundaki ad → paketteki dosya */
const MAP = {
  rifle: 'Rifles/rifle_lebel_near_01.ogg',            // tüfek (bizim)
  erifle: 'Rifles/rifle_lebel_near_01.ogg',           // tüfek (düşman): aynı kayıt, daha pes çalınır (audio.ts SAMPLE_RATE)
  mg: 'Machine_Guns/lmg_burst_near_01.ogg',           // makineli tüfek
  cannon: 'Artillery/field_gun_near_01.ogg',          // topçu, tabya, karargâh topu
  echo: 'Trench/echo_trench_field_gun_01.ogg',        // top atışının vadide yankısı (karada)
  howitzer: 'Artillery/howitzer_near_01.ogg',         // zırhlıların ağır topu
  boom: 'Explosions/shell_heavy_near_01.ogg',         // donanma mermisi, mayın, lağım
  blast: 'Explosions/shell_small_near_01.ogg',        // gemiye isabet
  shrapnel: 'Explosions/shrapnel_rain_01.ogg',        // topçu şarapnelinin düştüğü yer
  debris: 'Explosions/debris_falling_01.ogg',         // patlamadan sonra düşen moloz
  incoming: 'Incoming/heavy_shell_incoming_01.ogg',   // bombardıman başlarken gelen mermi ıslığı
  overhead: 'Incoming/shell_passing_overhead_01.ogg', // uzak ses dokusu: tepeden geçen mermi
  wreck: 'Environment/building_collapse_near_01.ogg', // yıkılan bina, batan gemi
  war: 'Battle_Textures/massed_rifles_medium_01.ogg', // uzak çatışma dokusu
  charge: 'Environment/charge_cheer_crowd_01.ogg',    // süngü hücumu
  gong: 'Environment/gas_alarm_gong_01.ogg',          // alarm: bombardıman uyarısı, Boğaz geçildi
  phone: 'Alarms_and_Office/field_telephone_alert.ogg', // karar penceresi: sahra telefonu çalar
  thunder: 'Environment/thunder_close_01.ogg',        // sağanakta gök gürültüsü
  rain: 'Ambience/rain_loop.ogg',                     // yağmur döngüsü
  crickets: 'Ambience/night_crickets_loop.ogg',       // gece döngüsü
  trench: 'Ambience/trench_life_loop.ogg',            // gündüz siper yaşamı döngüsü (kara cepheleri)
  skylark: 'Wildlife_and_Village/skylark_01.ogg',     // sakin gündüz: tarla kuşu
  hooves: 'Foley/hooves_gallop_01.ogg',               // sipahi eğitildi
  snort: 'Wildlife_and_Village/horse_snort_01.ogg',   // kağnı eğitildi
  talk: 'Wildlife_and_Village/men_talking_british_01.ogg', // tahliyede gemiye binen İtilaf askerleri
  flare: 'Flares/flare_launch_01.ogg',                // gece çıkarması: işaret fişeği
  bullet: 'Bullets/cracks_overhead_01.ogg',           // düşman atışının ara sıra duyulan vızıltısı ve sekmesi
  bullet_2: 'Bullets/ricochet_01.ogg',
  bullet_3: 'Bullets/impact_sandbag_01.ogg',
  wire: 'Foley/barbed_wire_01.ogg',                   // siper tamamlandı: tel örgü
  armour: 'Armour_Hits/bullet_on_armour_01.ogg',      // gemiye isabette zırh sacı
  pistol: 'Pistols/pistol_near_01.ogg',               // karargâhı savunan subaylar
  plane: 'Aircraft/aircraft_flyby_01.ogg',            // kara cephelerinde arada bir geçen İtilaf keşif uçağı (1915'ten itibaren)
  sniper: 'Rifles/anti_tank_rifle_near_01.ogg',       // keskin nişancının ağır tüfeği
  airmg: 'Aircraft/aircraft_mg_near_01.ogg',          // gözcü uçağı geçerken makineli tüfeklerimizin uçağa ateşi
  flak: 'Explosions/flak_burst_near_01.ogg',          // gözcü uçağı vuruldu
  engine: 'Vehicles/tank_engine_loop_01.ogg',         // zırhlı otomobil karaya çıktı
};
// Henüz kullanılmayanlar: trench_mortar (havan), tank_tracks (zırhlı otomobil tekerlekli; paletli tank 1915'te yok).
// Kullanılmayacaklar: smg_burst (1915'te makineli tabanca yok), flamethrower (Çanakkale'de alev silahı kullanılmadı).
for (const [ad, f] of Object.entries(MAP)) {
  const src = join(SRC, f); if (!existsSync(src)) { console.error('yok:', src); process.exitCode = 1; continue; }
  copyFileSync(src, join(OUT, ad + '.ogg')); console.log(ad, '←', f);
}
