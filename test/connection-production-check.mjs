// Explicit operator-only health test; not part of the hermetic CI *.test.mjs glob.
import { channel } from 'node:diagnostics_channel';
import { setTimeout as delay } from 'node:timers/promises';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Giggy } from '../dist/index.js';

const events = [], requests = [];
const connected = () => events.push({ at: Date.now(), kind: 'tcp_connect' });
const created = ({ request }) => requests.push({ method: request.method, path: request.path, at: Date.now() });
channel('undici:client:connected').subscribe(connected);
channel('undici:request:create').subscribe(created);
const client = new Giggy({ apiKey: 'connection-test-no-credentials-required' });
const start = Date.now();
try {
  await client.connect();
  await delay(75_000);
} finally {
  await client.close();
  channel('undici:client:connected').unsubscribe(connected);
  channel('undici:request:create').unsubscribe(created);
}
const out = { method: 'Actual Node SDK connect lifecycle,75seconds no speech requests,20second managed heartbeats; health requests only, no credentials or credits', elapsed_seconds: (Date.now()-start)/1000, tcp_connects: events.length, requests };
assert.equal(events.length, 1);
assert.ok(requests.length >= 4);
assert.ok(requests.every(r => r.method === 'GET' && r.path === '/__ingress/health'));
await writeFile(process.argv[2], JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
