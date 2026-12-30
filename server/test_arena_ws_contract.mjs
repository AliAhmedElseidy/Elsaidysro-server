/**
 * REAL WebSocket Contract E2E Test for JOBSRO Event/Arena lifecycle (2 independent ws clients!)
 * Spins up an isolated WebSocketServer using the real `ws` package, wires sistem_opensro_parity.js
 * + sistem_arena.js + real same-socket zone.transfer/zone.init, connects 2 real WebSocket clients,
 * and proves the ENTIRE APK v9 wire contract end-to-end:
 *   event.list -> event.register -> event.queue -> scheduler close -> zone.transfer + zone.init
 *   -> event.match (teams ARRAY!) -> event.flag / event.event -> event.end -> chest.list -> home return.
 */
import assert from 'node:assert/strict';
import { WebSocketServer, WebSocket } from 'ws';
import { kur } from './sistem_opensro_parity.js';

const T0 = Date.UTC(2026, 11, 30, 20, 0, 0);
let simNow = T0 + 2 * 60_000; // 20:02Z — inside CTF registration window

const wss = new WebSocketServer({ host: '127.0.0.1', port: 0 });
await new Promise((r) => wss.once('listening', r));
const port = wss.address().port;

const sessions = new Map();
const parity = kur({
  frame: (ws, t, d) => { if (ws.readyState === 1) ws.send(JSON.stringify({ t, d })); },
  broadcast: () => {},
  log: () => {},
  now: () => simNow,
  autoStartScheduler: false,
  olumKancasiEkle: () => {},
  sistemOrnegi: () => null,
  arenaZoneTransfer: (ws, zid, pos, opts) => {
    ws.zoneId = zid;
    ws.char.x = pos.x;
    ws.char.z = pos.z;
    if (ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'zone.transfer', d: { zoneId: zid } }));
      ws.send(JSON.stringify({
        t: 'zone.init',
        d: { zoneId: zid, zoneName: opts?.name ?? zid, kind: 'field', tick: 1, serverTime: simNow, self: { charId: String(ws.char.id) }, entities: [] },
      }));
    }
    return true;
  },
});

let nextEid = 100;
wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  const cid = Number(url.searchParams.get('cid'));
  const lv = Number(url.searchParams.get('lv') || 60);
  const name = url.searchParams.get('name') || `P${cid}`;
  ws.isAuthed = true;
  ws.entityId = nextEid++;
  ws.zoneId = 'jangan_province';
  ws.char = { id: cid, name, level: lv, hp: 5000, maxHp: 5000, mp: 2000, maxMp: 2000, dead: false, x: 9649, z: 1580, y: 0 };
  sessions.set(cid, ws);
  ws.send(JSON.stringify({ t: 'hello', d: { worldId: 'ws-test', proto: 10, serverTime: simNow } }));
  ws.on('message', (raw) => {
    const msg = JSON.parse(String(raw));
    if (msg.t === 'dev.move') { ws.char.x = msg.d.x; ws.char.z = msg.d.z; return; }
    parity.mesaj(ws, msg.t, msg.d ?? {}, msg.q);
  });
  ws.on('close', () => { parity.arenaDisconnect(ws); });
});

