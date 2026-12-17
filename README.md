# Angular zoneless telemetry

A small Angular 22 benchmark that counts component checks while a mock voice app streams for 5 seconds. It separates two changes that usually ship together: moving to Signals + `OnPush`, and removing `zone.js`. No API key needed.

![The benchmark app during a run: an audio meter and a live transcript at the top, and below them 12 cards such as Agent Router, MCP Registry and Token Budget, all idle.](docs/benchmark-app.png)

## Run it

You need Chrome and Node 22.22.3+, 24.15+, or 26+ (`nvm use` picks up `.nvmrc`).

```bash
npm ci
npx ng test --watch=false
npm run build:all
npm run bench
```

`npm run bench` runs each build 3 times in headless Chrome, prints the medians, and saves every run to `telemetry-results.json`.

## What to expect

| Build | Entry file | Component checks | Initial bundle (raw) |
| :--- | :--- | ---: | ---: |
| `zone-default`: `zone.js`, `Eager` components | `main.zone-default.ts` | 5,236 | 191.65 kB |
| `zone-coalesced`: plus `eventCoalescing` | `main.zone-coalesced.ts` | 5,236 | 191.65 kB |
| `zone-run-coalesced`: plus `runCoalescing` | `main.zone-run-coalesced.ts` | 4,564 | 191.67 kB |
| `zone-signals`: the control, Signals + `OnPush` with `zone.js` kept | `main.zone-signals.ts` | 360 | 203.53 kB |
| `zoneless-signals`: the same app without `zone.js` | `main.ts` | 360 | 164.93 kB |

Check counts should match within a pass or two. Timings depend on your machine, and a busy one can drop ticks.

## Options

```bash
npm run bench -- 5 zone-default,zone-signals
npm run bench -- 3 zone-default raf=zone
```

The first picks the number of runs and the builds. The second moves the frame timer inside the zone, which takes the baseline from 5,236 to about 9,450 checks and saves to `telemetry-results.raf-in-zone.json`.

To watch it yourself, run `npm start`, open `http://localhost:4200`, and press the button. That serves the zoneless development build, so don't compare its numbers with the table.

## How it counts

Each measured component calls a counter from its template, so one template run is one check. There are 14 measured components: the audio meter, the transcript, and 12 unrelated cards. The root component is not counted. Bundle sizes come from `ng build`.
