import { ChangeDetectionStrategy, Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { MockStreamService } from './mock-stream.service';
import HeavyAudioDspService from './heavy-audio-dsp.service';
import { BenchMode, BenchmarkMetrics, telemetry } from './telemetry.store';
import {
  AudioPulseZoneComponent,
  InspectorCardZoneComponent,
  TranscriptZoneComponent,
} from './components/zone-components';

const INSPECTOR_CARDS = [
  'Agent Router', 'MCP Registry', 'A2UI Surface', 'Token Budget',
  'Memory Graph', 'Tool Guardrails', 'Session State', 'Worktree Diff',
  'Audio Codec', 'WebRTC Health', 'Eval Oracles', 'Audit Ledger',
];

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    AudioPulseZoneComponent,
    TranscriptZoneComponent,
    InspectorCardZoneComponent,
  ],
  template: `
    <main class="shell">
      <header>
        <h1>Zone.js Eager Baseline ({{ modeLabel }})</h1>
        <p class="subtitle">
          Status: {{ agentStatusLabel }} · DSP: {{ dspStatus }}
        </p>
        <button type="button" (click)="runBenchmark()" [disabled]="running">
          {{ running ? 'Running 5s stream...' : 'Run 5s Benchmark' }}
        </button>
      </header>

      <section class="live-row">
        <app-audio-pulse-zone [volume]="volume" />
        <app-transcript-zone [transcript]="transcript" />
      </section>

      <section class="cards-grid">
        @for (name of cards; track name; let idx = $index) {
          <app-inspector-card-zone [cardIndex]="idx + 1" [title]="name" />
        }
      </section>

      @if (result) {
        <pre class="telemetry-out">{{ formatResult(result) }}</pre>
      }
    </main>
  `,
})
export class AppZone implements OnInit, OnDestroy {
  readonly cards = INSPECTOR_CARDS;
  readonly modeLabel: BenchMode =
    (globalThis as { __BENCH_MODE__?: BenchMode }).__BENCH_MODE__ ?? 'zone-default';

  volume = 0;
  transcript = '';
  running = false;
  agentStatusLabel = 'Loading status...';
  dspStatus: string;
  result: BenchmarkMetrics | null = null;

  private readonly subs: Subscription[] = [];

  // Classic eager constructor DI (loads HeavyAudioDspService in initial bundle)
  constructor(
    private readonly stream: MockStreamService,
    private readonly dsp: HeavyAudioDspService,
    private readonly http: HttpClient,
  ) {
    this.dspStatus = this.dsp.getInfo();
  }

  ngOnInit(): void {
    this.subs.push(
      this.http.get<{ agent: string; model: string }>('/mock-status.json').subscribe((v) => {
        this.agentStatusLabel = `${v.agent} (${v.model})`;
        telemetry.httpResourceLoaded = true;
      }),
      this.stream.volume$.subscribe((v) => {
        this.volume = v;
      }),
      this.stream.transcript$.subscribe((t) => {
        this.transcript = t;
      }),
    );

    if (typeof window !== 'undefined' && window.location.search.includes('autorun=1')) {
      setTimeout(() => this.runBenchmark(), 300);
    }
  }

  runBenchmark(): void {
    this.running = true;
    this.result = null;
    this.stream.start(this.modeLabel, 5000, () => {
      this.running = false;
      this.result = telemetry.snapshot();
    });
  }

  formatResult(r: BenchmarkMetrics): string {
    return JSON.stringify(r, null, 2);
  }

  ngOnDestroy(): void {
    for (const s of this.subs) s.unsubscribe();
  }
}
