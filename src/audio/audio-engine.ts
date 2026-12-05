/**
 * Procedural, zen sound design with the Web Audio API: soft bells on a pentatonic
 * scale through a generated reverb. No audio files are shipped.
 */
const PENTATONIC = [0, 2, 4, 7, 9] as const;
const BASE_FREQUENCY = 392; // G4
const MASTER_VOLUME = 0.55;

type AudioContextCtor = typeof AudioContext;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private chimeTimer = 0;

  constructor(private enabled: boolean) {}

  get isEnabled(): boolean {
    return this.enabled;
  }

  /** Browsers only allow audio after a user gesture: call this from input handlers. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
      return;
    }
    const Ctor: AudioContextCtor | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.enabled ? MASTER_VOLUME : 0;
      const reverb = ctx.createConvolver();
      reverb.buffer = AudioEngine.impulse(ctx, 2.8);
      const bus = ctx.createGain();
      const dry = ctx.createGain();
      const wet = ctx.createGain();
      dry.gain.value = 0.8;
      wet.gain.value = 0.4;
      bus.connect(dry);
      bus.connect(reverb);
      reverb.connect(wet);
      dry.connect(master);
      wet.connect(master);
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.bus = bus;
      this.startAmbientChimes();
    } catch {
      this.ctx = null;
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? MASTER_VOLUME : 0;
  }

  select(): void {
    this.bell(this.note(7), 0, 0.05);
  }
  reject(): void {
    this.tone(150, 0, 0.28, 0.1, 'triangle');
  }
  complete(combo = 1): void {
    [5, 7, 9, 12].forEach((n, i) => this.bell(this.note(n), i * 0.08, 0.08));
    if (combo >= 2) [0, 1, 2].forEach((q) => this.bell(this.note(10 + combo + q * 2), 0.25 + q * 0.07, 0.05));
  }
  win(): void {
    [0, 2, 4, 5, 7, 9, 10, 12].forEach((n, i) => this.bell(this.note(n), i * 0.11, 0.09));
  }
  magic(): void {
    [12, 11, 9, 12, 14].forEach((n, i) => this.bell(this.note(n), i * 0.05, 0.045));
  }
  soft(): void {
    this.bell(this.note(9), 0, 0.06);
  }
  sparkle(): void {
    this.bell(this.note(10), 0, 0.08);
  }
  rewind(): void {
    [4, 2, 0].forEach((n, i) => this.bell(this.note(n), i * 0.1, 0.06));
  }

  /** A rising "bloop" for each unit of liquid landing in a vial. */
  pour(fillLevel: number): void {
    const { ctx, bus } = this;
    if (!ctx || !bus || !this.enabled) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = ctx.currentTime;
    const f = 240 + fillLevel * 48;
    osc.frequency.setValueAtTime(f, t0);
    osc.frequency.exponentialRampToValueAtTime(f * 1.8, t0 + 0.09);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(0.12, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.17);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t0);
    osc.stop(t0 + 0.2);
  }

  private note(step: number): number {
    const octave = Math.floor(step / 5);
    const semitone = PENTATONIC[((step % 5) + 5) % 5] as number;
    return BASE_FREQUENCY * Math.pow(2, (octave * 12 + semitone) / 12);
  }

  private tone(
    freq: number,
    delay: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
  ): void {
    const { ctx, bus } = this;
    if (!ctx || !bus || !this.enabled) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  private bell(freq: number, delay = 0, volume = 0.1): void {
    this.tone(freq, delay, 1.8, volume);
    this.tone(freq * 2.005, delay, 1, volume * 0.32);
    this.tone(freq * 3.01, delay, 0.5, volume * 0.1);
  }

  private startAmbientChimes(): void {
    window.clearInterval(this.chimeTimer);
    this.chimeTimer = window.setInterval(() => {
      if (this.enabled && !document.hidden && Math.random() < 0.55) {
        this.bell(this.note(6 + Math.floor(Math.random() * 8)), 0, 0.018);
      }
    }, 4300);
  }

  private static impulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
    }
    return buffer;
  }
}
