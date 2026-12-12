// Audio input and analysis.
//
// Sources: a shared browser tab (or screen, where the browser offers its audio), a local file,
// the microphone, a built-in synth loop, or samples pushed in from outside the page (the Mac app's
// system audio tap). Every source feeds two analysers: a long FFT for the
// spectrum and a short one for spotting drum hits quickly.

export const BAND_COUNT = 96;

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.kind = null;
    this.cleanup = [];
    this.onEnded = null;

    this.bands = new Float32Array(BAND_COUNT);
    this.decibels = new Float32Array(BAND_COUNT);
    this.wave = new Float32Array(1024);
    this.ceiling = -40;
    this.silentFor = 0;
    this.lowHistory = [];
    this.highHistory = [];
    this.kickCooldown = 0;
    this.snapCooldown = 0;
  }

  get running() {
    return this.kind !== null;
  }

  /// Analyses samples handed over with `feed` instead of a Web Audio source.
  startExternal(sampleRate = 48000) {
    this.stop();
    this.ring = new SampleRing(16384);
    this.sampleRate = sampleRate;
    this.analyser = new SoftAnalyser(this.ring, 4096);
    this.onset = new SoftAnalyser(this.ring, 1024);
    this.useBuffers();
    this.kind = 'external';
  }

  /// Takes little-endian 32-bit float mono samples, base64-encoded.
  feed(base64, sampleRate) {
    if (this.kind !== 'external') return;
    if (sampleRate) this.sampleRate = sampleRate;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    this.ring.push(new Float32Array(bytes.buffer, 0, bytes.length >> 2));
  }

  useBuffers() {
    this.freq = new Float32Array(this.analyser.frequencyBinCount);
    this.onsetFreq = new Float32Array(this.onset.frequencyBinCount);
    this.time = new Float32Array(this.analyser.fftSize);
  }

  async start(kind, file) {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.nodeAnalyser = this.ctx.createAnalyser();
      this.nodeAnalyser.fftSize = 4096;
      this.nodeAnalyser.smoothingTimeConstant = 0;
      this.nodeOnset = this.ctx.createAnalyser();
      this.nodeOnset.fftSize = 1024;
      this.nodeOnset.smoothingTimeConstant = 0;
      this.input = this.ctx.createGain();
      this.input.connect(this.nodeAnalyser);
      this.input.connect(this.nodeOnset);
    }
    await this.ctx.resume();
    this.stop();
    this.analyser = this.nodeAnalyser;
    this.onset = this.nodeOnset;
    this.sampleRate = this.ctx.sampleRate;
    this.useBuffers();

    if (kind === 'demo') {
      const synth = new DemoSynth(this.ctx, this.input);
      synth.start();
      this.cleanup.push(() => synth.stop());
    } else if (kind === 'mic') {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      this.attachStream(stream);
    } else if (kind === 'tab') {
      if (!navigator.mediaDevices?.getDisplayMedia) throw new Error('This browser cannot share tab audio. Try Chrome or Edge.');
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        systemAudio: 'include',
        selfBrowserSurface: 'exclude',
      });
      // The picture is not needed: only the sound.
      stream.getVideoTracks().forEach((track) => track.stop());
      if (stream.getAudioTracks().length === 0) {
        throw new Error('No audio was shared. Choose a tab and turn on "Share tab audio".');
      }
      this.attachStream(stream);
    } else if (kind === 'file') {
      const element = new window.Audio(URL.createObjectURL(file));
      element.loop = true;
      const node = this.ctx.createMediaElementSource(element);
      node.connect(this.input);
      node.connect(this.ctx.destination);
      await element.play();
      this.cleanup.push(() => {
        element.pause();
        node.disconnect();
        URL.revokeObjectURL(element.src);
      });
    }
    this.kind = kind;
  }

  attachStream(stream) {
    const node = this.ctx.createMediaStreamSource(stream);
    node.connect(this.input);
    const track = stream.getAudioTracks()[0];
    track.addEventListener('ended', () => {
      if (this.kind) {
        this.stop();
        this.onEnded?.();
      }
    });
    this.cleanup.push(() => {
      node.disconnect();
      stream.getTracks().forEach((t) => t.stop());
    });
  }

  stop() {
    this.cleanup.forEach((fn) => fn());
    this.cleanup = [];
    this.kind = null;
  }

  /// Reads both analysers and returns this frame's features.
  analyze(dt) {
    const features = {
      bands: this.bands,
      wave: this.wave,
      bass: 0,
      mid: 0,
      high: 0,
      level: 0,
      kick: 0,
      snap: 0,
      silent: true,
    };
    if (!this.kind) {
      this.bands.fill(0);
      this.wave.fill(0);
      return features;
    }

    const rate = this.sampleRate;
    this.analyser.getFloatTimeDomainData(this.time);
    let sum = 0;
    for (let i = 0; i < this.time.length; i++) sum += this.time[i] * this.time[i];
    const rmsDb = 10 * Math.log10(sum / this.time.length + 1e-12);
    const silent = rmsDb < -70;
    this.silentFor = silent ? this.silentFor + dt : 0;
    this.copyTriggeredWave();

    // Spectrum: log-spaced bands from 40 Hz to 16 kHz, tilted 3 dB per octave so treble is visible.
    this.analyser.getFloatFrequencyData(this.freq);
    const binHz = rate / this.analyser.fftSize;
    const minHz = 40;
    const maxHz = Math.min(16000, rate * 0.475);
    const lastBin = this.freq.length - 2;
    let loudest = -200;
    for (let i = 0; i < BAND_COUNT; i++) {
      const f0 = minHz * Math.pow(maxHz / minHz, i / BAND_COUNT);
      const f1 = minHz * Math.pow(maxHz / minHz, (i + 1) / BAND_COUNT);
      const b0 = f0 / binHz;
      const b1 = f1 / binHz;
      let db;
      if (b1 - b0 < 1.5) {
        const centre = Math.min(lastBin, (b0 + b1) / 2);
        const lower = Math.floor(centre);
        const t = centre - lower;
        db = this.freq[lower] * (1 - t) + this.freq[lower + 1] * t;
      } else {
        db = -200;
        const lower = Math.min(lastBin, Math.ceil(b0));
        const upper = Math.min(lastBin, Math.max(lower, Math.floor(b1)));
        for (let b = lower; b <= upper; b++) db = Math.max(db, this.freq[b]);
      }
      if (!Number.isFinite(db)) db = -200;
      db += 3 * Math.log2(Math.sqrt(f0 * f1) / 1000);
      this.decibels[i] = db;
      loudest = Math.max(loudest, db);
    }

    // The top of the display follows the loudest recent band, so quiet and loud music both fill it.
    if (loudest > this.ceiling) this.ceiling += (loudest - this.ceiling) * Math.min(1, dt * 18);
    else this.ceiling -= 2.5 * dt;
    this.ceiling = Math.max(this.ceiling, -70);

    const range = 42;
    const floor = this.ceiling + 2 - range;
    const attack = 1 - Math.exp(-dt / 0.025);
    for (let i = 0; i < BAND_COUNT; i++) {
      let target = silent ? 0 : Math.min(1, Math.max(0, (this.decibels[i] - floor) / range));
      target = Math.pow(target, 1.8);
      const shown = this.bands[i];
      this.bands[i] = target >= shown
        ? shown + (target - shown) * attack
        : Math.max(target, shown - dt * (0.6 + 2.5 * shown));
    }

    const mean = (a, b) => {
      let s = 0;
      for (let i = a; i < b; i++) s += this.bands[i];
      return s / Math.max(1, b - a);
    };
    const lowEnd = Math.floor(BAND_COUNT / 4);
    let lowPeak = 0;
    for (let i = 0; i < lowEnd; i++) lowPeak = Math.max(lowPeak, this.bands[i]);
    features.bass = 0.5 * mean(0, lowEnd) + 0.5 * lowPeak;
    features.mid = mean(lowEnd, Math.floor(BAND_COUNT * 0.6));
    features.high = mean(Math.floor(BAND_COUNT * 0.6), BAND_COUNT);
    features.level = mean(0, BAND_COUNT);
    features.silent = this.silentFor > 1.5;

    // Drum hits: a frame whose energy stands well clear of the last second's average.
    this.onset.getFloatFrequencyData(this.onsetFreq);
    const onsetBin = rate / this.onset.fftSize;
    const energy = (from, to) => {
      let e = 0;
      const lo = Math.max(1, Math.floor(from / onsetBin));
      const hi = Math.min(this.onsetFreq.length - 1, Math.floor(to / onsetBin));
      for (let b = lo; b <= hi; b++) {
        const v = this.onsetFreq[b];
        if (Number.isFinite(v)) e += Math.pow(10, v / 10);
      }
      return e;
    };
    this.kickCooldown -= dt;
    this.snapCooldown -= dt;
    features.kick = this.detect(energy(30, 190), this.lowHistory, 1.45, 'kickCooldown', dt);
    features.snap = this.detect(energy(2500, 10000), this.highHistory, 1.6, 'snapCooldown', dt);
    return features;
  }

  /// History covers about the last second, however fast frames are arriving.
  detect(value, history, ratio, cooldownKey, dt) {
    const keep = Math.max(8, Math.min(60, Math.round(0.9 / dt)));
    let strength = 0;
    if (history.length >= Math.min(20, keep / 2)) {
      const average = history.reduce((a, b) => a + b, 0) / history.length;
      if (value > 1e-9 && value > average * ratio && this[cooldownKey] <= 0) {
        strength = Math.min(1, 0.55 + 0.15 * (value / Math.max(average, 1e-12) - ratio));
        this[cooldownKey] = 0.11;
      }
    }
    history.push(value);
    while (history.length > keep) history.shift();
    return strength;
  }

  /// Copies 1024 samples starting at a rising zero crossing, so waveforms hold still instead of jittering.
  copyTriggeredWave() {
    const t = this.time;
    let start = 0;
    for (let i = 1; i < t.length - this.wave.length; i++) {
      if (t[i - 1] < 0 && t[i] >= 0) {
        start = i;
        break;
      }
    }
    for (let i = 0; i < this.wave.length; i++) this.wave[i] = t[start + i] || 0;
  }
}

