import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { telemetry } from '../telemetry.store';

@Component({
  selector: 'app-audio-pulse-zone',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="panel pulse-panel">
      <span class="label">AudioWorklet RMS (60Hz)</span>
      <div class="meter-track">
        <div class="meter-fill" [style.width.%]="volume * 100"></div>
      </div>
      <span class="mono">{{ track() }}</span>
    </div>
  `,
})
export class AudioPulseZoneComponent {
  @Input() volume = 0;

  track(): string {
    telemetry.recordPulseCheck();
    return this.volume.toFixed(3);
  }
}

@Component({
  selector: 'app-transcript-zone',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="panel transcript-panel">
      <span class="label">Live Transcript (10Hz)</span>
      <p class="mono">{{ track() }}</p>
    </div>
  `,
})
export class TranscriptZoneComponent {
  @Input() transcript = '';

  track(): string {
    telemetry.recordTranscriptCheck();
    return this.transcript || 'Waiting for stream...';
  }
}

@Component({
  selector: 'app-inspector-card-zone',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="card">
      <strong>{{ title }}</strong>
      <span class="badge">#{{ cardIndex }}</span>
      <small class="mono">{{ track() }}</small>
    </div>
  `,
})
export class InspectorCardZoneComponent {
  @Input({ required: true }) cardIndex!: number;
  @Input({ required: true }) title!: string;

  track(): string {
    telemetry.recordUnrelatedCardCheck();
    return 'Checked (Eager)';
  }
}
