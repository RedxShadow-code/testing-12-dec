/**
 * Tactile Web Audio synthesizer for paper clicks, unlock chimes,
 * cafe chords, inhaler pops, cake catch chimes, and soft engine hum.
 * Never auto-plays before explicit user interaction.
 */

export type SoundMood = 'rainy-cafe' | 'morning-garden' | 'night-library';

const SOUND_MOOD_STORAGE_KEY = 'tfy-sound-mood-v1';

export function loadSavedSoundMood(): SoundMood {
  if (typeof window === 'undefined') return 'rainy-cafe';
  try {
    const raw = window.localStorage.getItem(SOUND_MOOD_STORAGE_KEY);
    if (
      raw === 'rainy-cafe' ||
      raw === 'morning-garden' ||
      raw === 'night-library'
    ) {
      return raw;
    }
    return 'rainy-cafe';
  } catch {
    return 'rainy-cafe';
  }
}

export function saveSoundMood(mood: SoundMood): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_MOOD_STORAGE_KEY, mood);
  } catch {
    // Ignore storage quota / privacy errors
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private soundMood: SoundMood = loadSavedSoundMood();
  private engineNodes: { osc: OscillatorNode; gain: GainNode } | null = null;
  private ambientWanted = false;
  private ambientRunning = false;
  private ambientTimer: number | null = null;
  private ambientNodes: {
    master: GainNode;
    busA: GainNode;
    busB: GainNode;
    sources: AudioNode[];
    lfoOscs: OscillatorNode[];
  } | null = null;
  private ambientPhaseTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopEngine();
      this.stopAmbient(false);
    } else if (this.ambientWanted) {
      this.startAmbient();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getSoundMood(): SoundMood {
    return this.soundMood;
  }

  public setSoundMood(mood: SoundMood, ensureAudible = true) {
    this.soundMood = mood;
    saveSoundMood(mood);
    if (ensureAudible && this.muted) {
      this.muted = false;
    }
    if (!this.muted) {
      this.stopAmbient(false);
      this.ambientWanted = true;
      this.startAmbient(mood);
    }
  }

  /** Computes gentle mix weights for the active SoundMood */
  private computeMoodMix(mood: SoundMood): {
    busAWeight: number;
    busBWeight: number;
  } {
    switch (mood) {
      case 'rainy-cafe':
        return { busAWeight: 0.85, busBWeight: 0.72 };
      case 'morning-garden':
        return { busAWeight: 0.45, busBWeight: 0.95 };
      case 'night-library':
        return { busAWeight: 0.58, busBWeight: 0.78 };
    }
  }

  public startAmbient(overrideMood?: SoundMood) {
    if (overrideMood) {
      this.soundMood = overrideMood;
      saveSoundMood(overrideMood);
    }
    this.ambientWanted = true;
    if (this.muted || this.ambientRunning) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const mood = this.soundMood;

    try {
      const initialMix = this.computeMoodMix(mood);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.048, ctx.currentTime + 1.5);
      master.connect(ctx.destination);

      const busA = ctx.createGain();
      busA.gain.setValueAtTime(initialMix.busAWeight, ctx.currentTime);
      busA.connect(master);

      const busB = ctx.createGain();
      busB.gain.setValueAtTime(initialMix.busBWeight, ctx.currentTime);
      busB.connect(master);

      // Build 5-second warm pink-noise texture buffer
      const sampleRate = ctx.sampleRate;
      const len = Math.floor(sampleRate * 5);
      const buffer = ctx.createBuffer(1, len, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.018) * 0.65;
      }

      const noiseA = ctx.createBufferSource();
      noiseA.buffer = buffer;
      noiseA.loop = true;

      const filterA = ctx.createBiquadFilter();
      if (mood === 'rainy-cafe') {
        filterA.type = 'bandpass';
        filterA.frequency.setValueAtTime(360, ctx.currentTime);
        filterA.Q.setValueAtTime(0.95, ctx.currentTime);
      } else if (mood === 'morning-garden') {
        filterA.type = 'bandpass';
        filterA.frequency.setValueAtTime(520, ctx.currentTime);
        filterA.Q.setValueAtTime(0.85, ctx.currentTime);
      } else {
        // Night Library: deep hushed room warmth / distant hearth rumble
        filterA.type = 'lowpass';
        filterA.frequency.setValueAtTime(210, ctx.currentTime);
        filterA.Q.setValueAtTime(0.7, ctx.currentTime);
      }

      const gainA = ctx.createGain();
      gainA.gain.setValueAtTime(mood === 'morning-garden' ? 0.34 : 0.55, ctx.currentTime);

      const lfoA = ctx.createOscillator();
      const lfoAGain = ctx.createGain();
      lfoA.frequency.setValueAtTime(mood === 'morning-garden' ? 0.14 : 0.19, ctx.currentTime);
      lfoAGain.gain.setValueAtTime(0.16, ctx.currentTime);
      lfoA.connect(lfoAGain);
      lfoAGain.connect(gainA.gain);

      noiseA.connect(filterA);
      filterA.connect(gainA);
      gainA.connect(busA);

      const noiseB = ctx.createBufferSource();
      noiseB.buffer = buffer;
      noiseB.loop = true;

      const filterB = ctx.createBiquadFilter();
      if (mood === 'rainy-cafe') {
        // Soft steady rain patter wash on café windowpane
        filterB.type = 'highpass';
        filterB.frequency.setValueAtTime(1650, ctx.currentTime);
        filterB.Q.setValueAtTime(0.65, ctx.currentTime);
      } else if (mood === 'morning-garden') {
        // Airy rustling leaves shimmer
        filterB.type = 'bandpass';
        filterB.frequency.setValueAtTime(1320, ctx.currentTime);
        filterB.Q.setValueAtTime(1.15, ctx.currentTime);
      } else {
        // Quiet library parchment air resonance
        filterB.type = 'bandpass';
        filterB.frequency.setValueAtTime(440, ctx.currentTime);
        filterB.Q.setValueAtTime(1.4, ctx.currentTime);
      }

      const gainB = ctx.createGain();
      gainB.gain.setValueAtTime(
        mood === 'rainy-cafe' ? 0.36 : mood === 'night-library' ? 0.14 : 0.24,
        ctx.currentTime
      );

      const lfoB = ctx.createOscillator();
      const lfoBGain = ctx.createGain();
      lfoB.frequency.setValueAtTime(mood === 'rainy-cafe' ? 0.27 : 0.21, ctx.currentTime);
      lfoBGain.gain.setValueAtTime(0.1, ctx.currentTime);
      lfoB.connect(lfoBGain);
      lfoBGain.connect(gainB.gain);

      noiseB.connect(filterB);
      filterB.connect(gainB);
      gainB.connect(busB);

      noiseA.start(0);
      noiseB.start(0, 1.7);
      lfoA.start(0);
      lfoB.start(0);

      this.ambientNodes = {
        master,
        busA,
        busB,
        sources: [
          noiseA,
          noiseB,
          filterA,
          filterB,
          gainA,
          gainB,
          lfoAGain,
          lfoBGain,
        ],
        lfoOscs: [lfoA, lfoB],
      };
      this.ambientRunning = true;

      let libraryTickToggle = false;

      const scheduleAccentEvent = () => {
        if (!this.ambientRunning || this.muted || !this.ctx || !this.ambientNodes) {
          return;
        }
        const now = this.ctx.currentTime;

        if (mood === 'morning-garden') {
          // Delicate 2-to-3-note morning birdsong chirp
          const notes = 2 + Math.floor(Math.random() * 2);
          const baseFreq = 1950 + Math.random() * 1150;
          for (let n = 0; n < notes; n++) {
            const t = now + n * (0.11 + Math.random() * 0.05);
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            const fStart = baseFreq * (1 + n * 0.08);
            const fPeak = fStart * (1.14 + Math.random() * 0.14);
            osc.frequency.setValueAtTime(fStart, t);
            osc.frequency.exponentialRampToValueAtTime(fPeak, t + 0.045);
            osc.frequency.exponentialRampToValueAtTime(fStart * 0.92, t + 0.095);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(0.38, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
            osc.connect(g);
            g.connect(this.ambientNodes.busB);
            osc.start(t);
            osc.stop(t + 0.11);
          }
          this.ambientTimer = window.setTimeout(
            scheduleAccentEvent,
            1900 + Math.random() * 2600
          );
          return;
        }

        if (mood === 'night-library') {
          // Soft antique wooden library clock tick-tock + occasional gentle page rustle
          libraryTickToggle = !libraryTickToggle;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(libraryTickToggle ? 980 : 760, now);
          osc.frequency.exponentialRampToValueAtTime(220, now + 0.024);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.18, now + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
          osc.connect(g);
          g.connect(this.ambientNodes.busB);
          osc.start(now);
          osc.stop(now + 0.045);

          this.ambientTimer = window.setTimeout(scheduleAccentEvent, 1150);
          return;
        }

        // 'rainy-cafe': alternating raindrop plinks and soft porcelain saucer clinks
        if (Math.random() < 0.68) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          const f0 = 760 + Math.random() * 520;
          osc.frequency.setValueAtTime(f0, now);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + 0.045);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.14, now + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
          osc.connect(g);
          g.connect(this.ambientNodes.busB);
          osc.start(now);
          osc.stop(now + 0.1);
        } else {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(2240 + Math.random() * 520, now);
          g.gain.setValueAtTime(0.16, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
          osc.connect(g);
          g.connect(this.ambientNodes.busA);
          osc.start(now);
          osc.stop(now + 0.18);
        }

        this.ambientTimer = window.setTimeout(
          scheduleAccentEvent,
          1400 + Math.random() * 2200
        );
      };

      this.ambientTimer = window.setTimeout(scheduleAccentEvent, 850);
    } catch {
      this.ambientRunning = false;
    }
  }

  public stopAmbient(clearWanted = true) {
    if (clearWanted) {
      this.ambientWanted = false;
    }
    this.ambientRunning = false;
    if (this.ambientTimer !== null) {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (this.ambientPhaseTimer !== null) {
      window.clearInterval(this.ambientPhaseTimer);
      this.ambientPhaseTimer = null;
    }
    if (this.ambientNodes) {
      try {
        this.ambientNodes.lfoOscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
        this.ambientNodes.sources.forEach((node) => {
          try {
            if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
              (node as AudioScheduledSourceNode).stop();
            }
            node.disconnect();
          } catch {
            // ignore
          }
        });
        this.ambientNodes.busA.disconnect();
        this.ambientNodes.busB.disconnect();
        this.ambientNodes.master.disconnect();
      } catch {
        // ignore
      }
      this.ambientNodes = null;
    }
  }

  public playPaperTap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.06);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /**
   * Tactile cushioned rubber-stamp & wet-ink thump for stamping a passport
   * or selecting one of the four keepsake options.
   */
  public playInkThump() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Cushioned rubber stamp body thump through warm lowpass filter
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);
    lp.Q.setValueAtTime(1.1, now);
    lp.connect(ctx.destination);

    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(148, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(46, now + 0.095);
    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(0.24, now + 0.005);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(lp);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.13);

    // 2. Subtle damped wet-ink pad contact transient
    const len = Math.max(64, Math.floor(ctx.sampleRate * 0.032));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 6.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(840, now);
    bp.frequency.exponentialRampToValueAtTime(360, now + 0.028);
    bp.Q.setValueAtTime(1.7, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.11, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 3. Soft stamp lift settle resonance
    const liftOsc = ctx.createOscillator();
    const liftGain = ctx.createGain();
    liftOsc.type = 'sine';
    liftOsc.frequency.setValueAtTime(92, now + 0.022);
    liftOsc.frequency.exponentialRampToValueAtTime(52, now + 0.085);
    liftGain.gain.setValueAtTime(0.001, now + 0.022);
    liftGain.gain.linearRampToValueAtTime(0.08, now + 0.03);
    liftGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    liftOsc.connect(liftGain);
    liftGain.connect(lp);
    liftOsc.start(now + 0.022);
    liftOsc.stop(now + 0.1);
  }

  public playLockRattle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.08].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(140, now + offset);
      osc.frequency.linearRampToValueAtTime(95, now + offset + 0.06);
      gain.gain.setValueAtTime(0.05, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.075);
    });
  }

  public playUnlockChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.09, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.36);
    });
  }

  public playChord(freqs: number[]) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      gain.gain.setValueAtTime(0.06, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.78);
    });
  }

  public playPuff() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playCatchNote(step: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const scale = [392.0, 440.0, 493.88, 523.25, 659.25];
    const freq = scale[Math.min(step, scale.length - 1)];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playGavelThump() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep wooden body thump
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(145, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    bodyGain.gain.setValueAtTime(0.32, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.19);

    // Crisp wood-block knock transient
    const knockOsc = ctx.createOscillator();
    const knockGain = ctx.createGain();
    knockOsc.type = 'square';
    knockOsc.frequency.setValueAtTime(340, now);
    knockOsc.frequency.exponentialRampToValueAtTime(95, now + 0.045);
    knockGain.gain.setValueAtTime(0.11, now);
    knockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    knockOsc.connect(knockGain);
    knockGain.connect(ctx.destination);
    knockOsc.start(now);
    knockOsc.stop(now + 0.055);
  }

  public toggleEngine(enable: boolean): boolean {
    if (!enable) {
      this.stopEngine();
      return false;
    }
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.stopEngine();
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, ctx.currentTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, ctx.currentTime);
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    this.engineNodes = { osc, gain };
    return true;
  }

  public playTypewriterKey() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp mechanical hammer strike noise burst
    const len = Math.floor(ctx.sampleRate * 0.028);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 6);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200 + Math.random() * 900, now);
    filter.Q.setValueAtTime(1.6, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.085, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // Subtle platen body click
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340 + Math.random() * 90, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.024);
    oGain.gain.setValueAtTime(0.04, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.028);
  }

  /** Plays a short burst of mechanical typewriter strikes with randomized human typing delays */
  public playTypewriterBurst(strokes = 14): () => void {
    const timers: number[] = [];
    let cancelled = false;
    let elapsed = 30;

    for (let i = 0; i < strokes; i++) {
      const jitter = 38 + Math.random() * 72 + (i % 5 === 4 ? 55 : 0);
      elapsed += jitter;
      const tid = window.setTimeout(() => {
        if (!cancelled && !this.muted) {
          this.playTypewriterKey();
        }
      }, elapsed);
      timers.push(tid);
    }

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }

  /** Plays a vintage electromechanical telegram ticker-tape & relay burst */
  public playTelegramTicker(): () => void {
    const timers: number[] = [];
    let cancelled = false;

    const triggerTick = (isDash: boolean) => {
      if (cancelled || this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = isDash ? 0.068 : 0.032;

      // Crisp relay clack transient
      const clack = ctx.createOscillator();
      const clackGain = ctx.createGain();
      clack.type = 'square';
      clack.frequency.setValueAtTime(1650 + Math.random() * 240, now);
      clack.frequency.exponentialRampToValueAtTime(520, now + 0.018);
      clackGain.gain.setValueAtTime(0.055, now);
      clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
      clack.connect(clackGain);
      clackGain.connect(ctx.destination);
      clack.start(now);
      clack.stop(now + 0.025);

      // Telegraph tone pulse (880Hz dot/dash)
      const tone = ctx.createOscillator();
      const toneGain = ctx.createGain();
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(860 + (isDash ? 45 : 0), now);
      toneGain.gain.setValueAtTime(0.001, now);
      toneGain.gain.linearRampToValueAtTime(0.048, now + 0.006);
      toneGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      tone.connect(toneGain);
      toneGain.connect(ctx.destination);
      tone.start(now);
      tone.stop(now + dur + 0.01);
    };

    // Classic dispatch telegraph cadence: · − · · − · ·
    const pattern = [0, 1, 0, 0, 1, 0, 1, 0, 0];
    let elapsed = 15;
    for (const bit of pattern) {
      const tid = window.setTimeout(() => triggerTick(bit === 1), elapsed);
      timers.push(tid);
      elapsed += (bit === 1 ? 105 : 64) + Math.random() * 26;
    }

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }

  /** Soft liquid tea/coffee stain droplet plink */
  public playTeaDrip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(410, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.065);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** Delicate celestial crystal bell note when connecting constellation stars */
  public playStarNote(step: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const scale = [783.99, 880.0, 987.77, 1046.5, 1318.51];
    const freq = scale[Math.min(Math.max(0, step), scale.length - 1)];
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  /** Subtle, ethereal shimmering celestial chime triggered when a full constellation connects */
  public playCelestialChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Gentle lowpass filter so shimmer stays velvety and airy
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3600, now);
    lp.frequency.exponentialRampToValueAtTime(1600, now + 1.4);
    lp.connect(ctx.destination);

    // Ethereal Cmaj9 crystal shimmer arpeggio + soft octave harmonic sparkle
    const voices = [
      { freq: 523.25, delay: 0.0, dur: 1.35, amp: 0.048 },
      { freq: 659.25, delay: 0.08, dur: 1.3, amp: 0.045 },
      { freq: 783.99, delay: 0.16, dur: 1.25, amp: 0.042 },
      { freq: 987.77, delay: 0.24, dur: 1.2, amp: 0.04 },
      { freq: 1318.51, delay: 0.32, dur: 1.35, amp: 0.036 },
      { freq: 1567.98, delay: 0.41, dur: 1.4, amp: 0.028 },
    ];

    voices.forEach(({ freq, delay, dur, amp }) => {
      const t = now + delay;

      const fundamental = ctx.createOscillator();
      const fGain = ctx.createGain();
      fundamental.type = 'sine';
      fundamental.frequency.setValueAtTime(freq, t);
      fGain.gain.setValueAtTime(0.0001, t);
      fGain.gain.linearRampToValueAtTime(amp, t + 0.035);
      fGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      fundamental.connect(fGain);
      fGain.connect(lp);
      fundamental.start(t);
      fundamental.stop(t + dur + 0.03);

      // Faint airy octave overtone with slight shimmer detune
      const shimmer = ctx.createOscillator();
      const sGain = ctx.createGain();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(freq * 2.003, t);
      sGain.gain.setValueAtTime(0.0001, t);
      sGain.gain.linearRampToValueAtTime(amp * 0.26, t + 0.045);
      sGain.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.72);
      shimmer.connect(sGain);
      sGain.connect(lp);
      shimmer.start(t);
      shimmer.stop(t + dur * 0.75);
    });
  }

  private lastCrackVariant = -1;

  /**
   * Plays one of 5 distinct randomized wood/paper/wax break sound variations
   * when cracking open a Wax-Sealed Mystery card so each day feels tactile and unique.
   */
  public playWaxCrack(_day?: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Pick a random variation different from the previous break
    let variant = Math.floor(Math.random() * 5);
    if (variant === this.lastCrackVariant) {
      variant = (variant + 1 + Math.floor(Math.random() * 4)) % 5;
    }
    this.lastCrackVariant = variant;

    const triggerNoiseBurst = (
      offset: number,
      dur: number,
      centerHz: number,
      endHz: number,
      q: number,
      amp: number,
      decay = 7.5
    ) => {
      const t = now + offset;
      const len = Math.max(64, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * decay);
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(centerHz, t);
      if (endHz !== centerHz) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(60, endHz),
          t + dur
        );
      }
      filter.Q.setValueAtTime(q, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
    };

    const triggerBodyThump = (
      offset: number,
      startHz: number,
      endHz: number,
      dur: number,
      amp: number,
      type: OscillatorType = 'triangle'
    ) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startHz, t);
      osc.frequency.exponentialRampToValueAtTime(endHz, t + dur);
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.006);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.012);
    };

    const triggerShardClink = (offset: number, freq: number, amp: number) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, t + 0.09);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.095);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    };

    // Tactile press-in wax thumb impression before the snap
    triggerBodyThump(0, 145, 52, 0.055, 0.14, 'sine');

    switch (variant) {
      case 0:
        // 1. Deep Beeswax Fracture + Micro-Crackles + Parchment Peel
        triggerBodyThump(0.018, 220, 64, 0.095, 0.21, 'triangle');
        triggerNoiseBurst(0.02, 0.044, 3100, 2200, 2.3, 0.24, 7.6);
        triggerNoiseBurst(0.052, 0.058, 4100, 1950, 2.0, 0.18, 6.2);
        triggerShardClink(0.036, 1860, 0.038);
        triggerShardClink(0.072, 2420, 0.026);
        triggerNoiseBurst(0.088, 0.11, 1650, 2750, 1.3, 0.12, 4.2);
        break;
      case 1:
        // 2. Crisp Sealing-Wax Twin Split + Hollow Paper Release
        triggerBodyThump(0.01, 260, 78, 0.1, 0.23, 'triangle');
        triggerNoiseBurst(0.015, 0.038, 1620, 1280, 3.1, 0.25, 8.2);
        triggerNoiseBurst(0.055, 0.046, 2580, 1750, 2.6, 0.19, 7.4);
        triggerShardClink(0.058, 2110, 0.034);
        triggerBodyThump(0.052, 136, 46, 0.085, 0.13, 'sine');
        triggerNoiseBurst(0.092, 0.095, 1950, 2900, 1.4, 0.1, 4.6);
        break;
      case 2:
        // 3. Heavy Stamped Crest Snap + Vellum Unstick Swoosh
        triggerNoiseBurst(0.012, 0.12, 1180, 2950, 1.45, 0.18, 3.8);
        triggerNoiseBurst(0.052, 0.044, 2650, 1850, 2.5, 0.23, 7.5);
        triggerBodyThump(0.048, 205, 58, 0.095, 0.2, 'triangle');
        triggerShardClink(0.064, 1740, 0.032);
        triggerShardClink(0.105, 2290, 0.022);
        break;
      case 3:
        // 4. Staccato Triple Resin Fracture + Desk Thud
        triggerNoiseBurst(0.01, 0.034, 1340, 980, 2.8, 0.22, 8.6);
        triggerNoiseBurst(0.038, 0.038, 2180, 1580, 2.4, 0.2, 8.0);
        triggerNoiseBurst(0.072, 0.05, 3150, 2150, 2.1, 0.16, 6.8);
        triggerBodyThump(0.014, 148, 44, 0.105, 0.2, 'triangle');
        triggerShardClink(0.076, 2540, 0.03);
        break;
      case 4:
      default:
        // 5. Folded Envelope Unseal + Amber Wax Shard Cascade
        triggerNoiseBurst(0.01, 0.075, 1650, 2400, 1.2, 0.13, 4.4);
        triggerNoiseBurst(0.032, 0.042, 3550, 2550, 2.8, 0.22, 8.0);
        triggerNoiseBurst(0.064, 0.052, 4250, 2850, 2.3, 0.16, 7.0);
        triggerBodyThump(0.026, 172, 50, 0.09, 0.17, 'sine');
        triggerShardClink(0.045, 1980, 0.032);
        triggerShardClink(0.088, 2680, 0.024);
        break;
    }
  }

  public stopEngine() {
    if (this.engineNodes) {
      try {
        this.engineNodes.osc.stop();
        this.engineNodes.osc.disconnect();
        this.engineNodes.gain.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.engineNodes = null;
    }
  }

  private lastMoonHoverAt = 0;
  private lastMoonDayHovered: number | null = null;
  private activeMoonGain: { gain: GainNode; ctx: AudioContext } | null = null;

  private getMoonPitchHz(day: number): number {
    const clamped = Math.max(0, Math.min(12, Math.round(day)));
    if (clamped >= 12) return 246.94;
    if (clamped <= 1) return 130.81;
    const progress = (11 - clamped) / 9;
    return 110 + progress * 55;
  }

  /**
   * Context-aware soft celestial audio texture triggered when hovering moon phase icons:
   * - Smoothly crossfades out any active moon voice when moving across days
   * - Plays a subtle pathway glide bridge when sweeping between consecutive days (|Δday| === 1)
   * - 'waning' or New Moon (Day 12): hollow resonant lunar night wind
   * - 'waxing' (Days 11 -> 3): deep, warm resonant celestial tone scaling with illumination
   * - Full Moon climax (Days 2 -> 0): deep fundamental + golden harmonic moonbeam bloom
   */
  public playMoonPhaseHover(
    day: number,
    direction: 'waxing' | 'waning' = 'waxing'
  ) {
    const nowMs = performance.now();
    if (nowMs - this.lastMoonHoverAt < 180) return;
    this.lastMoonHoverAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0, Math.min(12, Math.round(day)));
    const prevDay = this.lastMoonDayHovered;
    this.lastMoonDayHovered = clamped;

    // Crossfade previous moon hover voice down smoothly over 220ms
    if (this.activeMoonGain && this.activeMoonGain.ctx === ctx) {
      try {
        const g = this.activeMoonGain.gain.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value || 0.03), now);
        g.exponentialRampToValueAtTime(0.0001, now + 0.22);
      } catch {
        // Ignore already finished audio param ramps
      }
    }

    const masterVoiceGain = ctx.createGain();
    masterVoiceGain.gain.setValueAtTime(0.0001, now);
    masterVoiceGain.gain.linearRampToValueAtTime(1.0, now + 0.16);
    masterVoiceGain.connect(ctx.destination);
    this.activeMoonGain = { gain: masterVoiceGain, ctx };

    // Subtle consecutive-day pathway crossfade shimmer when cursor moves between adjacent days
    if (prevDay !== null && Math.abs(prevDay - clamped) === 1) {
      const bridgeOsc = ctx.createOscillator();
      const bridgeGain = ctx.createGain();
      bridgeOsc.type = 'sine';
      bridgeOsc.frequency.setValueAtTime(this.getMoonPitchHz(prevDay) * 2, now);
      bridgeOsc.frequency.exponentialRampToValueAtTime(
        this.getMoonPitchHz(clamped) * 2,
        now + 0.28
      );
      bridgeGain.gain.setValueAtTime(0.0001, now);
      bridgeGain.gain.linearRampToValueAtTime(0.022, now + 0.09);
      bridgeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      bridgeOsc.connect(bridgeGain);
      bridgeGain.connect(masterVoiceGain);
      bridgeOsc.start(now);
      bridgeOsc.stop(now + 0.36);
    }

    // 1. Hollow Lunar Wind for waning moons or the shadowed New Moon (Day 12)
    if (direction === 'waning' || clamped === 12) {
      const dur = 0.85;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(7.5, now);
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(255, now + dur * 0.55);
      bp.frequency.exponentialRampToValueAtTime(325, now + dur);

      const windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.0001, now);
      windGain.gain.linearRampToValueAtTime(0.055, now + 0.16);
      windGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noise.connect(bp);
      bp.connect(windGain);
      windGain.connect(masterVoiceGain);
      noise.start(now);

      const breath = ctx.createOscillator();
      const bGain = ctx.createGain();
      breath.type = 'sine';
      breath.frequency.setValueAtTime(293.66, now);
      breath.frequency.exponentialRampToValueAtTime(246.94, now + dur);
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(0.018, now + 0.14);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.9);
      breath.connect(bGain);
      bGain.connect(masterVoiceGain);
      breath.start(now);
      breath.stop(now + dur);
      return;
    }

    // 2. Full / Eve Moon (Days 2 -> 0): deep warm foundation + golden celestial chord
    if (clamped <= 2) {
      const dur = 0.95;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1450, now);
      lp.connect(masterVoiceGain);

      const notes =
        clamped <= 1
          ? [130.81, 261.63, 392.0, 523.25]
          : [130.81, 220.0, 329.63, 440.0];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.035);
        g.gain.setValueAtTime(0.0001, now + idx * 0.035);
        g.gain.linearRampToValueAtTime(
          idx === 0 ? 0.048 : 0.026,
          now + 0.14 + idx * 0.035
        );
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(lp);
        osc.start(now + idx * 0.035);
        osc.stop(now + dur + 0.04);
      });
      return;
    }

    // 3. Waxing Moon Phases (Days 11 -> 3): Deep, warm resonant tone rising softly with illumination
    const progress = (11 - clamped) / 8;
    const baseHz = 110 + progress * 55;
    const dur = 0.78;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(580 + progress * 480, now);
    lp.connect(masterVoiceGain);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(baseHz, now);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.055, now + 0.14);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    sub.connect(subGain);
    subGain.connect(lp);
    sub.start(now);
    sub.stop(now + dur + 0.02);

    const harmonic = ctx.createOscillator();
    const hGain = ctx.createGain();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(baseHz * 1.5, now + 0.04);
    hGain.gain.setValueAtTime(0.0001, now + 0.04);
    hGain.gain.linearRampToValueAtTime(0.024, now + 0.18);
    hGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.92);
    harmonic.connect(hGain);
    hGain.connect(lp);
    harmonic.start(now + 0.04);
    harmonic.stop(now + dur);
  }

  private lastGrandfatherChimeAt = 0;

  /**
   * Deep, resonant grandfather clock midnight chime triggered specifically when the
   * TwelveDayRoad countdown transitions to Day 0 at midnight.
   */
  public playGrandfatherClockChime() {
    const nowMs = performance.now();
    if (nowMs - this.lastGrandfatherChimeAt < 1800) return;
    this.lastGrandfatherChimeAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm mahogany clock-case resonance filter
    const cabinetLp = ctx.createBiquadFilter();
    cabinetLp.type = 'lowpass';
    cabinetLp.frequency.setValueAtTime(1180, now);
    cabinetLp.Q.setValueAtTime(0.8, now);
    cabinetLp.connect(ctx.destination);

    const strikeBell = (
      offsetSec: number,
      baseHz: number,
      durationSec: number,
      volume: number,
      deepTolling = false
    ) => {
      const t = now + offsetSec;

      // Felt-wrapped wooden hammer thump inside the clock cabinet
      const hammerOsc = ctx.createOscillator();
      const hammerGain = ctx.createGain();
      hammerOsc.type = 'triangle';
      hammerOsc.frequency.setValueAtTime(deepTolling ? 92 : 145, t);
      hammerOsc.frequency.exponentialRampToValueAtTime(deepTolling ? 34 : 52, t + 0.09);
      hammerGain.gain.setValueAtTime(volume * 0.45, t);
      hammerGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      hammerOsc.connect(hammerGain);
      hammerGain.connect(cabinetLp);
      hammerOsc.start(t);
      hammerOsc.stop(t + 0.13);

      // Cathedral / tubular bronze partials
      const partials: Array<{
        mult: number;
        amp: number;
        decay: number;
        type: OscillatorType;
      }> = deepTolling
        ? [
            { mult: 0.5, amp: volume * 0.95, decay: durationSec, type: 'sine' }, // Sub-bronze B1 (~61.7Hz)
            { mult: 1.0, amp: volume * 0.85, decay: durationSec * 0.92, type: 'triangle' }, // Fundamental B2 (~123.5Hz)
            { mult: 1.498, amp: volume * 0.42, decay: durationSec * 0.72, type: 'sine' }, // Fifth
            { mult: 2.0, amp: volume * 0.34, decay: durationSec * 0.62, type: 'sine' }, // Octave
            { mult: 2.52, amp: volume * 0.16, decay: durationSec * 0.36, type: 'sine' }, // Bell metallic shimmer
          ]
        : [
            { mult: 1.0, amp: volume * 0.72, decay: durationSec, type: 'triangle' },
            { mult: 2.0, amp: volume * 0.32, decay: durationSec * 0.72, type: 'sine' },
            { mult: 3.01, amp: volume * 0.12, decay: durationSec * 0.42, type: 'sine' },
          ];

      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(baseHz * p.mult, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(p.amp, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);
        osc.connect(g);
        g.connect(cabinetLp);
        osc.start(t);
        osc.stop(t + p.decay + 0.05);
      });
    };

    // 1. Classic deep Westminster prelude quarters (E3 -> G#3 -> F#3 -> B2)
    strikeBell(0.0, 164.81, 1.05, 0.075, false);
    strikeBell(0.28, 207.65, 1.05, 0.075, false);
    strikeBell(0.56, 185.0, 1.05, 0.078, false);
    strikeBell(0.84, 123.47, 1.55, 0.095, false);

    // 2. Heavy, deep grandfather clock midnight tolls (B2 + B1 sub-fundamental)
    strikeBell(1.38, 123.47, 2.55, 0.145, true);
    strikeBell(2.26, 123.47, 2.95, 0.13, true);
  }

  private lastLunarEchoAt = 0;

  /**
   * 'Lunar Echo' harmonic resonance layer triggered on moon icon hovers:
   * - Waxing phases: higher, sharper crystalline harmonic echo shimmering brighter toward Full Moon
   * - Waning / New Moon phases: deeper, mellower resonant overtone echoes fading gently
   */
  public playLunarEcho(
    day: number,
    direction: 'waxing' | 'waning' = 'waxing'
  ) {
    const nowMs = performance.now();
    if (nowMs - this.lastLunarEchoAt < 180) return;
    this.lastLunarEchoAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0, Math.min(12, Math.round(day)));
    const illum = clamped === 0 ? 1 : (12 - clamped) / 11;
    const isWaning = direction === 'waning' || clamped === 12;

    const filter = ctx.createBiquadFilter();
    if (isWaning) {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520 - illum * 120, now);
      filter.Q.setValueAtTime(1.4, now);
    } else {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(860 + illum * 920, now);
      filter.Q.setValueAtTime(1.6, now);
    }
    filter.connect(ctx.destination);

    // Waxing: higher, sharper frequencies (523Hz -> 988Hz)
    // Waning: deeper, mellower frequencies (220Hz -> 131Hz)
    const baseFreq = isWaning
      ? 220 - illum * 89.19
      : 523.25 + illum * 464.52;

    const taps = isWaning
      ? [
          { delay: 0.0, amp: 0.022, mult: 1.0, dur: 0.56 },
          { delay: 0.21, amp: 0.013, mult: 1.5, dur: 0.58 },
          { delay: 0.44, amp: 0.007, mult: 1.0, dur: 0.62 },
        ]
      : [
          { delay: 0.0, amp: 0.019, mult: 1.0, dur: 0.44 },
          { delay: 0.16, amp: 0.012, mult: 1.5, dur: 0.48 },
          { delay: 0.34, amp: 0.0065, mult: 2.0, dur: 0.52 },
        ];

    taps.forEach((tap) => {
      const t = now + tap.delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isWaning ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(baseFreq * tap.mult, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(tap.amp, t + 0.028);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + tap.dur);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(t);
      osc.stop(t + tap.dur + 0.04);
    });
  }

  /**
   * Crystal inkwell rim clink + liquid dip + warm gold nib scratch for the 3D desk stationery.
   */
  public playFountainPenDip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Crystal inkwell glass rim tap
    const rimOsc = ctx.createOscillator();
    const rimGain = ctx.createGain();
    rimOsc.type = 'sine';
    rimOsc.frequency.setValueAtTime(1920, now);
    rimOsc.frequency.exponentialRampToValueAtTime(1640, now + 0.18);
    rimGain.gain.setValueAtTime(0.045, now);
    rimGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    rimOsc.connect(rimGain);
    rimGain.connect(ctx.destination);
    rimOsc.start(now);
    rimOsc.stop(now + 0.22);

    // 2. Ink droplet liquid plop inside the bottle
    const drop = ctx.createOscillator();
    const dropGain = ctx.createGain();
    drop.type = 'sine';
    drop.frequency.setValueAtTime(340, now + 0.09);
    drop.frequency.exponentialRampToValueAtTime(780, now + 0.16);
    dropGain.gain.setValueAtTime(0.0001, now + 0.09);
    dropGain.gain.linearRampToValueAtTime(0.075, now + 0.11);
    dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    drop.connect(dropGain);
    dropGain.connect(ctx.destination);
    drop.start(now + 0.09);
    drop.stop(now + 0.26);

    // 3. Soft gold nib stroke flourish across parchment
    const len = Math.floor(ctx.sampleRate * 0.14);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now + 0.18);
    bp.Q.setValueAtTime(2.6, now + 0.18);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.055, now + 0.18);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now + 0.18);
  }

  /**
   * Gentle warm 2-note felt chime when bookmarking/keeping an emotional chapter bridge moment.
   */
  public playBookmarkKeep(index = 0) {
    const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25];
    const root = scale[index % scale.length];
    this.playChord([root, root * 1.25, root * 1.5]);
  }

  /**
   * Warm bandpass paper-shutter sweep for circular hole-punch iris aperture reveals.
   */
  public playIrisWhoosh() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.24);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.2);
    bp.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  /**
   * Crisp stop-motion paper stamp punch (two-stage low thump + felt paper slap).
   */
  public playSteppedStamp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.085);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Light escapement click + tiny warm harmonic for text scramble & split-letter replays.
   */
  public playScrambleTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const freqs = [587.33, 659.25, 783.99, 880.0];
    const freq = freqs[Math.floor(Math.random() * freqs.length)];
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.045);

    gain.gain.setValueAtTime(0.028, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /**
   * Gentle cinema rail sprocket click + warm overtone when gliding past 3D fly-through stations.
   */
  public playRailClickTick(stationIdx = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [329.63, 392.0, 440.0, 493.88, 523.25, 587.33];
    const hz = notes[Math.abs(stationIdx) % notes.length];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, now);
    gain.gain.setValueAtTime(0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /**
   * Subtle origami paper crease tap triggered by the custom paper cursor on pointer press.
   */
  public playPaperFoldClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.042);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1450, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.042, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    src.connect(hp);
    hp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }
}

export const soundEngine = new SoundEngine();
