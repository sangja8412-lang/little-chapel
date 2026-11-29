/* ------------------------------------------------------------------ *
 *  작은 성당 — procedural Web Audio ambience (no audio files)
 * ------------------------------------------------------------------ */

export class ChapelAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.started = false;
    this.master = null;
    this.reverb = null;
    this.lastStep = 0;
  }

  /**
   * Creates the context inside a real gesture without starting any sound.
   * iOS then allows a later resume() from the speaker button.
   */
  prime() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || this.ctx) return false;
    try { this.ctx = new Ctx(); } catch (error) { return false; }
    // Stay silent (and let the phone keep its own music) until the user asks for sound.
    if (this.ctx.state === 'running') {
      try { this.ctx.suspend().catch(() => {}); } catch (error) { /* ignore */ }
    }
    return true;
  }

  /**
   * Must be called synchronously from a real click/touch handler.
   * iOS Safari only lets an AudioContext start inside the gesture itself,
   * so this creates it and resumes it before anything is awaited.
   */
  unlock() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    if (!this.ctx) this.ctx = new Ctx();
    const ctx = this.ctx;
    // iOS sometimes leaves it 'suspended' after creation or a background trip.
    if (ctx.state !== 'running') {
      try { ctx.resume(); } catch (error) { /* the gesture may already be gone */ }
    }
    // A silent buffer played inside the gesture also wakes the output on iOS.
    try {
      const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch (error) { /* not fatal */ }
    return true;
  }

  /** Builds the graph. Synchronous on purpose: called inside the same gesture. */
  start() {
    if (this.started) {
      if (this.ctx && this.ctx.state !== 'running') { try { this.ctx.resume(); } catch (error) { /* ignore */ } }
      return;
    }
    this.unlock();
    if (!this.ctx) return;
    this.started = true;
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // cathedral impulse response
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(3.2, 2.4);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.95;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.master);

    // warm organ-like pad
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.0;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 780;
    padFilter.Q.value = 0.6;
    this.padGain.connect(padFilter);
    padFilter.connect(this.master);
    padFilter.connect(this.reverb);

    const freqs = [55, 82.41, 110, 164.81, 220];
    this.padOsc = freqs.map((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (i - 2) * 3;
      const g = ctx.createGain();
      g.gain.value = 0.16 / (i + 1.4);
      osc.connect(g);
      g.connect(this.padGain);
      osc.start();
      return { osc, g };
    });
    // very slow swell so the pad breathes
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.5;
    lfo.connect(lfoGain);
    lfoGain.connect(this.padGain.gain);
    lfo.start();

    // air / room tone
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(4);
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 520;
    noiseFilter.Q.value = 0.5;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.022;
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.reverb);
    noiseGain.connect(this.master);
    noise.start();

    if (this.enabled) this.ramp(0.9);
  }

  impulse(seconds, decay) {
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (0.6 + 0.4 * Math.sin(i * 0.0007 + ch));
      }
    }
    return buffer;
  }

  noiseBuffer(seconds) {
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
      data[i] = last * 6;
    }
    return buffer;
  }

  ramp(value) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.linearRampToValueAtTime(value, now + 1.2);
    if (this.padGain) {
      this.padGain.gain.cancelScheduledValues(now);
      this.padGain.gain.setValueAtTime(this.padGain.gain.value, now);
      this.padGain.gain.linearRampToValueAtTime(value > 0 ? 0.13 : 0, now + 2.0);
    }
    if (value > 0 && this.ctx.state !== 'running') { try { this.ctx.resume(); } catch (error) { /* ignore */ } }
  }

  /** Synchronous so iOS keeps the gesture that turned the sound on. */
  setEnabled(on) {
    this.enabled = on;
    if (on) {
      this.unlock();
      this.start();
      this.ramp(0.95);
    } else if (this.master) {
      this.ramp(0);
    }
    return this.enabled;
  }

  /** Kept for older callers. */
  async enable(on) {
    return this.setEnabled(on);
  }

  bell(pitch = 1, gain = 0.28) {
    if (!this.ctx || !this.enabled) return;
    if (this.ctx.state !== 'running') { try { this.ctx.resume(); } catch (error) { /* ignore */ } }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const partials = [1, 2.01, 2.98, 4.03, 5.42];
    const base = 392 * pitch;
    partials.forEach((p, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = base * p;
      const g = ctx.createGain();
      const start = now + i * 0.012;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(gain / (i + 1.6), start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 5.2 - i * 0.5);
      osc.connect(g);
      g.connect(this.master);
      g.connect(this.reverb);
      osc.start(start);
      osc.stop(start + 5.6);
    });
  }

  candle() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(1);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.28);
    filter.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.17, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.reverb);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.7);
  }

  step() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStep < 0.24) return;
    this.lastStep = now;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.2);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.reverb);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.2);
  }

  chime() {
    if (!this.ctx || !this.enabled) return;
    this.bell(2.4, 0.06);
  }
}
