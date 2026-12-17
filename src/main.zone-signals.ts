// Control: the same Signals + OnPush app as main.ts, with zone.js kept
import 'zone.js';
import { provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';

(globalThis as { __BENCH_MODE__?: string }).__BENCH_MODE__ = 'zone-signals';

bootstrapApplication(App, {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: false }),
    provideHttpClient(),
  ],
}).catch((err) => console.error(err));