/// A short synth loop at 118 BPM: kick, snare, hats, a bass line and an arpeggio. Audible, at a modest level.
class DemoSynth {
  constructor(ctx, analyserInput) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0.32;
    this.out.connect(analyserInput);
    this.out.connect(ctx.destination);
    const length = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.step = 0;
    this.timer = null;
  }

  start() {
    this.next = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  stop() {
    clearInterval(this.timer);
    const out = this.out;
    out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    setTimeout(() => out.disconnect(), 400);
  }

  schedule() {
    const sixteenth = 60 / 118 / 4;
    while (this.next < this.ctx.currentTime + 0.12) {
      this.play(this.step, this.next);
      this.next += sixteenth;
      this.step = (this.step + 1) % 64;
    }
  }

  play(step, t) {
    const s = step % 16;
    if (s === 0 || s === 8 || (s === 10 && step >= 32) || (step % 32 === 31)) this.kick(t);
    if (s === 4 || s === 12) this.snare(t);
    if (s % 2 === 1 || (step >= 32 && s % 4 === 2)) this.hat(t, s % 4 === 2 ? 0.06 : 0.035);
    const bassNotes = [41.2, 41.2, 49, 36.7];
    if (s % 4 === 0 || s === 7 || s === 14) this.bass(t, bassNotes[Math.floor(step / 16)] * (s === 14 ? 2 : 1));
    if (s === 0) this.pad(t, Math.floor(step / 16));
    const arp = [220, 261.6, 329.6, 392, 523.3, 392, 329.6, 261.6];
    if (step % 2 === 0) this.pluck(t, arp[(step / 2) % 8] * (step >= 32 ? 1.335 : 1));
  }

  env(gain, t, peak, decay) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  }

  kick(t) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    this.env(gain, t, 1, 0.42);
    osc.connect(gain).connect(this.out);
    osc.start(t);
    osc.stop(t + 0.45);
  }

  noiseHit(t, type, frequency, peak, decay) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = this.ctx.createGain();
    this.env(gain, t, peak, decay);
    src.connect(filter).connect(gain).connect(this.out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + decay + 0.05);
  }

  snare(t) {
    this.noiseHit(t, 'bandpass', 1900, 0.55, 0.2);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = 190;
    this.env(gain, t, 0.25, 0.1);
    osc.connect(gain).connect(this.out);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  hat(t, peak) {
    this.noiseHit(t, 'highpass', 7000, peak * 6, 0.09);
  }

  /// A held chord across the bar, from detuned saws: fills the middle of the spectrum.
  pad(t, bar) {
    const chords = [[220, 261.6, 329.6, 659.3], [174.6, 220, 261.6, 523.3], [196, 246.9, 293.7, 587.3], [164.8, 207.7, 246.9, 493.9]];
    const length = (60 / 118) * 4;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.linearRampToValueAtTime(4200, t + length * 0.5);
    filter.frequency.linearRampToValueAtTime(1600, t + length);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.05, t + 0.15);
    gain.gain.setValueAtTime(0.05, t + length - 0.2);
    gain.gain.linearRampToValueAtTime(0.0001, t + length);
    filter.connect(gain).connect(this.out);
    for (const frequency of chords[bar % chords.length]) {
      for (const detune of [-9, 9]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = frequency;
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + length + 0.05);
      }
    }
  }

  bass(t, frequency) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = frequency;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(140, t + 0.25);
    const gain = this.ctx.createGain();
    this.env(gain, t, 0.35, 0.3);
    osc.connect(filter).connect(gain).connect(this.out);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  pluck(t, frequency) {
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = frequency;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, t);
    filter.frequency.exponentialRampToValueAtTime(500, t + 0.15);
    const gain = this.ctx.createGain();
    this.env(gain, t, 0.11, 0.22);
    osc.connect(filter).connect(gain).connect(this.out);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}

