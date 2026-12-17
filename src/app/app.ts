import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  injectAsync,
  signal,
} from '@angular/core';
import { httpResource } from '@angular/common/http';
import { MockStreamService } from './mock-stream.service';
import { BenchMode, BenchmarkMetrics, telemetry } from './telemetry.store';
import {
  AudioPulseZonelessComponent,
  InspectorCardZonelessComponent,
  TranscriptZonelessComponent,
} from './components/zoneless-components';

interface AgentStatus {
  agent: string;
  model: string;
  angularVersion: string;
  mode: string;
  activeTools: string[];
  healthy: boolean;
}

const INSPECTOR_CARDS = [
  'Agent Router', 'MCP Registry', 'A2UI Surface', 'Token Budget',
  'Memory Graph', 'Tool Guardrails', 'Session State', 'Worktree Diff',
  'Audio Codec', 'WebRTC Health', 'Eval Oracles', 'Audit Ledger',
];

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AudioPulseZonelessComponent,
    TranscriptZonelessComponent,
    InspectorCardZonelessComponent,
  ],
  template: `
    <main class="shell">
      <header>
        <h1>Angular 22 Signals + OnPush ({{ modeLabel }})</h1>
        <p class="subtitle">
          Status: {{ agentStatusLabel() }} · DSP: {{ dspStatus() }}
        </p>
        <button type="button" (click)="runBenchmark()" [disabled]="stream.running()">
          {{ stream.running() ? 'Running 5s stream...' : 'Run 5s Benchmark' }}
        </button>
      </header>

      <section class="live-row">
        <app-audio-pulse-zoneless />
        <app-transcript-zoneless />
      </section>

      <section class="cards-grid">
        @for (name of cards; track name; let idx = $index) {
          <app-inspector-card-zoneless [cardIndex]="idx + 1" [title]="name" />
        }
      </section>

      @if (result(); as r) {
        <pre class="telemetry-out">{{ formatResult(r) }}</pre>
      }
    </main>
  `,
})
export class App implements OnInit {
  readonly stream = inject(MockStreamService);
  readonly cards = INSPECTOR_CARDS;
  // 'zone-signals' runs this same app with zone.js kept, as the control
  readonly modeLabel: BenchMode =
    (globalThis as { __BENCH_MODE__?: BenchMode }).__BENCH_MODE__ ?? 'zoneless-signals';

  // Angular 22 stable httpResource() (Fetch-based HttpClient by default)
  readonly statusResource = httpResource<AgentStatus>(() => '/mock-status.json');

  // Angular 22 injectAsync(): lazy-loads HeavyAudioDspService in a separate chunk
  private readonly loadDsp = injectAsync(() => import('./heavy-audio-dsp.service'));

  readonly dspStatus = signal<string>('Lazy (not loaded yet)');
  readonly result = signal<BenchmarkMetrics | null>(null);

  readonly agentStatusLabel = computed(() => {
    if (this.statusResource.hasValue()) {
      const v = this.statusResource.value();
      return `${v.agent} (${v.model})`;
    }
    return 'Loading status...';
  });

  constructor() {
    effect(() => {
      if (this.statusResource.hasValue()) {
        telemetry.httpResourceLoaded = true;
      }
    });
  }

  ngOnInit(): void {
    if (typeof window !== 'undefined' && window.location.search.includes('autorun=1')) {
      setTimeout(() => void this.runBenchmark(), 300);
    }
  }

  async runBenchmark(): Promise<void> {
    const dsp = await this.loadDsp();
    telemetry.dspLazyLoaded = true;
    this.dspStatus.set(dsp.getInfo());
    this.result.set(null);
    this.stream.start(this.modeLabel, 5000, () => {
      this.result.set(telemetry.snapshot());
    });
  }

  formatResult(r: BenchmarkMetrics): string {
    return JSON.stringify(r, null, 2);
  }
}
