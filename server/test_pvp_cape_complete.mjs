import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { createPvpSystem } from './sistem_pvp.js';

const rawSkills = JSON.parse(fs.readFileSync('./data/skills.json', 'utf8'));
const skillMap = new Map(rawSkills.skills.map((s) => [s.id, s]));
const swordSmash = skillMap.get('sword_smash_a_1');
assert.ok(swordSmash);

let nowMs = 1_000_000;
let inArena = false;
let jobHostile = false;
let arenaKills = 0;

const srv = http.createServer();
const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 256 * 1024 });
const zones = new Map();
const clients = new Map(); // id -> ws

const sendFrame = (ws, t, d) => { if (ws.readyState === 1) ws.send(JSON.stringify({ t, d })); };
const broadcast = (zoneId, t, d, exclude = null) => {
  for (const c of zones.get(zoneId) ?? []) {
    if (c !== exclude) sendFrame(c, t, d);
  }
};

const pvp = createPvpSystem({
  frame: sendFrame,
  broadcast,
  zones,
  worldData: { zones: { jangan_field: { respawnPoint: { x: 9650, z: 1650, y: 0 } } } },
  getCombat: () => ({
    turetilmis: (ch) => ({ maxHp: ch.maxHp ?? 1000, maxMp: ch.maxMp ?? 500 }),
    hesaplaPvpHasari: (_s, _d, opts) => ({ hasar: opts?.katsayiPct ? 600 : 1200, kritik: false, blok: false }),
  }),
  getSkillDef: (sid) => skillMap.get(sid) ?? null,
  inSameArenaMatch: () => inArena,
  inActiveArena: () => inArena,
  isJobHostile: () => jobHostile,
  onPlayerKill: () => { arenaKills++; },
  now: () => nowMs,
});

wss.on('connection', (ws) => {
  ws.on('error', () => {});
  ws.on('message', (buf) => {
    const m = JSON.parse(buf.toString('utf8'));
    if (m.t === 'test.init') {
      ws.isAuthed = true;
      ws.entityId = m.d.id;
      ws.zoneId = m.d.zoneId ?? 'jangan_field';
      ws.char = { ...m.d.char };
      if (!zones.has(ws.zoneId)) zones.set(ws.zoneId, new Set());
      zones.get(ws.zoneId).add(ws);
      clients.set(ws.entityId, ws);
      sendFrame(ws, 'test.ready', { id: ws.entityId });
      return;
    }
    if (m.t === 'test.moveZone') {
      zones.get(ws.zoneId)?.delete(ws);
      ws.zoneId = m.d.zoneId;
      if (!zones.has(ws.zoneId)) zones.set(ws.zoneId, new Set());
      zones.get(ws.zoneId).add(ws);
      pvp.onZoneChange(ws);
      return;
    }
    pvp.handleMessage(ws, m.t, m.d);
  });
  ws.on('close', () => {
    zones.get(ws.zoneId)?.delete(ws);
    if (ws.isAuthed) pvp.onDisconnect(ws);
  });
});

await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;

async function connectClient(id, char, zoneId = 'jangan_field') {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const rx = [];
  ws.on('message', (b) => rx.push(JSON.parse(b.toString('utf8'))));
  await new Promise((r) => ws.once('open', r));
  const wait = (pred, ms = 2000) => new Promise((res, rej) => {
    const check = () => {
      const hit = rx.find(pred);
      if (hit) return res(hit);
      if (Date.now() > end) return rej(new Error(`timeout waiting frame; got=${JSON.stringify(rx.slice(-4))}`));
      setTimeout(check, 10);
    };
    const end = Date.now() + ms;
    check();
  });
  const send = (t, d = {}) => ws.send(JSON.stringify({ t, d }));
  send('test.init', { id, char, zoneId });
  await wait((m) => m.t === 'test.ready');
  return { ws, rx, send, wait, clear: () => { rx.length = 0; } };
}

const a = await connectClient(1, { id: 101, name: 'CapeA', level: 80, hp: 1000, maxHp: 1000, mp: 200, maxMp: 200, x: 500, z: 500, pvpCape: 'none', knownSkills: ['sword_smash_a_1'] });
const b = await connectClient(2, { id: 102, name: 'CapeB', level: 80, hp: 1000, maxHp: 1000, mp: 200, maxMp: 200, x: 502, z: 500, pvpCape: 'none', knownSkills: [] });

let passed = 0;
const ok = (name) => { passed++; console.log(`  [PASS ${passed}/15] ${name}`); };

