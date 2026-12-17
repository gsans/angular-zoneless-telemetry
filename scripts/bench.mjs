// Runs every build in your installed Chrome and prints medians.
//   npm run build:all && npm run bench
//   npm run bench -- 5 zone-default,zone-signals    (runs, modes)
//   npm run bench -- 3 zone-default raf=zone        (frame timer inside the zone)
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const RUNS = Number(process.argv[2] ?? 3);
const MODES = (process.argv[3] ?? 'zone-default,zone-coalesced,zone-run-coalesced,zone-signals,zoneless-signals').split(',');
const QUERY = process.argv[4] ? `&${process.argv[4]}` : '';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };
const KEYS = ['audioTicks', 'pulseChecks', 'transcriptChecks', 'unrelatedCardChecks', 'totalComponentChecks', 'cdWorkMs', 'meanFrameMs', 'p95FrameMs'];
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

function serve(dir) {
  const server = http.createServer((req, res) => {
    const name = req.url.split('?')[0];
    const file = path.join(dir, name === '/' ? 'index.html' : name);
    if (!fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

async function run(browser, server) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`http://127.0.0.1:${server.address().port}/?autorun=1${QUERY}`);
  await page.waitForFunction(() => window.__TELEMETRY__?.completed, null, { timeout: 30000 });
  const result = await page.evaluate(() => window.__TELEMETRY__);
  await page.close();
  return result;
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const table = {};
const raw = {};
for (const [i, mode] of MODES.entries()) {
  const server = await serve(path.resolve('dist', mode, 'browser'));
  if (i === 0) await run(browser, server); // discard one warm-up: a cold Chrome drops ticks
  const runs = [];
  for (let n = 0; n < RUNS; n++) runs.push(await run(browser, server));
  raw[mode] = runs;
  table[mode] = Object.fromEntries(KEYS.map((k) => [k, median(runs.map((r) => r[k]))]));
  server.close();
}
const environment = { date: new Date().toISOString().slice(0, 10), chrome: browser.version(), node: process.version, os: `${os.type()} ${os.release()}`, cpu: os.cpus()[0].model };
await browser.close();
console.table(table);
const out = QUERY ? 'telemetry-results.raf-in-zone.json' : 'telemetry-results.json';
fs.writeFileSync(out, JSON.stringify({ environment, runsPerMode: RUNS, medians: table, runs: raw }, null, 2) + '\n');
console.log(`Saved ${out}`);
