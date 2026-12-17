import { Service } from '@angular/core';

/**
 * Simulates a heavy Web Audio PCM16 / AudioWorklet DSP utility loaded on demand
 * via Angular 22's `injectAsync()` so it stays out of the initial bundle.
 */
@Service()
export default class HeavyAudioDspService {
  // Deterministic Hann window + Mu-law lookup tables (realistic DSP payload)
  private readonly hannWindow = new Float32Array(2048);
  private readonly sampleRate = 24000;

  constructor() {
    for (let i = 0; i < this.hannWindow.length; i++) {
      this.hannWindow[i] =
        0.5 * (1 - Math.cos((2 * Math.PI * i) / (this.hannWindow.length - 1)));
    }
  }

  computeRms(samples: Float32Array): number {
    let sum = 0;
    const len = Math.min(samples.length, this.hannWindow.length);
    for (let i = 0; i < len; i++) {
      const windowed = samples[i] * this.hannWindow[i];
      sum += windowed * windowed;
    }
    return Math.sqrt(sum / (len || 1));
  }

  encodePcm16(samples: Float32Array): Int16Array {
    const out = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      const clamped = Math.max(-1, Math.min(1, samples[i]));
      out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    }
    return out;
  }

  getInfo(): string {
    return `PCM16 DSP ready (${this.sampleRate}Hz, ${this.hannWindow.length}-pt Hann)`;
  }
}
