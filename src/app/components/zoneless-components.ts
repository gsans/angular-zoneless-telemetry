import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MockStreamService } from '../mock-stream.service';
import { telemetry } from '../telemetry.store';

@Component({
  selector: 'app-audio-pulse-zoneless',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="panel pulse-panel">
      <span class="label">AudioWorklet RMS (60Hz)</span>
      <div class="meter-track">
        <div class="meter-fill" [style.width.%]="stream.volume() * 100"></div>
      </div>
      <span class="mono">{{ track() }}</span>
    </div>
  `,
})
export class AudioPulseZonelessComponent {
  readonly stream = inject(MockStreamService);

  track(): string {
    telemetry.recordPulseCheck();
    return this.stream.volume().toFixed(3);
  }
}

@Component({
  selector: 'app-transcript-zoneless',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="panel transcript-panel">
      <span class="label">Live Transcript (10Hz)</span>
      <p class="mono">{{ track() }}</p>
    </div>
  `,
})
export class TranscriptZonelessComponent {
  readonly stream = inject(MockStreamService);

  track(): string {
    telemetry.recordTranscriptCheck();
    return this.stream.transcript() || 'Waiting for stream...';
  }
}

@Component({
  selector: 'app-inspector-card-zoneless',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <strong>{{ title() }}</strong>
      <span class="badge">#{{ cardIndex() }}</span>
      <small class="mono">{{ track() }}</small>
    </div>
  `,
})
export class InspectorCardZonelessComponent {
  readonly cardIndex = input.required<number>();
  readonly title = input.required<string>();

  track(): string {
    telemetry.recordUnrelatedCardCheck();
    return 'Idle (OnPush)';
  }
}