/// Holds the most recent pushed samples.
class SampleRing {
  constructor(capacity) {
    this.buffer = new Float32Array(capacity);
    this.write = 0;
  }

  push(samples) {
    const cap = this.buffer.length;
    const start = Math.max(0, samples.length - cap);
    for (let i = start; i < samples.length; i++) {
      this.buffer[this.write] = samples[i];
      this.write = (this.write + 1) % cap;
    }
  }

  /// Fills `out` with the newest samples, oldest first.
  latest(out) {
    const cap = this.buffer.length;
    let index = (this.write - out.length + cap) % cap;
    for (let i = 0; i < out.length; i++) {
      out[i] = this.buffer[index];
      index = (index + 1) % cap;
    }
  }
}

/// Stands in for a Web Audio AnalyserNode, computed in JavaScript from a SampleRing:
/// the same Blackman window, magnitude scaling and decibel output, with no smoothing.
class SoftAnalyser {
  constructor(ring, fftSize) {
    this.ring = ring;
    this.fftSize = fftSize;
    this.frequencyBinCount = fftSize / 2;
    this.samples = new Float32Array(fftSize);
    this.re = new Float32Array(fftSize);
    this.im = new Float32Array(fftSize);
    this.window = new Float32Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      const x = (2 * Math.PI * i) / fftSize;
      this.window[i] = 0.42 - 0.5 * Math.cos(x) + 0.08 * Math.cos(2 * x);
    }
    const bits = Math.log2(fftSize);
    this.reverse = new Uint32Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
      this.reverse[i] = r;
    }
    this.cos = new Float32Array(fftSize / 2);
    this.sin = new Float32Array(fftSize / 2);
    for (let i = 0; i < fftSize / 2; i++) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / fftSize);
      this.sin[i] = -Math.sin((2 * Math.PI * i) / fftSize);
    }
  }

  getFloatTimeDomainData(out) {
    this.ring.latest(this.samples);
    out.set(this.samples.subarray(this.fftSize - out.length));
  }

  getFloatFrequencyData(out) {
    const n = this.fftSize;
    this.ring.latest(this.samples);
    for (let i = 0; i < n; i++) {
      const j = this.reverse[i];
      this.re[j] = this.samples[i] * this.window[i];
      this.im[j] = 0;
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let start = 0; start < n; start += size) {
        for (let k = 0; k < half; k++) {
          const c = this.cos[k * step];
          const s = this.sin[k * step];
          const a = start + k;
          const b = a + half;
          const tr = this.re[b] * c - this.im[b] * s;
          const ti = this.re[b] * s + this.im[b] * c;
          this.re[b] = this.re[a] - tr;
          this.im[b] = this.im[a] - ti;
          this.re[a] += tr;
          this.im[a] += ti;
        }
      }
    }
    for (let k = 0; k < out.length; k++) {
      const magnitude = Math.hypot(this.re[k], this.im[k]) / n;
      out[k] = 20 * Math.log10(magnitude + 1e-12);
    }
  }
}
