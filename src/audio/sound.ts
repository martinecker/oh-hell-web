import type { TableSounds } from '../render/tableView';

/** Every sound is synthesised, so there is nothing to download and nothing to license. */
export class Sound implements TableSounds {
  enabled = true;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;

  /** Browsers only allow audio after a gesture; call this from one. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const comp = this.ctx.createDynamicsCompressor();
    this.out = this.ctx.createGain();
    this.out.gain.value = 0.55;
    this.out.connect(comp).connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, len);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  deal(): void {
    this.hiss(0.09, 2600 + Math.random() * 900, 0.8, 0.22);
  }
  place(): void {
    this.hiss(0.05, 900, 0.7, 0.5);
    this.tone(120, 0.07, 0.25, 'sine', 0, 70);
  }
  sweep(): void {
    this.hiss(0.32, 1500, 0.5, 0.2, 0.08);
  }
  hover(): void {
    this.hiss(0.025, 4200, 1.5, 0.08);
  }
  chip(): void {
    this.tone(2100, 0.06, 0.09, 'triangle');
    this.tone(3150, 0.05, 0.06, 'triangle', 0.035);
  }
  win(): void {
    [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.5, 0.07, 'triangle', i * 0.06));
  }
  yourTurn(): void {
    this.tone(587.33, 0.35, 0.06, 'sine');
    this.tone(880, 0.45, 0.05, 'sine', 0.09);
  }
  joker(): void {
    this.hiss(1.1, 420, 0.6, 0.75, 0.05, 2400);
    this.tone(92, 1.1, 0.3, 'sawtooth', 0, 46);
    [311.13, 369.99, 466.16].forEach((f, i) => this.tone(f, 0.9, 0.05, 'sawtooth', 0.05 + i * 0.05));
  }
  made(): void {
    [392, 523.25, 659.25, 1046.5].forEach((f, i) => this.tone(f, 0.7, 0.08, 'triangle', i * 0.09));
  }
  missed(): void {
    [311.13, 293.66, 233.08].forEach((f, i) => this.tone(f, 0.55, 0.07, 'triangle', i * 0.15));
  }

  private tone(freq: number, length: number, gain: number, type: OscillatorType, delay = 0, slideTo?: number): void {
    const ctx = this.live();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(env).connect(this.out);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  private hiss(length: number, freq: number, q: number, gain: number, attack = 0.004, slideTo?: number): void {
    const ctx = this.live();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(freq, t);
    if (slideTo) band.frequency.exponentialRampToValueAtTime(slideTo, t + length);
    band.Q.value = q;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(band).connect(env).connect(this.out);
    src.start(t, Math.random() * 0.8);
    src.stop(t + length + 0.02);
  }

  private live(): AudioContext | null {
    return this.enabled && this.ctx?.state === 'running' ? this.ctx : null;
  }
}
