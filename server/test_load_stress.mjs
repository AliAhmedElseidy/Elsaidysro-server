import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { kur as kurJob } from './sistem_job.js';
import { kur as kurParity } from './sistem_opensro_parity.js';

const CLIENTS = 25;
const ROUNDS = 5;

const srv = http.createServer();
const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 256 * 1024 });

const sendFrame = (ws, t, d) => {
  if (ws.readyState === 1) ws.send(JSON.stringify({ t, d }));
};

const parity = kurParity({ frame: sendFrame, autoStartScheduler: false });
const job = kurJob({ frame: sendFrame, castMs: 0 });

let nextId = 1;
wss.on('connection', (ws) => {
  ws.isAuthed = true;
  ws.entityId = nextId++;
  ws.zoneId = 'jangan_town';
  ws.char = { id: ws.entityId, name: `Stress_${ws.entityId}`, level: 80, gold: 10000, bag: [] };
  ws.on('message', (buf) => {
    const msg = JSON.parse(buf.toString('utf8'));
    if (job.mesaj(ws, msg.t, msg.d)) return;
    if (parity.mesaj(ws, msg.t, msg.d)) return;
  });
});

await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;

const latencies = [];
let errors = 0;

async function runClient(idx) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  await new Promise((r, rej) => { ws.once('open', r); ws.once('error', rej); });
  const waitFrame = (expected) => new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error(`timeout ${expected}`)), 3000);
    const fn = (raw) => {
      const m = JSON.parse(raw.toString('utf8'));
      if (m.t === expected) {
        clearTimeout(to);
        ws.off('message', fn);
        resolve(m);
      }
    };
    ws.on('message', fn);
  });

  try {
    for (let r = 0; r < ROUNDS; r++) {
      for (const [sendT, expectT] of [
        ['event.list', 'event.list'],
        ['job.info', 'job.info'],
        ['caravan.state', 'caravan.state'],
      ]) {
        const t0 = performance.now();
        const p = waitFrame(expectT);
        ws.send(JSON.stringify({ t: sendT, d: {} }));
        await p;
        latencies.push(performance.now() - t0);
      }
    }
  } catch {
    errors++;
  } finally {
    ws.close();
  }
}

const tAll = performance.now();
await Promise.all(Array.from({ length: CLIENTS }, (_, i) => runClient(i)));
const totalMs = performance.now() - tAll;

wss.close();
srv.close();

latencies.sort((a, b) => a - b);
const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? 0;
const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
const max = latencies.at(-1) ?? 0;

assert.equal(errors, 0, `expected 0 errors, got ${errors}`);
assert.equal(latencies.length, CLIENTS * ROUNDS * 3);
console.log(`ALL_LOAD_STRESS_TESTS_PASS (clients=${CLIENTS}, reqs=${latencies.length}, errors=${errors}, total=${totalMs.toFixed(1)}ms, p50=${p50.toFixed(2)}ms, p95=${p95.toFixed(2)}ms, max=${max.toFixed(2)}ms)`);
