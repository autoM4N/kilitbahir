// Ses motoru: gerçek kayıt varsa onu çalar (src/client/assets/sfx/<ad>.wav|ogg|mp3), yoksa Web Audio ile anında sentezler.
// Savaş sesleri Western Front Sound Sampler paketinden (tools/paket_sesleri.mjs); borazan, gemi düdüğü, balta ve çekiç
// tools/sesleri_hazirla.mjs ile docs/sounds’tan üretilir. Lisanslar docs/SES-KAYNAKLARI.md’de.
// Aynı ad için birden çok dosya varyasyon olur: rifle.wav, rifle_2.wav … (her çalışta rastgele biri).

export type Sfx = 'rifle' | 'erifle' | 'mg' | 'cannon' | 'boom' | 'chop' | 'pick' | 'hammer' | 'deposit' | 'built' | 'trained' | 'bugle' | 'bell' | 'click' | 'die' | 'wreck'
  | 'slash' | 'charge' | 'baa' | 'splash' | 'victory' | 'defeat' | 'letter' | 'rain' | 'horn' | 'war'
  | 'echo' | 'howitzer' | 'blast' | 'shrapnel' | 'debris' | 'incoming' | 'overhead' | 'gong' | 'phone' | 'thunder' | 'crickets'
  | 'skylark' | 'hooves' | 'snort' | 'flare' | 'bullet' | 'wire' | 'armour' | 'pistol' | 'plane'
  | 'sniper' | 'airmg' | 'flak' | 'engine';

