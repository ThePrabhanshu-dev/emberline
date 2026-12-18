/**
 * All sound in EMBERLINE is synthesized at runtime with the Web Audio API.
 * There are no audio files to download, decode or license.
 */

export type SfxName =
  | 'ui'
  | 'move'
  | 'prism'
  | 'mote'
  | 'kindle'
  | 'dispel'
  | 'hit'
  | 'reflect'
  | 'fizzle'
  | 'flow'
  | 'slip'
  | 'complete'
  | 'fail';

interface ToneOptions {
  type: OscillatorType;
  freq: number;
  time: number;
  dur: number;
  gain: number;
  dest: AudioNode;
  endFreq?: number;
  filterFreq?: number;
  attack?: number;
  detune?: number;
}

const CHORD_ROOTS = [0, -4, 3, -2];
const ARP_SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
const ARP_MOTIF = [0, 2, 4, 2, 1, 4, 3, 2];
const MUSIC_GAIN = 0.5;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = true;
  private musicWanted = false;
  private musicTimer: number | null = null;
  private nextStepTime = 0;
  private step = 0;
  private rootMidi = 57;
  private bpm = 94;
  private intensity = 0.5;
  private ducked = false;

  setEnabled(value: boolean): void {
    this.enabled = value;
    if (value) this.unlock();
    const ctx = this.ctx;
    if (ctx && this.master) {
      const now = ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(value ? 0.82 : 0.0001, now, 0.03);
    }
    if (!value) {
      this.clearScheduler();
    } else if (this.musicWanted) {
      this.ensureScheduler();
    }
  }

  /** Create or wake the audio context. Call from a user gesture. */
  unlock(): void {
    if (!this.enabled) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      if (this.musicWanted) this.ensureScheduler();
      return;
    }
    if (typeof window === 'undefined') return;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      const musicBus = ctx.createGain();
      const sfxBus = ctx.createGain();
      master.gain.value = 0.82;
      musicBus.gain.value = MUSIC_GAIN;
      sfxBus.gain.value = 0.9;
      musicBus.connect(master);
      sfxBus.connect(master);
      master.connect(ctx.destination);

      const length = Math.floor(ctx.sampleRate * 1);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;

      this.ctx = ctx;
      this.master = master;
      this.musicBus = musicBus;
      this.sfxBus = sfxBus;
      this.noiseBuffer = buffer;
      if (ctx.state === 'suspended') void ctx.resume();
      if (this.musicWanted) {
        this.nextStepTime = ctx.currentTime + 0.08;
        this.ensureScheduler();
      }
    } catch {
      this.ctx = null;
      this.master = null;
      this.musicBus = null;
      this.sfxBus = null;
    }
  }

  startMusic(rootMidi: number, intensity: number): void {
    this.stopMusic();
    this.rootMidi = rootMidi;
    this.intensity = Math.max(0, Math.min(1, intensity));
    this.bpm = 88 + this.intensity * 16;
    this.step = 0;
    this.musicWanted = true;
    if (!this.enabled) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const now = ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(this.ducked ? 0.12 : MUSIC_GAIN, now);
    this.nextStepTime = now + 0.08;
    this.ensureScheduler();
  }

  stopMusic(): void {
    this.musicWanted = false;
    this.clearScheduler();
    const ctx = this.ctx;
    if (ctx && this.musicBus) {
      const now = ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(0.0001, now, 0.06);
    }
  }

  duck(shouldDuck: boolean): void {
    this.ducked = shouldDuck;
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const now = ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(shouldDuck ? 0.12 : MUSIC_GAIN, now, 0.08);
  }

  sfx(name: SfxName): void {
    if (!this.enabled) return;
    this.unlock();
    const ctx = this.ctx;
    const dest = this.sfxBus;
    if (!ctx || !dest) return;
    const t = ctx.currentTime + 0.012;

    switch (name) {
      case 'ui':
        this.tone({ type: 'sine', freq: 620, endFreq: 780, time: t, dur: 0.07, gain: 0.07, dest });
        break;
      case 'move':
        this.tone({
          type: 'sine',
          freq: 360,
          endFreq: 460,
          time: t,
          dur: 0.065,
          gain: 0.06,
          dest,
          filterFreq: 1400,
        });
        break;
      case 'prism':
        [72, 76, 84].forEach((note, index) => {
          this.tone({
            type: 'triangle',
            freq: midiToFreq(note),
            time: t + index * 0.055,
            dur: 0.3,
            gain: 0.09,
            dest,
          });
        });
        this.noise({ time: t, dur: 0.12, gain: 0.035, dest, filterType: 'highpass', freq: 4200 });
        break;
      case 'mote':
        this.tone({ type: 'sine', freq: 880, endFreq: 1280, time: t, dur: 0.09, gain: 0.055, dest });
        this.tone({ type: 'sine', freq: 1320, time: t + 0.035, dur: 0.08, gain: 0.035, dest });
        break;
      case 'kindle':
        this.tone({
          type: 'sawtooth',
          freq: 180,
          endFreq: 560,
          time: t,
          dur: 0.2,
          gain: 0.085,
          dest,
          filterFreq: 1400,
        });
        this.tone({
          type: 'triangle',
          freq: 480,
          endFreq: 1160,
          time: t,
          dur: 0.23,
          gain: 0.075,
          dest,
          filterFreq: 3000,
        });
        this.tone({ type: 'sine', freq: 120, endFreq: 55, time: t, dur: 0.16, gain: 0.12, dest });
        this.noise({ time: t, dur: 0.18, gain: 0.055, dest, filterType: 'bandpass', freq: 1100, q: 0.8 });
        break;
      case 'dispel':
        [84, 88, 93].forEach((note, index) => {
          this.tone({
            type: 'triangle',
            freq: midiToFreq(note),
            time: t + index * 0.03,
            dur: 0.3,
            gain: 0.075,
            dest,
          });
        });
        this.noise({ time: t, dur: 0.14, gain: 0.035, dest, filterType: 'highpass', freq: 5200 });
        break;
      case 'hit':
        this.tone({ type: 'sine', freq: 150, endFreq: 42, time: t, dur: 0.32, gain: 0.28, dest });
        this.tone({
          type: 'square',
          freq: 110,
          endFreq: 58,
          time: t,
          dur: 0.18,
          gain: 0.06,
          dest,
          filterFreq: 520,
        });
        this.noise({ time: t, dur: 0.24, gain: 0.16, dest, filterType: 'lowpass', freq: 900 });
        break;
      case 'reflect':
        this.tone({
          type: 'sawtooth',
          freq: 440,
          endFreq: 280,
          time: t,
          dur: 0.12,
          gain: 0.08,
          dest,
          filterFreq: 1700,
        });
        this.tone({
          type: 'square',
          freq: 220,
          endFreq: 170,
          time: t + 0.07,
          dur: 0.1,
          gain: 0.05,
          dest,
          filterFreq: 900,
        });
        this.noise({ time: t, dur: 0.1, gain: 0.07, dest, filterType: 'bandpass', freq: 1600, q: 2 });
        break;
      case 'fizzle':
        this.tone({ type: 'sine', freq: 180, endFreq: 115, time: t, dur: 0.13, gain: 0.07, dest });
        this.noise({ time: t, dur: 0.05, gain: 0.04, dest, filterType: 'bandpass', freq: 500, q: 1 });
        break;
      case 'flow':
        [72, 76, 79, 84].forEach((note, index) => {
          this.tone({
            type: 'triangle',
            freq: midiToFreq(note),
            time: t + index * 0.052,
            dur: 0.32,
            gain: 0.075,
            dest,
          });
        });
        break;
      case 'slip':
        this.tone({ type: 'sine', freq: 720, endFreq: 900, time: t, dur: 0.07, gain: 0.038, dest });
        break;
      case 'complete': {
        const notes = [60, 64, 67, 72, 76, 79, 84];
        notes.forEach((note, index) => {
          const when = t + index * 0.105;
          this.tone({
            type: 'triangle',
            freq: midiToFreq(note),
            time: when,
            dur: 0.52,
            gain: 0.095,
            dest,
          });
          this.tone({
            type: 'sine',
            freq: midiToFreq(note + 12),
            time: when,
            dur: 0.38,
            gain: 0.035,
            dest,
          });
        });
        [48, 55, 64, 72, 76].forEach((note) => {
          this.tone({
            type: 'sine',
            freq: midiToFreq(note),
            time: t + 0.62,
            dur: 2.1,
            gain: 0.045,
            dest,
            attack: 0.25,
          });
        });
        this.noise({ time: t + 0.6, dur: 0.8, gain: 0.022, dest, filterType: 'highpass', freq: 4200 });
        break;
      }
      case 'fail': {
        [57, 55, 52, 48].forEach((note, index) => {
          this.tone({
            type: 'triangle',
            freq: midiToFreq(note),
            time: t + index * 0.16,
            dur: 0.5,
            gain: 0.085,
            dest,
          });
        });
        this.tone({ type: 'sine', freq: 110, endFreq: 45, time: t + 0.5, dur: 0.55, gain: 0.14, dest });
        break;
      }
      default:
        break;
    }
  }

  dispose(): void {
    this.stopMusic();
    this.musicWanted = false;
    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    if (ctx) void ctx.close().catch(() => undefined);
  }

  // ------------------------------------------------------------ music loop

  private ensureScheduler(): void {
    const ctx = this.ctx;
    if (!ctx || this.musicTimer != null || !this.musicWanted || !this.enabled) return;
    this.nextStepTime = Math.max(this.nextStepTime, ctx.currentTime + 0.05);
    this.musicTimer = window.setInterval(() => this.scheduler(), 60);
  }

  private clearScheduler(): void {
    if (this.musicTimer != null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduler(): void {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || ctx.state !== 'running' || !this.musicWanted) return;
    if (this.nextStepTime < ctx.currentTime - 0.4) this.nextStepTime = ctx.currentTime + 0.05;
    while (this.nextStepTime < ctx.currentTime + 0.18) {
      this.scheduleStep(this.step, this.nextStepTime);
      this.step += 1;
      this.nextStepTime += 60 / this.bpm / 2;
    }
  }

  private scheduleStep(step: number, time: number): void {
    const music = this.musicBus;
    if (!music) return;
    const chordIndex = Math.floor(step / 8) % CHORD_ROOTS.length;
    const chordShift = CHORD_ROOTS[chordIndex];
    const barStep = step % 8;
    const phrase16 = Math.floor(step / 16) % 4;
    const lift = phrase16 === 3 ? 12 : 0;

    // Lead pluck.
    const degree = ARP_SCALE[ARP_MOTIF[barStep] % ARP_SCALE.length];
    const leadNote = this.rootMidi + chordShift + 12 + lift + degree;
    this.tone({
      type: 'triangle',
      freq: midiToFreq(leadNote),
      time,
      dur: 0.42,
      gain: 0.06 + this.intensity * 0.018,
      dest: music,
      filterFreq: 2100,
    });

    // Quiet echo an octave up on alternate bars.
    if (barStep === 2 || barStep === 6) {
      this.tone({
        type: 'sine',
        freq: midiToFreq(leadNote + 12),
        time: time + 0.105,
        dur: 0.26,
        gain: 0.02,
        dest: music,
      });
    }

    // Bass pulse.
    if (barStep === 0 || barStep === 4) {
      this.tone({
        type: 'sine',
        freq: midiToFreq(this.rootMidi + chordShift - 12),
        time,
        dur: barStep === 0 ? 0.55 : 0.36,
        gain: 0.12,
        dest: music,
        filterFreq: 420,
      });
    }

    // Warm chord pad at the top of each bar.
    if (barStep === 0) {
      for (const interval of [0, 7, 15]) {
        this.tone({
          type: 'sine',
          freq: midiToFreq(this.rootMidi + chordShift + interval),
          time,
          dur: 2.1,
          gain: 0.022,
          dest: music,
          attack: 0.24,
        });
      }
    }

    // Soft kick on beats 1 and 3.
    if (barStep === 0 || barStep === 4) {
      this.tone({
        type: 'sine',
        freq: 112,
        endFreq: 46,
        time,
        dur: 0.16,
        gain: 0.095 + this.intensity * 0.035,
        dest: music,
      });
    }

    // Airy offbeat hat.
    if (barStep % 2 === 1) {
      this.noise({
        time,
        dur: 0.045,
        gain: 0.022 + this.intensity * 0.01,
        dest: music,
        filterType: 'highpass',
        freq: 6200,
      });
    }
  }

  // ------------------------------------------------------------- primitives

  private tone(options: ToneOptions): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const attack = options.attack ?? 0.008;
    const dur = Math.max(options.dur, attack + 0.02);
    try {
      const osc = ctx.createOscillator();
      osc.type = options.type;
      osc.frequency.setValueAtTime(Math.max(20, options.freq), options.time);
      if (options.endFreq != null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFreq), options.time + dur);
      }
      if (options.detune != null) osc.detune.value = options.detune;

      const gain = ctx.createGain();
      const peak = Math.max(0.0002, options.gain);
      gain.gain.setValueAtTime(0.0001, options.time);
      gain.gain.exponentialRampToValueAtTime(peak, options.time + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, options.time + dur);

      let tail: AudioNode = osc;
      if (options.filterFreq != null) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.max(80, options.filterFreq), options.time);
        filter.Q.value = 0.7;
        osc.connect(filter);
        tail = filter;
      }
      tail.connect(gain);
      gain.connect(options.dest);
      osc.start(options.time);
      osc.stop(options.time + dur + 0.05);
    } catch {
      // Audio is nice to have; the game keeps working if a browser blocks it.
    }
  }

  private noise(options: {
    time: number;
    dur: number;
    gain: number;
    dest: AudioNode;
    filterType: BiquadFilterType;
    freq: number;
    q?: number;
  }): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    try {
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = options.filterType;
      filter.frequency.setValueAtTime(Math.max(60, options.freq), options.time);
      filter.Q.value = options.q ?? 0.7;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.0002, options.gain), options.time);
      gain.gain.exponentialRampToValueAtTime(0.0001, options.time + options.dur);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(options.dest);
      source.start(options.time);
      source.stop(options.time + options.dur + 0.03);
    } catch {
      // Ignore audio scheduling errors.
    }
  }
}
