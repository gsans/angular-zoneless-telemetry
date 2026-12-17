import 'zone.js';
import { provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { AppZone } from './app/app-zone';

(globalThis as { __BENCH_MODE__?: string }).__BENCH_MODE__ = 'zone-run-coalesced';

bootstrapApplication(AppZone, {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true, runCoalescing: true }),
    provideHttpClient(),
  ],
}).catch((err) => console.error(err));