/** Kayıt dosyaları (Vite derlemede URL’ye, tek dosyalık sürümde gömülü veriye çevirir). */
const SAMPLE_URLS = import.meta.glob('./assets/sfx/*.{wav,ogg,mp3}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** Kayıtların sentez seslerine göre düzeyi (kayıtlar -1 dB tepeye eşitlenmiş; sık çalan sesler kısık). */
const SAMPLE_GAIN: Partial<Record<Sfx, number>> = {
  rifle: .4, erifle: .32, mg: .32, cannon: .8, echo: .35, howitzer: .85, boom: .9, blast: .6, shrapnel: .45, debris: .5, incoming: .6, overhead: .5,
  wire: .5, armour: .45, pistol: .4, plane: .45, sniper: .5, airmg: .4, flak: .6, engine: .45,
  wreck: .8, charge: .7, gong: .5, phone: .55, thunder: .75, skylark: .35, hooves: .5, snort: .4, flare: .5, bullet: .3,
  hammer: .3, chop: .3, bugle: .55, horn: .6, war: .6,
};
/** Kaydın çalma hızı: düşman tüfeği aynı kayıttan, biraz pes (farklı silah gibi) duyulur. */
const SAMPLE_RATE: Partial<Record<Sfx, number>> = { erifle: .86 };

export class AudioEngine {
  private samples: Partial<Record<Sfx, AudioBuffer[]>> = {};
  private loading = 0; // yüklenmesi süren kayıt sayısı
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private ambBus!: GainNode;
  private noise!: AudioBuffer;
  private last: Partial<Record<Sfx, number>> = {};
  private voices = 0;
  muted = false;
  volume = .7;

  /** Tarayıcılar sesi ancak bir kullanıcı hareketinden sonra açar. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : this.volume; this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 6; comp.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.connect(comp);
    this.ambBus = c.createGain(); this.ambBus.gain.value = .0; this.ambBus.connect(this.master);
    const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startAmbience();
    this.loadSamples();
    this.occasional();
  }
  /** Kayıtları arka planda yükler; yüklenemeyen ya da çözülemeyen ses sentezle çalmaya devam eder. */
  private loadSamples() {
    const c = this.ctx!;
    for (const [path, url] of Object.entries(SAMPLE_URLS)) {
      const m = /\/([a-z]+)(?:[_-]?\d+)?\.(wav|ogg|mp3)$/.exec(path); if (!m) continue;
      const name = m[1] as Sfx;
      this.loading++;
      fetch(url).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(buf => { (this.samples[name] ??= []).push(buf); }).catch(() => { /* sentez kalır */ }).finally(() => { this.loading--; });
    }
  }
  /** Kayıt çal: hafif perde ve düzey oynaması ile her atış biraz farklı duyulur. */
  private sample(s: Sfx, out: AudioNode, vol: number, at = 0, rate = 1): number {
    const list = this.samples[s]; if (!list?.length) return 0;
    const c = this.ctx!, buf = list[(Math.random() * list.length) | 0], src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; src.playbackRate.value = rate * (SAMPLE_RATE[s] ?? 1) * (.93 + Math.random() * .14);
    g.gain.value = vol * (SAMPLE_GAIN[s] ?? 1) * (.85 + Math.random() * .3);
    src.connect(g); g.connect(out); src.start(c.currentTime + at);
    return buf.duration / src.playbackRate.value + at;
  }
  setMuted(m: boolean) { this.muted = m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, .05); }
  setVolume(v: number) { this.volume = v; if (this.ctx && !this.muted) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, .05); }
  /** Rüzgâr ve dalga: süzülmüş gürültü, yavaşça dalgalanır. Yoğunluk kameranın denize yakınlığına göre ayarlanır. */
  private startAmbience() {
    const c = this.ctx!;
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = c.createGain(); g.gain.value = .5;
    const lfo = c.createOscillator(); lfo.frequency.value = .11; const lg = c.createGain(); lg.gain.value = .35; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    src.connect(lp); lp.connect(g); g.connect(this.ambBus); src.start();
    // uzaktan gelen top gürlemesi: savaş yoğunluğuna göre arada bir, rastgele yönden
    const tick = () => {
      const wait = 2500 + Math.random() * (9000 - this.war * 6000);
      setTimeout(() => { if (this.war > .05 && !this.muted && c.state === 'running') this.distant(); tick(); }, wait);
    };
    tick();
  }
  /** 0 (sessiz) … 1 (yoğun çatışma). Gece ve ateşkeste düşer. */
  private war = 0;
  setWar(level: number) { this.war = Math.max(0, Math.min(1, level)); }
  private distant() {
    const c = this.ctx!, now = c.currentTime, n = 1 + (Math.random() * 3 | 0);
    const pan = c.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - .8; pan.connect(this.ambBus);
    if (this.samples.overhead?.length && this.war > .3 && Math.random() < .12) { // tepeden geçen uzak mermi
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; lp.connect(pan);
      this.sample('overhead', lp, 1.1, 0); setTimeout(() => { lp.disconnect(); pan.disconnect(); }, 4000); return;
    }
    if (this.samples.war?.length && this.war > .3 && Math.random() < .35) { // uzak çatışma kaydı: boğuk ve kısık
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900 + Math.random() * 600; lp.connect(pan);
      this.sample('war', lp, 1.4 + this.war, 0, .9); setTimeout(() => { lp.disconnect(); pan.disconnect(); }, 8000); return;
    }
    if (this.samples.cannon?.length || this.samples.boom?.length) { // gerçek top kaydı: uzaklık için alçak geçiren süzgeç ve yavaşlatma
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320 + Math.random() * 180; lp.connect(pan);
      for (let i = 0; i < n; i++) this.sample(this.samples.boom?.length && Math.random() < .5 ? 'boom' : this.samples.cannon?.length ? 'cannon' : 'boom', lp, 2.2 + this.war * 1.5, i * (.25 + Math.random() * .5), .8);
      setTimeout(() => { lp.disconnect(); pan.disconnect(); }, 6000); return;
    }
    for (let i = 0; i < n; i++) {
      const at = now + i * (.25 + Math.random() * .5), src = c.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = .5;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140 + Math.random() * 60;
      const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1.6 + this.war, at + .03); g.gain.exponentialRampToValueAtTime(.001, at + 1.8);
      src.connect(lp); lp.connect(g); g.connect(pan); src.start(at, Math.random()); src.stop(at + 2);
    }
    setTimeout(() => pan.disconnect(), 4500);
  }
  /** Yağmur: 0 (yok) … 1 (sağanak). Kayıt varsa (sfx/rain.*) onu döngüde çalar, yoksa süzülmüş gürültü. */
  private rainG: GainNode | null = null;
  setRain(level: number): void {
    const c = this.ctx; if (!c) return;
    if (!this.rainG) {
      if (this.loading > 0) return; // kayıtlar yüklenince kur: rain.* varsa onu çalsın
      this.rainG = c.createGain(); this.rainG.gain.value = 0; this.rainG.connect(this.master);
      const rec = this.samples.rain?.[0], src = c.createBufferSource(); src.loop = true;
      if (rec) { this.loopSample(rec, this.rainG); this.setRain(level); return; } // kayıt: iki kopya geçişli döngü (dikiş duyulmaz)
      else { // sentez: yüksek geçiren hışırtı + alçak gürültü uğultusu, hafif dalgalanan
        src.buffer = this.noise; src.playbackRate.value = 1.3;
        const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
        const sh = c.createGain(); sh.gain.value = .9; src.connect(hp); hp.connect(lp); lp.connect(sh); sh.connect(this.rainG);
        const low = c.createBufferSource(); low.buffer = this.noise; low.loop = true; low.playbackRate.value = .6;
        const llp = c.createBiquadFilter(); llp.type = 'lowpass'; llp.frequency.value = 500; const lg = c.createGain(); lg.gain.value = .45;
        low.connect(llp); llp.connect(lg); lg.connect(this.rainG); low.start(0, .7);
        const lfo = c.createOscillator(); lfo.frequency.value = .07; const lfg = c.createGain(); lfg.gain.value = .15; lfo.connect(lfg); lfg.connect(sh.gain); lfo.start();
      }
      src.start();
    }
    this.rainLevel = Math.max(0, Math.min(1, level));
    this.rainG.gain.setTargetAtTime(this.rainLevel * .22, c.currentTime, .8);
  }
  private rainLevel = 0;
  /** Kaydı döngüde çalar: her kopya bitmeden 1,5 sn önce yenisi yavaşça açılır, eskisi kısılır. Baş ve sondaki 0,1 sn atlanır. */
  private loopSample(buf: AudioBuffer, out: GainNode) {
    const c = this.ctx!, X = 1.5, head = .1, len = buf.duration - head - .1;
    const one = (at: number) => {
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.connect(g); g.connect(out);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + X); g.gain.setValueAtTime(1, at + len - X); g.gain.linearRampToValueAtTime(0, at + len);
      s.start(at, head, len);
      setTimeout(() => one(at + len - X), Math.max(0, (at + len - X - c.currentTime - 1) * 1000)); // bir sonrakini 1 sn önceden planla
    };
    one(c.currentTime + .05);
  }
  /** Gece cırcır böcekleri döngüsü (kayıt yüklenince kurulur). Siper yaşamı döngüsü İngilizce konuşmalar içerdiği için çıkarıldı. */
  private loops: Partial<Record<'crickets', GainNode>> = {};
  private night = 0; private land = false;
  /**
   * Sahne: night 0 (gündüz) … 1 (gece), land: kara cephesi ve çatışma sürüyor (siper sesleri).
   * Gece cırcır böcekleri; sakin gündüzlerde arada bir tarla kuşu.
   */
  /** Ekranda uçak varken kısık, sürekli tayyare motoru. level 0 (yok) … 1; pan: uçağın ekrandaki yanı (-1 sol … 1 sağ). */
  private planeG: GainNode | null = null; private planeP: StereoPannerNode | null = null;
  setPlanes(level: number, pan = 0) {
    const c = this.ctx; if (!c || this.loading > 0) return;
    if (!this.planeG) {
      const buf = this.samples.plane?.[0]; if (!buf || !level) return;
      this.planeG = c.createGain(); this.planeG.gain.value = 0; this.planeP = c.createStereoPanner();
      this.planeG.connect(this.planeP); this.planeP.connect(this.master); this.loopSample(buf, this.planeG);
    }
    this.planeG.gain.setTargetAtTime(level * .16, c.currentTime, level ? .6 : 1.2); // uçak ekrandan çıkınca yavaşça kısılır
    this.planeP!.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, pan)), c.currentTime, .4);
  }
  setScene(night: number, land: boolean) {
    const c = this.ctx; if (!c || this.loading > 0) return;
    this.night = night; this.land = land;
    const lv: Record<'crickets', number> = { crickets: night * .5 };
    for (const k of ['crickets'] as const) {
      let g = this.loops[k];
      if (!g) { const buf = this.samples[k]?.[0]; if (!buf) continue; g = this.loops[k] = c.createGain(); g.gain.value = 0; g.connect(this.master); this.loopSample(buf, g); }
      g.gain.setTargetAtTime(lv[k], c.currentTime, 1.5);
    }
  }
  /** Ara sıra çalan ortam sesleri: sağanakta gök gürültüsü, sakin gündüzde tarla kuşu. */
  private occasional() {
    setTimeout(() => {
      const c = this.ctx;
      if (c && !this.muted && c.state === 'running') {
        if (this.rainLevel > .55 && Math.random() < .5) this.play('thunder', .5 + Math.random() * .5, Math.random() * 1.4 - .7);
        else if (this.night < .2 && this.war < .4 && Math.random() < .35) this.play('skylark', .6, Math.random() * 1.2 - .6);
      }
      this.occasional();
    }, 9000 + Math.random() * 16000);
  }
  private lastWork = 0;
  setAmbience(level: number) { if (this.ctx) this.ambBus.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * .16, this.ctx.currentTime, .4); }

  /** vol: 0-1 (uzaklığa göre), pan: -1..1, delay: saniye (yalnızca kayıtlı seslerde; yankı ve düşen mermi için). */
  play(s: Sfx, vol = 1, pan = 0, delay = 0) {
    const c = this.ctx; if (!c || this.muted || vol < .03 || c.state !== 'running') return;
    // makineli kaydı bir saniyelik bir taramadır: üst üste binmesin
    // iş sesleri (kazma, balta, çekiç, meleme, kaynak bırakma) seyrek: her biri en sık 1,5 sn'de, hepsi birlikte yarım saniyede bir
    const work = s === 'chop' || s === 'pick' || s === 'hammer' || s === 'baa' || s === 'deposit';
    const now = c.currentTime, gap = s === 'rifle' || s === 'erifle' ? .025 : s === 'mg' ? .8 : s === 'bullet' ? .3 : work ? 1.5 : .05;
    if ((this.last[s] ?? 0) > now - gap || this.voices > 28) return;
    if (work && this.lastWork > now - .5) return;
    if (work) this.lastWork = now;
    this.last[s] = now; this.voices++;
    const out = c.createStereoPanner(); out.pan.value = Math.max(-1, Math.min(1, pan)); out.connect(this.sfxBus);
    const done = (t: number) => setTimeout(() => { this.voices--; out.disconnect(); }, t * 1000 + 50);
    const rec = this.sample(s, out, vol, delay); if (rec) { done(rec); return; }
    const nz = (dur: number, type: BiquadFilterType, f: number, q: number, gain: number, at = 0, decay = dur) => {
      const n = c.createBufferSource(); n.buffer = this.noise; n.playbackRate.value = .8 + Math.random() * .4;
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = c.createGain(); g.gain.setValueAtTime(0, now + at); g.gain.linearRampToValueAtTime(gain * vol, now + at + .004); g.gain.exponentialRampToValueAtTime(.001, now + at + decay);
      n.connect(fl); fl.connect(g); g.connect(out); n.start(now + at, Math.random()); n.stop(now + at + dur + .05);
    };
    const pv = .92 + Math.random() * .16; // iş seslerinin perde oynaması
    const tone = (type: OscillatorType, f0: number, f1: number, dur: number, gain: number, at = 0) => {
      const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, now + at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + at + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0, now + at); g.gain.linearRampToValueAtTime(gain * vol, now + at + .01); g.gain.exponentialRampToValueAtTime(.001, now + at + dur);
      o.connect(g); g.connect(out); o.start(now + at); o.stop(now + at + dur + .05);
    };
    switch (s) {
      case 'rifle': nz(.18, 'bandpass', 1500, .8, .55, 0, .16); nz(.3, 'lowpass', 300, 1, .5, 0, .25); done(.4); break;
      case 'erifle': nz(.18, 'bandpass', 1100, .8, .45, 0, .16); nz(.3, 'lowpass', 260, 1, .4, 0, .22); done(.4); break;
      case 'mg': for (let i = 0; i < 4; i++) { nz(.08, 'bandpass', 1700, 1, .4, i * .07, .07); nz(.12, 'lowpass', 280, 1, .3, i * .07, .1); } done(.5); break;
      case 'cannon': nz(1, 'lowpass', 380, 1, 1, 0, .9); tone('sine', 90, 35, .6, .8); done(1.1); break;
      case 'boom': nz(1.6, 'lowpass', 260, .8, 1, 0, 1.5); nz(.3, 'bandpass', 900, .7, .5, 0, .25); tone('sine', 70, 25, 1, .9); done(1.7); break;
      case 'wreck': nz(1.2, 'lowpass', 500, .8, .8, 0, 1.1); nz(.6, 'bandpass', 2400, 2, .25, .1, .5); done(1.3); break;
      // iş sesleri: her çalışta perde ±%8 oynar (pv), aynı ses tekrar ediyormuş gibi duyulmaz
      case 'chop': tone('sine', 210 * pv, 80 * pv, .13, .5); tone('triangle', 520 * pv, 260 * pv, .05, .22); nz(.09, 'bandpass', 1300 * pv, 1.4, .6, 0, .07); nz(.03, 'highpass', 3800, 1, .18, .005, .02); done(.25); break; // baltanın gümlemesi + odun çatırtısı
      case 'pick': nz(.16, 'bandpass', 2600 * pv, .9, .16, 0, .14); nz(.1, 'bandpass', 4200 * pv, 1.2, .08, .05, .08); tone('sine', 700 * pv, 520 * pv, .04, .06, .02); done(.25); break; // yaprak hışırtısı
      case 'hammer': tone('square', 1300, 1100, .05, .12); tone('triangle', 2600, 2500, .12, .15); nz(.04, 'highpass', 4000, 1, .2); done(.2); break;
      case 'deposit': tone('sine', 140 * pv, 90 * pv, .14, .45); nz(.08, 'lowpass', 900, 1, .2); done(.2); break;
      case 'built': [523, 659, 784].forEach((f, i) => tone('triangle', f, f, .35, .25, i * .09)); done(.7); break;
      case 'trained': tone('sawtooth', 392, 392, .12, .08); tone('sawtooth', 523, 523, .22, .08, .13); done(.4); break;
      case 'bugle': [392, 523, 659, 784, 659, 784].forEach((f, i) => { tone('sawtooth', f, f * 1.003, i === 5 ? .6 : .2, .1, i * .2); tone('square', f, f, i === 5 ? .6 : .2, .03, i * .2); }); done(1.9); break;
      case 'bell': for (let i = 0; i < 3; i++) { tone('sine', 880, 870, .5, .25, i * .35); tone('sine', 1320, 1300, .4, .12, i * .35); } done(1.5); break;
      case 'click': tone('sine', 1200, 900, .04, .15); done(.1); break;
      case 'die': nz(.25, 'lowpass', 600, 1, .25, 0, .2); done(.3); break;
      case 'slash': nz(.18, 'highpass', 2500, .7, .35, 0, .15); tone('triangle', 1800, 600, .12, .08); done(.25); break;
      case 'charge': for (let i = 0; i < 6; i++) { tone('sine', 110, 70, .07, .45, i * .11); nz(.05, 'lowpass', 500, 1, .25, i * .11); } tone('sawtooth', 300, 520, .5, .06, .1); done(.9); break;
      case 'baa': { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 330; const lfo = c.createOscillator(); lfo.frequency.value = 22; const lg = c.createGain(); lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
        const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 900; fl.Q.value = 2; const g = c.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(.12 * vol, now + .05); g.gain.exponentialRampToValueAtTime(.001, now + .5);
        o.connect(fl); fl.connect(g); g.connect(out); o.start(now); lfo.start(now); o.stop(now + .55); lfo.stop(now + .55); done(.6); break; }
      case 'splash': nz(.4, 'bandpass', 1200, .6, .2, 0, .35); done(.45); break;
      case 'victory': [392, 523, 659, 784, 1047].forEach((f, i) => { tone('sawtooth', f, f, i === 4 ? 1.2 : .25, .09, i * .22); tone('triangle', f / 2, f / 2, i === 4 ? 1.2 : .25, .12, i * .22); }); done(2.4); break;
      case 'letter': nz(.25, 'highpass', 3500, .7, .18, 0, .22); nz(.2, 'highpass', 2800, .7, .12, .18, .18); tone('sine', 660, 660, .5, .08, .1); tone('sine', 880, 880, .6, .06, .3); done(1); break;
      case 'defeat': [392, 349, 311, 262].forEach((f, i) => tone('triangle', f, f * .99, i === 3 ? 1.4 : .5, .15, i * .45)); done(3); break;
    }
  }
}
export const audio = new AudioEngine();
