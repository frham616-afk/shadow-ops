/**
 * Procedural Web Audio synthesizer for Shadow Ops: Operation Dark Storm.
 * Zero external audio assets — all SFX generated via oscillators & noise buffers.
 */
export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private rotorTimer = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.02);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private ready(): boolean {
    return !this.muted && this.ctx !== null && this.masterGain !== null && this.noiseBuffer !== null;
  }

  public playGunshot(weapon: 'm4a1' | 'mp5'): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    // Noise burst (muzzle crack)
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(weapon === 'm4a1' ? 1150 : 1650, now);
    filter.frequency.exponentialRampToValueAtTime(weapon === 'm4a1' ? 320 : 520, now + 0.11);
    filter.Q.value = weapon === 'm4a1' ? 0.9 : 1.3;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(weapon === 'm4a1' ? 0.42 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'm4a1' ? 0.14 : 0.085));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start(now);
    src.stop(now + 0.16);

    // Low-end mechanical punch
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(weapon === 'm4a1' ? 155 : 195, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.075);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(weapon === 'm4a1' ? 0.42 : 0.24, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playEnemyShot(distance: number): void {
    if (!this.ready()) return;
    const atten = Math.max(0.03, Math.min(0.45, 9 / (distance + 4)));
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(500, 2200 - distance * 22), now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(atten * 0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start(now);
    src.stop(now + 0.12);
  }

  public playDryFire(): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.025);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playReload(stage: 'start' | 'end'): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const baseFreq = stage === 'start' ? 520 : 880;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(stage === 'start' ? 210 : 420, now + 0.06);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.085);

    if (stage === 'end') {
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(1250, now + 0.09);
      osc2.frequency.exponentialRampToValueAtTime(640, now + 0.14);
      const gain2 = ctx.createGain();
      gain2.gain.setValueAtTime(0.16, now + 0.09);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc2.connect(gain2);
      gain2.connect(this.masterGain!);
      osc2.start(now + 0.09);
      osc2.stop(now + 0.16);
    }
  }

  public playHitmarker(kind: 'normal' | 'headshot' | 'kill'): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = kind === 'headshot' ? 'sine' : 'triangle';
    const startFreq = kind === 'headshot' ? 1950 : kind === 'kill' ? 980 : 1400;
    const endFreq = kind === 'headshot' ? 2650 : kind === 'kill' ? 420 : 620;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + (kind === 'headshot' ? 0.08 : 0.045));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(kind === 'headshot' ? 0.22 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'headshot' ? 0.1 : 0.055));

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playPlayerHurt(): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playFootstep(sprint: boolean): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = sprint ? 420 : 300;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(sprint ? 0.09 : 0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start(now);
    src.stop(now + 0.06);
  }

  public playGrenadeBounce(): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.05);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playExplosion(distance: number): void {
    if (!this.ready()) return;
    const atten = Math.max(0.15, Math.min(1.0, 22 / (distance + 10)));
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + 0.85);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.7 * atten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start(now);
    src.stop(now + 1.0);

    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(92, now);
    boom.frequency.exponentialRampToValueAtTime(24, now + 0.6);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.65 * atten, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    boom.connect(bGain);
    bGain.connect(this.masterGain!);
    boom.start(now);
    boom.stop(now + 0.68);
  }

  public playRocketLaunch(): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    // Whoosh noise
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.55);
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start(now);
    src.stop(now + 0.6);

    // Tube thump
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(140, now);
    thump.frequency.exponentialRampToValueAtTime(36, now + 0.18);
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.5, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thump.connect(tGain);
    tGain.connect(this.masterGain!);
    thump.start(now);
    thump.stop(now + 0.22);
  }

  public playPickup(): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const notes = [520, 780];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.065);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.15);
    });
  }

  public playObjectiveBeep(complete = false): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const freqs = complete ? [660, 880, 1180] : [1320];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(complete ? 0.18 : 0.08, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.16);
    });
  }

  public tickHelicopter(dt: number, distance: number): void {
    if (!this.ready() || distance > 85) return;
    this.rotorTimer += dt;
    if (this.rotorTimer < 0.16) return;
    this.rotorTimer = 0;

    const atten = Math.max(0.015, Math.min(0.11, 4.5 / (distance + 12)));
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(atten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start(now);
    src.stop(now + 0.1);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
