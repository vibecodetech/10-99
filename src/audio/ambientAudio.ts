import {BiomeType} from '../types.ts';

/**
 * 100% Procedural Web Audio API Environmental Soundscape:
 * - Filtered pink-noise Caribbean ocean surf modulated by sea-level proximity
 * - Altitude & speed-modulated wind rush
 * - Surface-adapted footstep impulse synthesis (asphalt, sand, grass, shallow water)
 * - Automatic underwater low-pass submersion muffling & instant mute toggle.
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oceanGain: GainNode | null = null;
  private oceanFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private muted = false;
  private initialized = false;

  start(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AudioCtx = window.AudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      // Shared 4-second looping pink-noise buffer
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 4;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }

      // Ocean Surf Layer
      const oceanSrc = this.ctx.createBufferSource();
      oceanSrc.buffer = buffer;
      oceanSrc.loop = true;
      this.oceanFilter = this.ctx.createBiquadFilter();
      this.oceanFilter.type = 'lowpass';
      this.oceanFilter.frequency.value = 420;
      this.oceanGain = this.ctx.createGain();
      this.oceanGain.gain.value = 0.08;
      oceanSrc.connect(this.oceanFilter);
      this.oceanFilter.connect(this.oceanGain);
      this.oceanGain.connect(this.masterGain);
      oceanSrc.start();

      // Atmospheric Wind Layer
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buffer;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 340;
      this.windFilter.Q.value = 1.4;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.04;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      this.initialized = true;
    } catch {
      // Audio unavailable in headless or restricted contexts
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.42,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  update(
    elapsedSec: number,
    altitudeMeters: number,
    speedMetersPerSec: number,
    isSubmerged: boolean,
  ): void {
    if (!this.initialized || !this.ctx || !this.oceanGain || !this.oceanFilter || !this.windGain || !this.windFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const waveLfo = 0.65 + 0.35 * Math.sin(elapsedSec * 0.55);

    // Silence atmosphere in outer space (> 80 km)
    const atmosFactor = Math.max(0, 1 - altitudeMeters / 60_000);
    const coastProximity = Math.max(0, 1 - Math.abs(altitudeMeters) / 280);

    const targetOceanGain = isSubmerged
      ? 0.22
      : coastProximity * 0.16 * waveLfo * atmosFactor;
    const targetOceanFreq = isSubmerged ? 190 : 360 + waveLfo * 240;

    const targetWindGain = isSubmerged
      ? 0.0
      : Math.min(0.24, (0.03 + Math.min(speedMetersPerSec, 80) * 0.0022) * atmosFactor);
    const targetWindFreq = 260 + Math.min(speedMetersPerSec, 60) * 12;

    this.oceanGain.gain.setTargetAtTime(targetOceanGain, now, 0.12);
    this.oceanFilter.frequency.setTargetAtTime(targetOceanFreq, now, 0.12);
    this.windGain.gain.setTargetAtTime(targetWindGain, now, 0.12);
    this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.12);
  }

  playFootstep(biome: BiomeType): void {
    if (!this.initialized || this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    const isHard = biome === 'urban_coastal' || biome === 'alpine_rock';
    const isSand = biome === 'coastal_beach' || biome === 'desert';
    osc.type = isHard ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isHard ? 155 : isSand ? 92 : 112, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.065);

    filter.type = 'lowpass';
    filter.frequency.value = isHard ? 880 : 420;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isHard ? 0.16 : 0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
