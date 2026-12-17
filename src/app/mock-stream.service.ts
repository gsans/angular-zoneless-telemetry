import { Service, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { BenchMode, telemetry } from './telemetry.store';

export interface MockToolEvent {
  id: number;
  tool: string;
  stage: 'perceive' | 'think' | 'act' | 'check';
  latencyMs: number;
}

const TRANSCRIPT_TOKENS = [
  'Analyzing', 'zoneless', 'signal', 'graph', 'for', 'Mission', 'Control.',
  'AudioWorklet', 'RMS', 'frames', 'streaming', 'at', '60Hz', 'without',
  'zone.js', 'monkey-patching.', 'NgRx', 'selectSignal', 'and', 'A2UI',
  'surfaces', 'remain', 'smooth', 'under', 'burst', 'load.',
];

const TOOL_NAMES = ['search', 'weather', 'mcp-elicitation', 'a2ui-render', 'git-verify'];
const STAGES: MockToolEvent['stage'][] = ['perceive', 'think', 'act', 'check'];

/**
 * Deterministic high-frequency mock stream simulating:
 * - 60Hz AudioWorklet RMS volume updates (~300 ticks over 5s)
 * - 10Hz streaming model transcript chunks (~50 chunks over 5s)
 * - 2Hz agent tool/orchestration events (~10 events over 5s)
 * Zero API keys required so any reader can reproduce identical telemetry locally.
 */
@Service()
export class MockStreamService {
  readonly volume = signal<number>(0);
  readonly transcript = signal<string>('');
  readonly toolEvents = signal<MockToolEvent[]>([]);
  readonly running = signal<boolean>(false);

  // RxJS streams for the classic Zone.js baseline comparison
  readonly volume$ = new Subject<number>();
  readonly transcript$ = new Subject<string>();
  readonly toolEvent$ = new Subject<MockToolEvent>();

  private timers: ReturnType<typeof setInterval>[] = [];
  private stopTimer: ReturnType<typeof setTimeout> | null = null;

  start(
    mode: BenchMode,
    durationMs = 5000,
    onDone?: () => void,
  ): void {
    this.stop();
    telemetry.reset(mode);
    this.running.set(true);
    this.volume.set(0);
    this.transcript.set('');
    this.toolEvents.set([]);

    let audioTick = 0;
    let chunkIdx = 0;
    let toolIdx = 0;

    // 1. 60Hz AudioWorklet volume meter ticks (~16ms)
    const audioTimer = setInterval(() => {
      audioTick++;
      telemetry.audioTicks = audioTick;
      const rms = Number(
        (0.5 + 0.3 * Math.sin(audioTick * 0.25) + 0.15 * Math.cos(audioTick * 0.7)).toFixed(3),
      );
      this.volume.set(rms);
      this.volume$.next(rms);
    }, 16);

    // 2. 10Hz streaming transcript chunks (100ms)
    const textTimer = setInterval(() => {
      const word = TRANSCRIPT_TOKENS[chunkIdx % TRANSCRIPT_TOKENS.length];
      chunkIdx++;
      telemetry.transcriptChunks = chunkIdx;
      const nextText = (this.transcript() ? this.transcript() + ' ' : '') + word;
      this.transcript.set(nextText);
      this.transcript$.next(nextText);
    }, 100);

    // 3. 2Hz agent tool call events (500ms)
    const toolTimer = setInterval(() => {
      toolIdx++;
      telemetry.toolEvents = toolIdx;
      const ev: MockToolEvent = {
        id: toolIdx,
        tool: TOOL_NAMES[toolIdx % TOOL_NAMES.length],
        stage: STAGES[toolIdx % STAGES.length],
        latencyMs: 18 + (toolIdx * 7) % 35,
      };
      this.toolEvents.update((prev) => [ev, ...prev.slice(0, 9)]);
      this.toolEvent$.next(ev);
    }, 500);

    this.timers.push(audioTimer, textTimer, toolTimer);

    this.stopTimer = setTimeout(() => {
      this.stop();
      telemetry.finish();
      onDone?.();
    }, durationMs);
  }

  stop(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    if (this.stopTimer !== null) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    this.running.set(false);
  }
}