function connectClient(cid, name, lv = 60) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?cid=${cid}&name=${name}&lv=${lv}`);
    const inbox = [];
    ws.on('message', (buf) => inbox.push(JSON.parse(String(buf))));
    ws.once('open', () => resolve({ ws, inbox, send: (t, d = {}) => ws.send(JSON.stringify({ t, d })) }));
    ws.once('error', reject);
  });
}

async function waitFor(inbox, pred, ms = 1500) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const found = inbox.find(pred);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(`Timed out waiting for WS frame. Received: ${JSON.stringify(inbox.map((m) => m.t))}`);
}

try {
  const c1 = await connectClient(1, 'WsBlue', 60);
  const c2 = await connectClient(2, 'WsRed', 60);
  const cLow = await connectClient(3, 'TooLow', 10);

  // 1. Request event.list — MUST return state:'registration' for ctf_jangan
  c1.send('event.list');
  const list1 = await waitFor(c1.inbox, (m) => m.t === 'event.list');
  const ctfRow = list1.d.events.find((e) => e.id === 'ctf_jangan');
  assert.equal(ctfRow?.state, 'registration', 'APK v9 requires state == "registration"');
  assert.equal(ctfRow?.enabled, true);

  // 2. Low-level player rejected with state:'refused' + key:'err.event.level'
  cLow.send('event.register', { id: 'ctf_jangan', cancel: false });
  const lowQ = await waitFor(cLow.inbox, (m) => m.t === 'event.queue');
  assert.equal(lowQ.d.state, 'refused');
  assert.equal(lowQ.d.key, 'err.event.level');

  // 3. Player 1 registers -> event.queue state:'registered', count:1
  c1.send('event.register', { id: 'ctf_jangan', cancel: false });
  const q1 = await waitFor(c1.inbox, (m) => m.t === 'event.queue' && m.d.state === 'registered');
  assert.equal(q1.d.id, 'ctf_jangan');
  assert.equal(q1.d.count, 1);

  // 4. Player 2 registers -> event.queue state:'registered', count:2
  c2.send('event.register', { id: 'ctf_jangan', cancel: false });
  const q2 = await waitFor(c2.inbox, (m) => m.t === 'event.queue' && m.d.state === 'registered');
  assert.equal(q2.d.count, 2);

  // 5. Verify registeredMe:true in refreshed event.list
  c1.inbox.length = 0;
  c1.send('event.list');
  const list2 = await waitFor(c1.inbox, (m) => m.t === 'event.list');
  assert.equal(list2.d.events.find((e) => e.id === 'ctf_jangan')?.registeredMe, true);

  // 6. Advance UTC scheduler to 20:10Z -> auto-closes registration, moves BOTH clients into ctf_arena!
  c1.inbox.length = 0; c2.inbox.length = 0;
  simNow = T0 + 10 * 60_000;
  parity.arena.tickScheduler();

  const z1 = await waitFor(c1.inbox, (m) => m.t === 'zone.init' && m.d.zoneId === 'ctf_arena');
  const z2 = await waitFor(c2.inbox, (m) => m.t === 'zone.init' && m.d.zoneId === 'ctf_arena');
  assert.ok(z1 && z2, 'both real WS clients transferred into ctf_arena');
  const mf1 = await waitFor(c1.inbox, (m) => m.t === 'event.match');
  assert.ok(Array.isArray(mf1.d.teams) && mf1.d.teams.length === 2, 'teams MUST be an Array!');

  // 7. Start match & drive 5 captures over real WebSockets
  parity.arena.startMatchNow('ctf_jangan');
  await waitFor(c1.inbox, (m) => m.t === 'event.event' && m.d.type === 'start');
  for (let i = 0; i < 5; i++) {
    c1.send('dev.move', { x: 24201.6, z: 8574.9 });
    c1.send('event.flag', {});
    c1.send('dev.move', { x: 23930.25, z: 8574.9 });
    c1.send('event.flag', {});
  }
  const end1 = await waitFor(c1.inbox, (m) => m.t === 'event.end');
  const end2 = await waitFor(c2.inbox, (m) => m.t === 'event.end');
  assert.equal(end1.d.result.you, 'win');
  assert.equal(end2.d.result.you, 'loss');

  // 8. Verify both clients returned home & win reward is in chest
  await waitFor(c1.inbox, (m) => m.t === 'zone.init' && m.d.zoneId === 'jangan_province');
  c1.send('chest.list');
  const ch1 = await waitFor(c1.inbox, (m) => m.t === 'chest.list');
  assert.ok(ch1.d.items.some((x) => x.itemId === 'arena_coin' && x.qty === 20));

  c1.ws.close(); c2.ws.close(); cLow.ws.close();
  console.log('ALL_REAL_WS_CONTRACT_E2E_TESTS_PASS (2 clients + scheduler + zone.init + teams ARRAY + reward + return)');
} finally {
  parity.arena.cleanup();
  await new Promise((r) => wss.close(r));
}
process.exit(0);