// 1. Cape OFF vs Cape OFF blocked (no MP/CD burn!)
a.clear();
a.send('skill.cast', { targetId: 2, skillId: 'sword_smash_a_1' });
const e1 = await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_required');
assert.equal(clients.get(1).char.mp, 200);
ok('Cape OFF vs OFF blocked (err.pvp.cape_required, 0 MP burned)');

// 2. Compatible capes (black == gray normalization!) blocked
a.send('pvp.cape.on', { colour: 'black' });
b.send('pvp.cape.on', { colour: 'gray' });
await a.wait((m) => m.t === 'pvp.cape' && m.d.id === 1 && m.d.colour === 'gray');
await b.wait((m) => m.t === 'pvp.cape' && m.d.id === 2 && m.d.colour === 'gray');
a.clear();
a.send('pvp.attack', { targetId: 2 });
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_team');
ok('Compatible capes (black==gray) blocked (err.pvp.cape_team)');

// 3. Test ALL 5 client colours (blue, red, white, yellow, gray)
for (const c of ['blue', 'red', 'white', 'yellow', 'gray']) {
  nowMs += 6000;
  a.clear();
  a.send('pvp.cape.on', { colour: c });
  const cf = await a.wait((m) => m.t === 'pvp.cape' && m.d.id === 1 && m.d.colour === c);
  assert.equal(cf.d.colour, c);
}
ok('All 5 client cape colours accepted (blue/red/white/yellow/gray)');

// 4. Different capes -> basic attack + real skill hit
nowMs += 6000;
a.send('pvp.cape.on', { colour: 'red' });
b.send('pvp.cape.on', { colour: 'blue' });
await a.wait((m) => m.t === 'pvp.cape' && m.d.id === 1 && m.d.colour === 'red');
await b.wait((m) => m.t === 'pvp.cape' && m.d.id === 2 && m.d.colour === 'blue');
a.clear(); b.clear();
a.send('skill.cast', { targetId: 2, skillId: 'sword_smash_a_1' });
await a.wait((m) => m.t === 'combat.event' && m.d.dstHp === 400);
assert.equal(clients.get(1).char.mp, 200 - swordSmash.mpCost);
ok('Different capes: real skill cast hits (600 dmg, 19 MP spent)');

// 5. Cape switch blocked DURING combat (switchLocked=true!)
a.clear();
a.send('pvp.cape.state', {});
const stLock = await a.wait((m) => m.t === 'pvp.cape.state');
assert.equal(stLock.d.switchLocked, true);
a.clear();
a.send('pvp.cape.off', {});
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_busy');
assert.equal(clients.get(1).char.pvpCape, 'red');
ok('Cape switch blocked mid-combat (switchLocked=true, err.pvp.cape_busy)');

// 6. Spoofed colour rejected + target spoof ignored
a.clear();
a.send('pvp.cape', { color: 'hacked_neon' });
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_colour');
a.clear();
a.send('combat.attack', { id: 99999 });
await new Promise((r) => setTimeout(r, 30));
assert.equal(clients.get(2).char.hp, 400);
ok('Spoofed colour rejected (err.pvp.cape_colour) & fake targetId ignored');

// 7. Death + Revive Here Cooldown Atomicity (MUST stay dead=true, hp=0 when refused!)
nowMs += 15000;
a.clear(); b.clear();
a.send('pvp.attack', { targetId: 2 });
await b.wait((m) => m.t === 'pvp.cape.revive');
assert.equal(clients.get(2).char.dead, true);
assert.equal(clients.get(2).char.hp, 0);
// First revive here succeeds
b.clear();
b.send('pvp.cape.revive', { choice: 'here' });
await b.wait((m) => m.t === 'revive.result' && m.d.ok === true && m.d.choice === 'here');
assert.equal(clients.get(2).char.dead, false);
assert.equal(clients.get(2).char.hp, 300);
ok('Cape lethal death & first revive here (30% HP/MP)');

