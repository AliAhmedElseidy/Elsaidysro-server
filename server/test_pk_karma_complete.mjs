/**
 * Phase 31 — Open-World PK & Karma Comprehensive 2-Player WebSocket Test Suite
 * Tests 16 scenarios covering PK toggle, murderer status, Karma points, daily/total counters,
 * UTC rollover, safe zones, level gates, self-defense retaliation, anti-exploit, death relief
 * (player + monster), compatibility with Phase 30 Cape / Duel / Arena / Job, disconnect/reconnect,
 * zone transfer, murderer restriction hooks, and synthetic SQL WebCharPK persistence (auto-cleaned).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { WebSocketServer, WebSocket } from 'ws';
import { createPvpSystem } from './sistem_pvp.js';
import { createPkStore } from './pk_store.js';

const rawSkills = JSON.parse(fs.readFileSync('./data/skills.json', 'utf8'));
const skillMap = new Map(rawSkills.skills.map((s) => [s.id, s]));

let nowMs = Date.UTC(2026, 11, 31, 10, 0, 0);
let inArena = false;
let jobHostile = false;

const srv = http.createServer();
const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 256 * 1024 });
const zones = new Map();
const clients = new Map();

const sendFrame = (ws, t, d) => { if (ws.readyState === 1) ws.send(JSON.stringify({ t, d })); };
const broadcast = (zoneId, t, d, exclude = null) => {
  for (const c of zones.get(zoneId) ?? []) {
    if (c !== exclude) sendFrame(c, t, d);
  }
};

// In-memory store mock for WS scenarios (real SQL round-trip tested separately in scenario 16)
const memStoreMap = new Map();
const memStore = {
  loadChar: async (cid) => (memStoreMap.has(cid) ? { ...memStoreMap.get(cid) } : null),
  saveChar: async (cid, rec) => { memStoreMap.set(cid, { ...rec }); return true; },
};

const pvp = createPvpSystem({
  frame: sendFrame,
  broadcast,
  zones,
  worldData: {
    zones: {
      jangan_field: {
        respawnPoint: { x: 9650, z: 1650, y: 0 },
        safeAreas: [{ minX: 9420, maxX: 9880, minZ: 1340, maxZ: 1820 }],
      },
      donwhang_field: { respawnPoint: { x: 5300, z: 3000, y: 0 } },
    },
  },
  getCombat: () => ({
    turetilmis: (ch) => ({ maxHp: ch.maxHp ?? 1000, maxMp: ch.maxMp ?? 500 }),
    hesaplaPvpHasari: (_s, _d, opts) => ({ hasar: opts?.dmgOverride ?? 1200, kritik: false, blok: false }),
  }),
  getSkillDef: (sid) => skillMap.get(sid) ?? null,
  inSameArenaMatch: () => inArena,
  inActiveArena: () => inArena,
  isJobHostile: () => jobHostile,
  pkStore: memStore,
  pkMinLevel: 20,
  pkPenaltyPerKill: 1000,
  pkPlayerDeathRelief: 200,
  pkMonsterDeathRelief: 600,
  pkSelfDefenseMs: 30_000,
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
      Promise.resolve(pvp.loadCharPk(ws)).then(() => sendFrame(ws, 'test.ready', { id: ws.entityId }));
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
  const wait = (pred, ms = 2500) => new Promise((res, rej) => {
    const end = Date.now() + ms;
    const check = () => {
      const hit = rx.find(pred);
      if (hit) return res(hit);
      if (Date.now() > end) return rej(new Error(`timeout waiting frame; got=${JSON.stringify(rx.slice(-5))}`));
      setTimeout(check, 10);
    };
    check();
  });
  const send = (t, d = {}) => ws.send(JSON.stringify({ t, d }));
  send('test.init', { id, char, zoneId });
  await wait((m) => m.t === 'test.ready');
  return { ws, rx, send, wait, clear: () => { rx.length = 0; } };
}

let passed = 0;
const ok = (label) => { passed++; console.log(`  [PASS ${passed}/16] ${label}`); };

const a = await connectClient(1, { id: 901, name: 'PkA', level: 80, hp: 1000, maxHp: 1000, mp: 300, maxMp: 300, x: 500, z: 500, pvpCape: 'none', knownSkills: ['sword_smash_a_1'] });
const b = await connectClient(2, { id: 902, name: 'PkB', level: 80, hp: 1000, maxHp: 1000, mp: 300, maxMp: 300, x: 502, z: 500, pvpCape: 'none', knownSkills: [] });

// 1. Default state: PK OFF, murderer=false, innocent attack rejected
a.clear();
a.send('pvp.pk.state', {});
const s0 = await a.wait((m) => m.t === 'pvp.pk.state');
assert.equal(s0.d.pkMode, false);
assert.equal(s0.d.murderer, false);
assert.equal(s0.d.dailyPk, 0);
assert.equal(s0.d.totalPk, 0);
a.clear();
a.send('pvp.attack', { targetId: 2 });
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_required');
ok('Default PK OFF blocks innocent attack (err.pvp.cape_required)');

// 2. Under-level player cannot enable PK mode
const low = await connectClient(3, { id: 903, name: 'Lowbie', level: 10, hp: 500, maxHp: 500, mp: 100, maxMp: 100, x: 503, z: 500, pvpCape: 'none' });
low.clear();
low.send('pvp.pk.on', {});
await low.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.level');
ok('Level < 20 cannot enable PK mode (err.pvp.level)');

// 3. PK toggle ON succeeds & blocks wearing PvP Cape while PK is ON
a.clear(); b.clear();
a.send('pvp.pk.on', {});
const sOn = await a.wait((m) => m.t === 'pvp.pk.state' && m.d.pkMode === true);
assert.equal(sOn.d.pkMode, true);
await b.wait((m) => m.t === 'pvp.pk.update' && m.d.id === 1 && m.d.pkMode === true);
a.clear();
a.send('pvp.cape.on', { colour: 'red' });
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.rearm_wait');
ok('PK mode ON broadcasts pvp.pk.update & blocks Cape conflict');

// 4. PK attacking low-level innocent (<20) rejected (err.pvp.target_protected)
a.clear();
a.send('pvp.attack', { targetId: 3 });
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.target_protected');
assert.equal(clients.get(3).char.hp, 500);
low.ws.close();
ok('Low-level victim protected from open-world PK (err.pvp.target_protected)');

// 5. Safe-zone protection blocks PK attack in Jangan town
clients.get(1).char.x = 9650; clients.get(1).char.z = 1650;
clients.get(2).char.x = 9652; clients.get(2).char.z = 1650;
a.clear();
a.send('pvp.attack', { targetId: 2 });
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.town');
assert.equal(clients.get(2).char.hp, 1000);
clients.get(1).char.x = 500; clients.get(1).char.z = 500;
clients.get(2).char.x = 502; clients.get(2).char.z = 500;
ok('Safe-zone blocks open-world PK (err.pvp.town)');

// 6. Unprovoked innocent PK kill -> murderer=true, dailyPk=1, totalPk=1, penaltyPoint=1000, persisted!
a.clear(); b.clear();
a.send('pvp.attack', { targetId: 2 });
await b.wait((m) => m.t === 'combat.death' && m.d.kind === 'pk' && m.d.killerId === 1);
const pkAfterKill = await a.wait((m) => m.t === 'pvp.pk.state' && m.d.murderer === true);
assert.equal(pkAfterKill.d.dailyPk, 1);
assert.equal(pkAfterKill.d.totalPk, 1);
assert.equal(pkAfterKill.d.penaltyPoint, 1000);
assert.equal(pvp.isMurderer(clients.get(1)), true);
assert.equal(memStoreMap.get(901)?.penaltyPoint, 1000);
ok('Unprovoked PK kill grants murderer + daily=1 + total=1 + penalty=1000 (persisted)');

// 7. PK mode OFF blocked during combat lock (err.pvp.in_combat)
a.clear();
a.send('pvp.pk.off', {});
await a.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.in_combat');
assert.equal(clients.get(1).char.pkMode, true);
ok('PK mode OFF blocked mid-combat (err.pvp.in_combat)');

// 8. Innocent player B can retaliate & kill MURDERER A with 0 Karma/PK penalty; A gets player relief (-200, daily -1)
b.send('pvp.cape.revive', { choice: 'town' });
await b.wait((m) => m.t === 'revive.result' && m.d.ok === true);
clients.get(2).char.x = 502; clients.get(2).char.z = 500; // back outside safe zone
nowMs += 15_000;
b.clear(); a.clear();
b.send('pvp.attack', { targetId: 1 });
await a.wait((m) => m.t === 'combat.death' && m.d.kind === 'pk' && m.d.killerId === 2);
const bRec = pvp.getPkRecord(clients.get(2));
assert.equal(bRec.penaltyPoint, 0, 'killing murderer MUST give 0 Karma');
assert.equal(bRec.dailyPk, 0, 'killing murderer MUST give 0 dailyPk');
const aRecAfter = pvp.getPkRecord(clients.get(1));
assert.equal(aRecAfter.penaltyPoint, 800, 'murderer death by player relieves 200');
assert.equal(aRecAfter.dailyPk, 0, 'murderer death by player relieves 1 dailyPk');
assert.equal(pvp.isMurderer(clients.get(1)), true, '800 > 0 still murderer');
ok('Killing murderer: 0 penalty to killer & -200/-1 relief to murderer');

// 9. Monster kill relief on murderer (-600 penalty -> 200 left)
a.send('pvp.cape.revive', { choice: 'town' });
await a.wait((m) => m.t === 'revive.result' && m.d.ok === true);
assert.equal(pvp.onMonsterKillPlayer(clients.get(1)), true);
assert.equal(pvp.getPkRecord(clients.get(1)).penaltyPoint, 200);
assert.equal(pvp.isMurderer(clients.get(1)), true);
// Second monster kill clears murderer status (0)
assert.equal(pvp.onMonsterKillPlayer(clients.get(1)), true);
assert.equal(pvp.getPkRecord(clients.get(1)).penaltyPoint, 0);
assert.equal(pvp.isMurderer(clients.get(1)), false);
ok('Monster death relief clears murderer penalty cleanly (800->200->0)');

// 10. Self-defense retaliation (non-lethal hit flags aggressor -> innocent retaliates with 0 penalty)
clients.get(1).char.x = 500; clients.get(1).char.z = 500;
clients.get(2).char.x = 502; clients.get(2).char.z = 500;
const lowDmgPvp = createPvpSystem({
  frame: sendFrame, broadcast, zones,
  worldData: { zones: { jangan_field: { safeAreas: [] } } },
  getCombat: () => ({ turetilmis: () => ({ maxHp: 1000, maxMp: 300 }), hesaplaPvpHasari: () => ({ hasar: 100, kritik: false, blok: false }) }),
  now: () => nowMs,
});
const sdA = { isAuthed: true, entityId: 50, zoneId: 'jangan_field', char: { id: 50, name: 'SdA', level: 80, hp: 1000, x: 10, z: 10, pkMode: true, pvpCape: 'none' } };
const sdB = { isAuthed: true, entityId: 51, zoneId: 'jangan_field', char: { id: 51, name: 'SdB', level: 80, hp: 1000, x: 12, z: 10, pkMode: false, pvpCape: 'none' } };
zones.get('jangan_field').add(sdA); zones.get('jangan_field').add(sdB);
lowDmgPvp.handleMessage(sdA, 'pvp.attack', { targetId: 51 });
assert.equal(sdB.char.hp, 900);
nowMs += 1000;
lowDmgPvp.handleMessage(sdB, 'pvp.attack', { targetId: 50 }); // B retaliates with pkMode=false!
assert.equal(sdA.char.hp, 900, 'innocent self-defense must land without PK flag');
assert.equal(lowDmgPvp.getPkRecord(sdB).penaltyPoint, 0);
zones.get('jangan_field').delete(sdA); zones.get('jangan_field').delete(sdB);
ok('Self-defense retaliation allows innocent victim to fight back with 0 Karma');

// 11. Disconnect clears pkMode but PRESERVES murderer status on reconnect!
nowMs += 15_000;
clients.get(1).char.pk = { dailyPk: 2, totalPk: 3, penaltyPoint: 1000, penaltyForfeit: 0, dailyResetDay: '2026-12-31' };
await memStore.saveChar(901, clients.get(1).char.pk, nowMs);
b.clear();
a.ws.close();
await b.wait((m) => m.t === 'pvp.pk.update' && m.d.id === 1 && m.d.pkMode === false && m.d.murderer === true);
const a2 = await connectClient(1, { id: 901, name: 'PkA', level: 80, hp: 1000, maxHp: 1000, mp: 300, maxMp: 300, x: 500, z: 500, pvpCape: 'none' });
a2.clear();
a2.send('pvp.pk.state', {});
const sRec = await a2.wait((m) => m.t === 'pvp.pk.state');
assert.equal(sRec.d.pkMode, false, 'pkMode resets on disconnect');
assert.equal(sRec.d.murderer, true, 'murderer persists across reconnect');
assert.equal(sRec.d.penaltyPoint, 1000);
assert.equal(sRec.d.totalPk, 3);
ok('Disconnect resets pkMode while preserving murderer penalty across reconnect');

// 12. Zone transfer re-syncs PK state & snapshot
a2.clear();
a2.send('test.moveZone', { zoneId: 'donwhang_field' });
const zState = await a2.wait((m) => m.t === 'pvp.pk.state');
const zSnap = await a2.wait((m) => m.t === 'pvp.pk.snapshot');
assert.equal(zState.d.murderer, true);
assert.ok(zSnap.d.pk.some((r) => r.id === 1 && r.murderer === true));
a2.send('test.moveZone', { zoneId: 'jangan_field' });
await a2.wait((m) => m.t === 'pvp.pk.snapshot');
ok('Zone transfer re-syncs pvp.pk.state and pvp.pk.snapshot');

// 13. UTC day rollover resets dailyPk while preserving totalPk & penaltyPoint
nowMs += 24 * 60 * 60 * 1000;
a2.clear();
a2.send('pvp.pk.state', {});
const sDay = await a2.wait((m) => m.t === 'pvp.pk.state');
assert.equal(sDay.d.dailyPk, 0, 'dailyPk resets on UTC rollover');
assert.equal(sDay.d.totalPk, 3, 'totalPk preserved');
assert.equal(sDay.d.penaltyPoint, 1000, 'penaltyPoint preserved');
ok('UTC day rollover resets dailyPk while keeping totalPk & penaltyPoint');

// 14. Compatibility with Phase 30 Cape / Duel / Arena / Job (no Karma gain!)
clients.get(1).char.pk = { dailyPk: 0, totalPk: 3, penaltyPoint: 0, penaltyForfeit: 0, dailyResetDay: new Date(nowMs).toISOString().slice(0, 10) };
clients.get(1).char.pvpCape = 'red';
clients.get(2).char.pvpCape = 'blue';
clients.get(1).char.pkMode = true; // even if forced on, Cape priority wins -> 0 Karma!
clients.get(1).char.hp = 1000; clients.get(2).char.hp = 1000;
clients.get(1).char.dead = false; clients.get(2).char.dead = false;
a2.clear(); b.clear();
a2.send('pvp.attack', { targetId: 2 });
await b.wait((m) => m.t === 'combat.death' && m.d.kind === undefined);
assert.equal(pvp.getPkRecord(clients.get(1)).penaltyPoint, 0, 'Cape kill MUST NOT add Karma');
clients.get(1).char.pkMode = false;
clients.get(1).char.pvpCape = 'none';
clients.get(2).char.pvpCape = 'none';
clients.get(2).char.dead = false; clients.get(2).char.hp = 1000;
// Arena lock blocks pvp.pk.on
inArena = true;
a2.clear();
a2.send('pvp.pk.on', {});
await a2.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_event');
inArena = false;
// Job hostile kill gives 0 Karma
jobHostile = true;
nowMs += 5000;
a2.clear(); b.clear();
a2.send('pvp.attack', { targetId: 2 });
await b.wait((m) => m.t === 'combat.death');
assert.equal(pvp.getPkRecord(clients.get(1)).penaltyPoint, 0, 'Job kill MUST NOT add Karma');
jobHostile = false;
// Cape ON blocks pvp.pk.on
clients.get(1).char.pvpCape = 'red';
a2.clear();
a2.send('pvp.pk.on', {});
await a2.wait((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_switch');
clients.get(1).char.pvpCape = 'none';
ok('Full priority compat: Cape/Arena/Job yield 0 Karma & Arena/Cape lock PK toggle');

// 15. Murderer restrictions hooks (teleport / stall / autowalk) verified via real modules
const { kur: kurTeleport } = await import('./sistem_donus-isinlanma.js');
const { kur: kurStall } = await import('./sistem_tezgah.js');
const { kur: kurParity } = await import('./sistem_opensro_parity.js');
const hookOut = [];
const mockCtx = {
  world: { worldData: { zones: { jangan_field: { safeAreas: [] } } }, isinlayicilar: () => [] },
  frame: (_w, t, d) => hookOut.push({ t, d }),
  broadcast: () => {},
  log: () => {},
  envanterPayload: () => ({}),
  envanterKaydet: async () => {},
  yurunebilirNokta: () => true,
  istemciler: () => [],
  olumKancasiEkle: () => () => {},
  bacakKur: () => {},
  bacakDurdur: () => {},
  oyuncuHizi: () => 5,
  bolgeTanimi: () => ({ boundsU: { minX: 0, maxX: 10000, minZ: 0, maxZ: 10000 } }),
  sistemOrnegi: () => null,
  isMurderer: () => true,
};
const tpMod = kurTeleport(mockCtx);
const stMod = kurStall(mockCtx);
const parMod = kurParity(mockCtx);
const mWs = { isAuthed: true, entityId: 77, zoneId: 'jangan_field', char: { id: 77, name: 'Mur', hp: 1000, x: 500, z: 500, dead: false } };
hookOut.length = 0;
tpMod.mesaj(mWs, 'teleport.use', { teleporterId: 'x', destId: 'y' });
assert.ok(hookOut.some((m) => m.t === 'err' && m.d.key === 'err.pvp.murderer_portal'));
hookOut.length = 0;
stMod.mesaj(mWs, 'stall.open', { title: 't', items: [] });
assert.ok(hookOut.some((m) => m.t === 'err' && m.d.key === 'err.pvp.murderer_stall'));
hookOut.length = 0;
parMod.mesaj(mWs, 'autowalk.start', { x: 600, z: 600 });
assert.ok(hookOut.some((m) => m.t === 'err' && m.d.key === 'err.autowalk.murderer'));
assert.ok(hookOut.some((m) => m.t === 'autowalk.end' && m.d.reason === 'murderer'));
if (typeof tpMod.dur === 'function') tpMod.dur();
if (typeof stMod.durdur === 'function') stMod.durdur();
ok('Murderer restrictions emit exact APK v9 keys (portal/stall/autowalk)');

// 16. Live SQL WebCharPK round-trip with synthetic CharID=999991 (auto-cleaned, zero player edits)
const cfg = JSON.parse(fs.readFileSync('./config.json', 'utf8'));
const dbCfg = cfg.sql || cfg.db;
const req = createRequire(import.meta.url);
const sql = req('mssql');
const pool = await new sql.ConnectionPool({
  server: dbCfg.server,
  user: dbCfg.user,
  password: dbCfg.password,
  database: dbCfg.databases?.web || dbCfg.database || 'SRO_WEB_GAME',
  options: { encrypt: false, trustServerCertificate: true, ...(dbCfg.options || {}) },
}).connect();
const synthId = 999991;
try {
  const store = createPkStore({ web: pool, sql });
  assert.equal(await store.ensureSchema(), true);
  assert.equal(await store.saveChar(synthId, { dailyPk: 3, totalPk: 7, penaltyPoint: 3000, penaltyForfeit: 0, dailyResetDay: '2026-12-31' }, Date.now()), true);
  const read = await store.loadChar(synthId);
  assert.deepEqual(read, { dailyPk: 3, totalPk: 7, penaltyPoint: 3000, penaltyForfeit: 0, dailyResetDay: '2026-12-31' });
  ok('SQL SRO_WEB_GAME.dbo.WebCharPK synthetic round-trip verified & cleaned');
} finally {
  await pool.request().input('cid', sql.Int, synthId).query('DELETE FROM dbo.WebCharPK WHERE CharID = @cid').catch(() => {});
  await pool.close();
}

a2.ws.close();
b.ws.close();
wss.close();
srv.close();
assert.equal(passed, 16);
console.log(`ALL_16_PK_KARMA_WS_AND_DB_TESTS_PASS (${passed}/16)`);
