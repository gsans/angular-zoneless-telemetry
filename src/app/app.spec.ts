import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { describe, expect, it } from 'vitest';
import { App } from './app';
import { MockStreamService } from './mock-stream.service';
import HeavyAudioDspService from './heavy-audio-dsp.service';
import { telemetry } from './telemetry.store';

describe('Angular 22 Zoneless + Signals Telemetry Benchmark', () => {
  it('renders 12 inspector cards and loads mock status via httpResource()', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const httpMock = TestBed.inject(HttpTestingController);
    const req = httpMock.expectOne('/mock-status.json');
    req.flush({
      agent: 'mission-control-orchestrator',
      model: 'gemini-3.1-flash-live-preview',
      angularVersion: '22.3.3',
      mode: 'mock-telemetry',
      activeTools: ['search', 'mcp-elicitation'],
      healthy: true,
    });

    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-inspector-card-zoneless').length).toBe(12);
    expect(el.textContent).toContain('mission-control-orchestrator');
    httpMock.verify();
  });

  it('computes deterministic RMS and PCM16 output in lazy @Service() DSP', () => {
    const dsp = new HeavyAudioDspService();
    const samples = new Float32Array(256).fill(0.5);
    expect(dsp.computeRms(samples)).toBeGreaterThan(0);
    expect(dsp.encodePcm16(samples).length).toBe(256);
    expect(dsp.getInfo()).toContain('PCM16 DSP ready');
  });

  it('does not re-check unrelated OnPush cards when MockStreamService updates volume signal', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/mock-status.json').flush({
      agent: 'mission-control-orchestrator',
      model: 'gemini-3.1-flash-live-preview',
      angularVersion: '22.3.3',
      mode: 'mock-telemetry',
      activeTools: ['search'],
      healthy: true,
    });
    await fixture.whenStable();

    const stream = TestBed.inject(MockStreamService);
    const baselineCardChecks = telemetry.unrelatedCardChecks;
    const baselinePulseChecks = telemetry.pulseChecks;

    for (let i = 1; i <= 20; i++) {
      stream.volume.set(i / 20);
      await fixture.whenStable();
    }

    expect(telemetry.pulseChecks).toBeGreaterThan(baselinePulseChecks);
    expect(telemetry.unrelatedCardChecks).toBe(baselineCardChecks);
  });
});