// 8. Second death within 10s revive cooldown -> revive here MUST FAIL keeping dead=true & hp=0!
nowMs += 2000;
a.clear(); b.clear();
a.send('pvp.attack', { targetId: 2 });
await b.wait((m) => m.t === 'pvp.cape.revive');
b.clear();
b.send('pvp.cape.revive', { choice: 'here' });
await b.wait((m) => m.t === 'err' && m.d.key === 'err.ERR_COOLDOWN');
assert.equal(clients.get(2).char.dead, true, 'CRITICAL: refused revive MUST keep dead=true!');
assert.equal(clients.get(2).char.hp, 0, 'CRITICAL: refused revive MUST keep hp=0!');
// Town revive succeeds cleanly & teleports to respawnPoint
b.clear();
b.send('pvp.cape.revive', { choice: 'town' });
await b.wait((m) => m.t === 'revive.result' && m.d.ok === true && m.d.choice === 'town');
assert.equal(clients.get(2).char.dead, false);
assert.equal(clients.get(2).char.hp, 1000);
assert.equal(clients.get(2).char.x, 9650);
ok('Revive cooldown atomic (dead=true, hp=0 preserved on reject) + town respawn');

// 9. Cape switch blocked while dead (via pvp.cape.off too!)
nowMs += 15000;
clients.get(2).char.dead = true;
b.clear();
b.send('pvp.cape.off', {});
await b.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_dead');
clients.get(2).char.dead = false;
ok('Cape off/switch blocked while dead (err.pvp.cape_dead)');

// 10. Cape switch blocked during active 1v1 Duel
a.send('duel.request', { targetId: 2 });
await b.wait((m) => m.t === 'duel.incoming');
b.send('duel.respond', { accept: true });
await a.wait((m) => m.t === 'duel.start');
a.clear();
a.send('pvp.cape.off', {});
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_event');
ok('Cape switch blocked during active Duel (err.pvp.cape_event)');

// 11. Disconnect during Duel cleans up orphan duel & broadcasts cape off to peer
a.clear();
b.ws.close();
const endEv = await a.wait((m) => m.t === 'duel.end' && m.d.reason === 'disconnect');
assert.equal(endEv.d.winnerId, 1);
await a.wait((m) => m.t === 'pvp.cape' && m.d.id === 2 && m.d.on === false);
ok('Disconnect cleans orphan Duel & clears peer cape mark');

// 12. Reconnect syncs cape state & snapshot
const b2 = await connectClient(2, { id: 102, name: 'CapeB', level: 80, hp: 1000, maxHp: 1000, mp: 200, maxMp: 200, x: 502, z: 500, pvpCape: 'blue', knownSkills: [] });
b2.send('pvp.cape.state', {});
const snap = await b2.wait((m) => m.t === 'pvp.cape.snapshot');
assert.equal(snap.d.capes.some((x) => x.id === 1 && x.colour === 'red'), true);
ok('Reconnect re-syncs cape state & snapshot');

// 13. Zone transfer syncs cape state
b2.clear();
b2.send('test.moveZone', { zoneId: 'donwhang_field' });
await b2.wait((m) => m.t === 'pvp.cape.state' && m.d.colour === 'blue');
b2.send('test.moveZone', { zoneId: 'jangan_field' });
await b2.wait((m) => m.t === 'pvp.cape.snapshot');
ok('Zone transfer re-syncs cape state & snapshot');

// 14. Cape switch & Cape revive blocked during active Arena match (Arena unaffected!)
inArena = true;
a.clear();
a.send('pvp.cape.off', {});
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_event');
clients.get(2).char.dead = true;
b2.clear();
b2.send('pvp.cape.revive', { choice: 'town' });
await b2.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_event');
clients.get(2).char.dead = false;
// Arena hit & kill still work!
a.clear();
a.send('pvp.attack', { targetId: 2 });
await a.wait((m) => m.t === 'combat.death' && m.d.id === 2);
assert.equal(arenaKills, 1);
inArena = false;
clients.get(2).char.dead = false;
clients.get(2).char.hp = 1000;
ok('Arena match locks cape switch/revive while Arena kills work');

// 15. Job PvP lethal kill sets dead=true, hp=0 & offers revive (independent of Cape!)
nowMs += 20000;
clients.get(1).char.pvpCape = 'none';
clients.get(2).char.pvpCape = 'none';
jobHostile = true;
a.clear(); b2.clear();
a.send('pvp.attack', { targetId: 2 });
await b2.wait((m) => m.t === 'pvp.cape.revive');
assert.equal(clients.get(2).char.dead, true);
assert.equal(clients.get(2).char.hp, 0);
ok('Job PvP lethal death independent of Cape (dead=true, hp=0, revive offered)');

a.ws.close();
b2.ws.close();
wss.close();
srv.close();
assert.equal(passed, 15);
console.log(`ALL_15_CAPE_WS_SCENARIOS_PASS (${passed}/15)`);
