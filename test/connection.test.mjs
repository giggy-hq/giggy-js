import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { Giggy } from '../dist/index.js';

async function fixture(t) {
  const requests = [];
  let drop = false;
  let primaryMissing = false;
  const server = createServer(async (req, res) => {
    requests.push({ method: req.method, path: req.url, port: req.socket.remotePort, headers: req.headers });
    for await (const _ of req) { /* consume body */ }
    if (drop && req.method === 'POST') { req.socket.destroy(); return; }
    if (primaryMissing && req.url === '/__ingress/health') res.statusCode = 404;
    res.setHeader('Content-Length', 4);
    res.end('pcm!');
  });
  server.keepAliveTimeout = 10000;
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { requests, base: `http://127.0.0.1:${server.address().port}/v1`, drop: () => { drop = true; }, primaryMissing: () => { primaryMissing = true; } };
}

test('SDK has an explicit preconnect and close lifecycle', async (t) => {
  const f = await fixture(t);
  const sdk = new Giggy({ apiKey: 'test-key', baseURL: f.base });
  assert.equal(typeof sdk.connect, 'function', 'SDK must preconnect before speech');
  t.after(() => sdk.close());
  assert.equal(f.requests.length, 0);
  assert.equal(await sdk.connect(), sdk);
  assert.equal(f.requests[0].path, '/__ingress/health');
  assert.equal(f.requests[0].headers['xi-api-key'], undefined);
  await sdk.close();
  await assert.rejects(sdk.speech.create({ text: 'hello', voiceId: 'voice' }), /closed/);
});

test('heartbeat reuses sockets, stops on close, and never replays POST', async (t) => {
  const { ApiConnection } = await import('../dist/connection.js');
  const f = await fixture(t);
  const connection = new ApiConnection(f.base, 25);
  t.after(() => connection.close());
  await connection.connect();
  await delay(110);
  assert.ok(f.requests.length >= 3);
  assert.equal(new Set(f.requests.map(r => r.port)).size, 1);
  f.drop();
  await assert.rejects(connection.request(f.base + '/text-to-speech', { method: 'POST', body: '{}' }));
  assert.equal(f.requests.filter(r => r.method === 'POST').length, 1);
  await connection.close();
  const count = f.requests.length;
  await delay(80);
  assert.equal(f.requests.length, count);
});

test('preconnect supports the combined DEV server health route', async (t) => {
  const f = await fixture(t);
  f.primaryMissing();
  const sdk = new Giggy({ apiKey: 'test-key', baseURL: f.base });
  t.after(() => sdk.close());
  await sdk.connect();
  assert.deepEqual(f.requests.map(r => r.path), ['/__ingress/health', '/api/internal/health']);
});

