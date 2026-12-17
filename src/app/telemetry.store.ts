export type BenchMode =
  | 'zone-default'
  | 'zone-coalesced'
  | 'zone-run-coalesced'
  | 'zone-signals'
  | 'zoneless-signals';

export interface BenchmarkMetrics {
  mode: BenchMode;
  durationMs: number;
  audioTicks: number;
  transcriptChunks: number;
  toolEvents: number;
  pulseChecks: number;
  transcriptChecks: number;
  unrelatedCardChecks: number;
  totalComponentChecks: number;
  framesRecorded: number;
  meanFrameMs: number;
  p95FrameMs: number;
  maxFrameMs: number;
  droppedFramesOver20ms: number;
  cdWorkMs: number;
  dspLazyLoaded: boolean;
  httpResourceLoaded: boolean;
  completed: boolean;
}

declare global {
  interface Window {
    __TELEMETRY__?: BenchmarkMetrics;
  }
}

/**
 * The frame timer must not trigger the change detection it is measuring, so it uses the
 * native requestAnimationFrame that zone.js keeps under a symbol (undefined when zoneless).
 * Open the page with `?raf=zone` to run the loop inside the zone and see what it costs.
 */
const nativeRaf = (globalThis as Record<string, unknown>)[
  '__zone_symbol__requestAnimationFrame'
] as typeof requestAnimationFrame | undefined;
const rafInZone =
  typeof window !== 'undefined' && window.location.search.includes('raf=zone');
const scheduleFrame = (cb: FrameRequestCallback): number =>
  nativeRaf && !rafInZone ? nativeRaf.call(globalThis, cb) : requestAnimationFrame(cb);

class TelemetryStore {
  mode: BenchmarkMetrics['mode'] = 'zoneless-signals';
  audioTicks = 0;
  transcriptChunks = 0;
  toolEvents = 0;
  pulseChecks = 0;
  transcriptChecks = 0;
  unrelatedCardChecks = 0;
  cdWorkMs = 0;
  dspLazyLoaded = false;
  httpResourceLoaded = false;
  completed = false;

  private startTs = 0;
  private endTs = 0;
  private frameDeltas: number[] = [];
  private lastRaf = 0;
  private rafId: number | null = null;

  reset(mode: BenchmarkMetrics['mode']) {
    this.mode = mode;
    this.audioTicks = 0;
    this.transcriptChunks = 0;
    this.toolEvents = 0;
    this.pulseChecks = 0;
    this.transcriptChecks = 0;
    this.unrelatedCardChecks = 0;
    this.cdWorkMs = 0;
    this.completed = false;
    this.frameDeltas = [];
    this.startTs = performance.now();
    this.lastRaf = this.startTs;
    this.startRafLoop();
    this.publish();
  }

  recordPulseCheck(): void {
    this.pulseChecks++;
  }

  recordTranscriptCheck(): void {
    this.transcriptChecks++;
  }

  recordUnrelatedCardCheck(): void {
    const t0 = performance.now();
    this.unrelatedCardChecks++;
    // Realistic lightweight template expression work (formatting/filtering 25 items)
    let acc = 0;
    for (let i = 0; i < 400; i++) {
      acc += (i * 17) % 13;
    }
    if (acc < 0) console.log(acc);
    this.cdWorkMs += performance.now() - t0;
  }

  finish(): BenchmarkMetrics {
    this.endTs = performance.now();
    this.completed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    const snap = this.snapshot();
    window.__TELEMETRY__ = snap;
    return snap;
  }

  snapshot(): BenchmarkMetrics {
    const sorted = [...this.frameDeltas].sort((a, b) => a - b);
    const mean =
      sorted.length > 0 ? sorted.reduce((s, v) => s + v, 0) / sorted.length : 0;
    const p95 =
      sorted.length > 0
        ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]
        : 0;
    const max = sorted.length > 0 ? sorted[sorted.length - 1] : 0;
    const dropped = sorted.filter((d) => d > 20).length;

    return {
      mode: this.mode,
      durationMs: Math.round((this.endTs || performance.now()) - this.startTs),
      audioTicks: this.audioTicks,
      transcriptChunks: this.transcriptChunks,
      toolEvents: this.toolEvents,
      pulseChecks: this.pulseChecks,
      transcriptChecks: this.transcriptChecks,
      unrelatedCardChecks: this.unrelatedCardChecks,
      totalComponentChecks:
        this.pulseChecks + this.transcriptChecks + this.unrelatedCardChecks,
      framesRecorded: sorted.length,
      meanFrameMs: Number(mean.toFixed(2)),
      p95FrameMs: Number(p95.toFixed(2)),
      maxFrameMs: Number(max.toFixed(2)),
      droppedFramesOver20ms: dropped,
      cdWorkMs: Number(this.cdWorkMs.toFixed(2)),
      dspLazyLoaded: this.dspLazyLoaded,
      httpResourceLoaded: this.httpResourceLoaded,
      completed: this.completed,
    };
  }

  private publish() {
    window.__TELEMETRY__ = this.snapshot();
  }

  private startRafLoop() {
    if (typeof requestAnimationFrame === 'undefined') return;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    const step = (now: number) => {
      if (this.completed) return;
      const delta = now - this.lastRaf;
      this.lastRaf = now;
      if (delta > 0 && delta < 500) {
        this.frameDeltas.push(delta);
      }
      this.rafId = scheduleFrame(step);
    };
    this.rafId = scheduleFrame(step);
  }
}

export const telemetry = new TelemetryStore();
