/* ------------------------------------------------------------------ *
 *  작은 성당 — procedural Web Audio ambience (no audio files)
 *
 *  정성 원칙:
 *   - 연속 저주파 드론(우우웅)도, 노이즈 룸톤(지지직)도 없다.
 *   - 남는 것은 몇 초 간격으로 은은하게 울리고 부드럽게 사라지는
 *     성당 종소리와 하프 아르페지오, 깔끔한 발소리, 초 봉헌·기도의 맑은 차임뿐.
 *   - 모든 소리는 사인/트라이앵글 기반의 짧은 음 하나로 만들어지고,
 *     마스터 리미터를 지나므로 디스토션·클리핑 없이 깨끗하게 출력된다.
 * ------------------------------------------------------------------ */

export class ChapelAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.started = false;
    this.master = null;
    this.send = null;
    this.reverb = null;
    this.lastStep = 0;
    this.ambienceTimer = null;
    this.phrase = 0;
    // 지금 서 있는 공간 — 0·2는 문밖(빗소리·바람), 1은 성전 안(잦아든 빗소리·울림)
    this.space = 0;
    this.air = null;
    this.dropTimer = null;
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

    // master → gentle limiter → speakers. The limiter only catches peaks, so a
    // single soft tone stays a single soft tone instead of clipping.
    this.master = ctx.createGain();
    this.master.gain.value = 0;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 6;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.25;

    const out = ctx.createGain();
    out.gain.value = 0.9;
    this.master.connect(limiter);
    limiter.connect(out);
    out.connect(ctx.destination);

    // A soft stone-chapel tail. The impulse is low-passed noise with a smooth
    // power-curve decay, so the reverb adds air instead of hiss.
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.8, 2.6);
    this.send = ctx.createGain();
    this.send.gain.value = 1;
    const wet = ctx.createGain();
    wet.gain.value = 0.34;
    this.send.connect(this.reverb);
    this.reverb.connect(wet);
    wet.connect(this.master);

    this.buildAir();
    this.setSpace(this.space);
    this.scheduleDrops();

    if (this.enabled) this.ramp(0.9);
  }

  impulse(seconds, decay) {
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        // one-pole low pass; it darkens as the tail decays
        const n = Math.random() * 2 - 1;
        low += (n - low) * (0.30 - 0.22 * t);
        data[i] = low * Math.pow(1 - t, decay) * 1.6;
      }
    }
    return buffer;
  }

  /** A short burst of low-passed noise, used only as a quiet footstep tick. */
  noiseBuffer(seconds) {
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      last = last * 0.6 + (Math.random() * 2 - 1) * 0.4;
      data[i] = last;
    }
    return buffer;
  }

  ramp(value) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.linearRampToValueAtTime(value, now + 1.1);
    if (value > 0 && this.ctx.state !== 'running') { try { this.ctx.resume(); } catch (error) { /* ignore */ } }
  }

  /** Synchronous so iOS keeps the gesture that turned the sound on. */
  setEnabled(on) {
    this.enabled = on;
    if (on) {
      this.unlock();
      this.start();
      this.buildAir();
      this.setSpace(this.space);
      this.scheduleDrops();
      this.ramp(0.9);
      this.scheduleAmbience(1800);
    } else if (this.master) {
      this.clearAmbience();
      this.ramp(0);
    }
    return this.enabled;
  }

  /** Kept for older callers. */
  async enable(on) {
    return this.setEnabled(on);
  }

  /* ---------------------------- ambience ---------------------------- */

  clearAmbience() {
    if (this.ambienceTimer) {
      clearTimeout(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    if (this.dropTimer) {
      clearTimeout(this.dropTimer);
      this.dropTimer = null;
    }
  }

  /* ------------------------- 공간의 공기 — 빗소리·바람 ------------------------ */

  /**
   * 비·바람에 쓸 부드러운 노이즈. 낮은 대역만 남겨 아이폰 스피커에서도
   * 지지직거리지 않게 만들고, 이음매가 들리지 않도록 끝을 앞부분과 겹친다.
   */
  airBuffer(seconds) {
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      let low = 0;
      let slower = 0;
      for (let i = 0; i < length; i += 1) {
        const n = Math.random() * 2 - 1;
        low += (n - low) * 0.17;
        slower += (low - slower) * 0.045;
        data[i] = (low - slower) * 0.95;
      }
      const fade = Math.floor(ctx.sampleRate * 0.5);
      for (let i = 0; i < fade; i += 1) {
        const t = i / fade;
        data[i] *= t;
        data[length - 1 - i] *= t;
      }
    }
    return buffer;
  }

  /** 문밖의 빗소리·밤 바람, 성전 안의 잦아든 빗소리와 옅은 울림을 만든다. */
  buildAir() {
    if (this.air || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.airBuffer(9);
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 420;
    hp.Q.value = 0.4;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4600;
    lp.Q.value = 0.3;
    const rain = ctx.createGain();
    rain.gain.value = 0;
    const swell = ctx.createGain();
    swell.gain.value = 1;
    src.connect(hp);
    hp.connect(lp);
    lp.connect(rain);
    rain.connect(swell);
    swell.connect(this.master);
    // 아주 느리게 숨 쉬는 바람 — 소리가 아니라 공기의 결만 남긴다.
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.055;
    const depth = ctx.createGain();
    depth.gain.value = 0.4;
    lfo.connect(depth);
    depth.connect(swell.gain);
    lfo.start();
    src.start();
    // 성전 안에서만 들리는 잔잔한 울림: 아주 옅은 노이즈를 잔향으로만 보낸다.
    const hushLp = ctx.createBiquadFilter();
    hushLp.type = 'lowpass';
    hushLp.frequency.value = 780;
    const hush = ctx.createGain();
    hush.gain.value = 0;
    lp.connect(hushLp);
    hushLp.connect(hush);
    hush.connect(this.send);
    this.air = { src, hp, lp, rain, swell, hush, lfo };
  }

  /** 공간이 바뀌면 공기가 바뀐다 — 빗소리는 잦아들고 성전의 울림이 열린다. */
  setSpace(index) {
    this.space = index;
    if (!this.ctx || !this.started) return;
    this.buildAir();
    if (!this.air) return;
    const now = this.ctx.currentTime;
    const ramp = (param, value, time = 1.6) => {
      try {
        param.cancelScheduledValues(now);
        param.setValueAtTime(Math.max(0.0001, param.value), now);
        param.linearRampToValueAtTime(value, now + time);
      } catch (error) { /* 아직 준비되지 않았으면 다음에 다시 */ }
    };
    const indoor = index === 1;
    ramp(this.air.rain.gain, indoor ? 0.009 : 0.038);
    ramp(this.air.lp.frequency, indoor ? 620 : 4600, 1.9);
    ramp(this.air.hush.gain, indoor ? 0.018 : 0.003);
  }

  /** 빗방울 하나가 창틀이나 돌바닥에 떨어지는 아주 작은 소리. */
  rainTick(scale = 1) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.06);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1700 + Math.random() * 2800;
    bp.Q.value = 3.4;
    const g = ctx.createGain();
    const peak = (0.005 + Math.random() * 0.011) * scale;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06 + Math.random() * 0.06);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    g.connect(this.send);
    src.start(now);
    src.stop(now + 0.15);
  }

  /** 문밖에 있는 동안 빗방울을 드문드문 떨어뜨린다. */
  scheduleDrops() {
    if (this.dropTimer) clearTimeout(this.dropTimer);
    this.dropTimer = setTimeout(() => {
      this.dropTimer = null;
      if (!this.enabled || !this.ctx) return;
      if (this.space !== 1 && this.ctx.state === 'running') {
        const count = Math.random() < 0.4 ? 2 : 1;
        for (let i = 0; i < count; i += 1) setTimeout(() => this.rainTick(1), Math.random() * 140);
      }
      this.scheduleDrops();
    }, 150 + Math.random() * 380);
  }

  /** Every few seconds one quiet bell toll or one harp phrase, then silence. */
  scheduleAmbience(delay) {
    this.clearAmbience();
    this.ambienceTimer = setTimeout(() => {
      this.ambienceTimer = null;
      if (!this.enabled || !this.ctx) return;
      if (this.ctx.state === 'running') {
        this.phrase += 1;
        if (this.phrase % 3 === 0) this.harpPhrase();
        else this.toll();
      }
      this.scheduleAmbience(6500 + Math.random() * 5500);
    }, delay);
  }

  /** One soft, wide church bell strike: a low hum with a warm overtone. */
  toll() {
    if (!this.ctx || !this.enabled) return;
    this.strike([0.5, 1, 1.2, 1.5, 2.02], 174.61, 0.055, 7.0, [1, 0.7, 0.34, 0.22, 0.12]);
  }

  /** A gentle descending harp figure, a few clean plucked notes. */
  harpPhrase() {
    if (!this.ctx || !this.enabled) return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const patterns = [
      [2, 3, 4, 5],
      [5, 4, 3, 2],
      [0, 2, 3, 5],
      [3, 2, 4, 3],
    ];
    const pick = patterns[this.phrase % patterns.length];
    const notes = pick.length;
    for (let i = 0; i < notes; i += 1) {
      this.pluck(scale[pick[i]], i * 0.24, 0.034 - i * 0.003);
    }
    // one low root under the figure, very quiet
    this.pluck(261.63, 0, 0.03, 2.6);
  }

  /* ----------------------------- voices ----------------------------- */

  /**
   * Additive sine voice with an exponential tail — the basis of every bell,
   * toll and chime here. No oscillator runs longer than its own decay.
   */
  strike(ratios, base, gain, seconds, amps, when = 0) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime + when;
    ratios.forEach((ratio, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = base * ratio;
      const g = ctx.createGain();
      const peak = Math.max(0.0002, gain * (amps ? amps[i] ?? 0.2 : 0.5));
      const start = now + i * 0.008;
      const life = seconds * (1 - i * 0.08);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(peak, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.00008, start + Math.max(0.3, life));
      osc.connect(g);
      g.connect(this.master);
      g.connect(this.send);
      osc.start(start);
      osc.stop(start + Math.max(0.4, life) + 0.1);
    });
  }

  /** A soft plucked string: triangle fundamental with a whisper of octave. */
  pluck(freq, when = 0, gain = 0.03, life = 1.8) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const start = ctx.currentTime + when;
    const body = ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.setValueAtTime(2600, start);
    body.frequency.exponentialRampToValueAtTime(900, start + life * 0.7);
    body.Q.value = 0.4;
    body.connect(this.master);
    body.connect(this.send);
    for (const [ratio, amp] of [[1, 1], [2, 0.18]]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(gain * amp, start + 0.014);
      g.gain.exponentialRampToValueAtTime(0.00008, start + life);
      osc.connect(g);
      g.connect(body);
      osc.start(start);
      osc.stop(start + life + 0.1);
    }
  }

  bell(pitch = 1, gain = 0.18) {
    this.strike([1, 2.01, 2.98, 4.06], 392 * pitch, gain, 4.6, [1, 0.4, 0.2, 0.08]);
  }

  /**
   * One rosary bead: a soft wooden tick with a warm, bell-like body above it.
   * The pitch walks up a pentatonic scale so ten beads sound like one calm phrase.
   */
  bead(index = 1) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0];
    const note = scale[(Math.max(1, index) - 1) % scale.length];
    // wooden body: a short plucked tone, quiet
    this.pluck(note, 0, 0.048, 1.15);
    // the bead itself touching the string — a very short, soft wooden tick
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.05);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750, now);
    filter.frequency.exponentialRampToValueAtTime(950, now + 0.05);
    filter.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    g.connect(this.send);
    src.start(now);
    src.stop(now + 0.07);
    // a whisper of small bell an octave up
    this.strike([1, 2.0], note * 2, 0.016, 1.8, [1, 0.22]);
  }

  /** A decade complete: one warm, wide chord that opens and slowly settles. */
  rosaryChord() {
    if (!this.ctx || !this.enabled) return;
    if (this.ctx.state !== 'running') return;
    // C major add9, spread low to high like a small choir answering
    const choir = [261.63, 392.0, 523.25, 659.25, 783.99];
    choir.forEach((freq, i) => {
      this.strike([1, 2.01, 3.0], freq, 0.05 - i * 0.004, 5.4, [1, 0.3, 0.1], i * 0.11);
    });
    // a low warm bell underneath, and two soft sparkles on top
    this.strike([1, 2.0, 2.98, 4.02], 130.81, 0.055, 6.4, [1, 0.45, 0.2, 0.07]);
    this.pluck(1046.5, 0.36, 0.026, 2.6);
    this.pluck(1318.51, 0.62, 0.02, 2.4);
  }

  /** Clear two-note chime for a candle being lit or a prayer beginning. */
  chime() {
    if (!this.ctx || !this.enabled) return;
    this.strike([1, 2, 3.02], 1046.5, 0.055, 2.2, [1, 0.22, 0.07]);
    this.strike([1, 2, 3.02], 1318.51, 0.042, 2.0, [1, 0.2, 0.06], 0.16);
  }

  /** 성수에 손을 담그는 소리 — 물그릇을 스치는 짧은 물결과 물방울 몇 방울. */
  water() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.6);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1500, now);
    bp.frequency.exponentialRampToValueAtTime(680, now + 0.42);
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    g.connect(this.send);
    src.start(now);
    src.stop(now + 0.55);
    [0, 0.09, 0.17].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const base = 1150 - i * 130;
      osc.frequency.setValueAtTime(base, now + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + offset + 0.09);
      const dg = ctx.createGain();
      dg.gain.setValueAtTime(0.0001, now + offset);
      dg.gain.linearRampToValueAtTime(0.028 - i * 0.006, now + offset + 0.008);
      dg.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);
      osc.connect(dg);
      dg.connect(this.master);
      dg.connect(this.send);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    });
  }

  candle() {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    // a small, soft breath of air as the wick catches — high and quick, no rumble
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(3200, now + 0.3);
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    g.connect(this.send);
    src.start(now);
    src.stop(now + 0.42);
  }

  /**
   * 무거운 나무 문이 열리는 소리 — 빗장이 풀리는 작은 쇳소리, 문틀을 타고 도는
   * 낮은 삐걱임, 그리고 바닥을 누르는 묵직한 저음. 성당 안으로 들어갈 때 문턱에서
   * 공기가 바뀌는 느낌을 소리로 먼저 들려준다.
   */
  door(open = true) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (open) {
      // 문틀을 타고 도는 삐걱임: 밴드패스 노이즈의 진폭을 울퉁불퉁하게 흔든다.
      const dur = 1.55;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(dur + 0.2);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(430, now);
      bp.frequency.linearRampToValueAtTime(255, now + dur);
      bp.Q.value = 7.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      const steps = 10;
      for (let i = 0; i <= steps; i += 1) {
        const t = now + (i / steps) * dur;
        const amp = 0.018 + 0.05 * Math.abs(Math.sin(i * 1.9)) * (1 - i / (steps + 3));
        g.gain.linearRampToValueAtTime(amp, t);
      }
      g.gain.linearRampToValueAtTime(0.0001, now + dur + 0.12);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      g.connect(this.send);
      src.start(now);
      src.stop(now + dur + 0.15);
      // 묵직한 무게: 낮은 사인이 바닥을 한 번 누른다.
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(74, now);
      sub.frequency.exponentialRampToValueAtTime(47, now + 0.6);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, now);
      sg.gain.linearRampToValueAtTime(0.075, now + 0.07);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
      sub.connect(sg);
      sg.connect(this.master);
      sub.start(now);
      sub.stop(now + 0.8);
      // 빗장이 풀리는 작은 쇳소리
      this.strike([1, 2.4, 3.7], 760, 0.018, 0.8, [1, 0.3, 0.1]);
      return;
    }
    // 닫힐 때: 문짝이 문틀에 닿는 낮은 나무 울림
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(120, now);
    thump.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(0.1, now + 0.01);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    thump.connect(tg);
    tg.connect(this.master);
    tg.connect(this.send);
    thump.start(now);
    thump.stop(now + 0.45);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.3);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(240, now + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    g.connect(this.send);
    src.start(now);
    src.stop(now + 0.32);
  }

  /**
   * One quiet footfall. 문밖(자갈·돌길)은 살짝 바삭하고, 성전 안은 목재 마루와
   * 돌바닥의 낮고 둥근 울림에 잔향을 조금 더 얹어 다르게 들린다.
   */
  step(space = 0) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now - this.lastStep < 0.22) return;
    this.lastStep = now;
    const indoors = space === 1;

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(indoors ? 132 : 152, now);
    thump.frequency.exponentialRampToValueAtTime(indoors ? 76 : 88, now + 0.09);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0, now);
    tg.gain.linearRampToValueAtTime(indoors ? 0.042 : 0.055, now + 0.006);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + (indoors ? 0.13 : 0.11));
    thump.connect(tg);
    tg.connect(this.master);
    if (indoors) tg.connect(this.send);
    thump.start(now);
    thump.stop(now + 0.15);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = indoors ? 'lowpass' : 'bandpass';
    if (indoors) {
      filter.frequency.value = 880;
    } else {
      filter.frequency.value = 2100;
      filter.Q.value = 0.9;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(indoors ? 0.012 : 0.024, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    if (indoors) g.connect(this.send);
    src.start(now);
    src.stop(now + 0.1);
  }
}
