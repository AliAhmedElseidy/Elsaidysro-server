/**
 * Unit + UTC Scheduler tests for CTF (ctf_arena), Sook CTF (sook_ctf), and Survival Colosseum.
 * Verifies exact APK v9 contracts:
 *   - event.list state in ['scheduled','registration','running','closed']
 *   - event.queue { id, state: 'registered'|'unregistered'|'refused', count, startsAt, key? }
 *   - event.match teams ARRAY + players ARRAY
 *   - UTC scheduler independent of server local TZ (CET +0100)
 *   - Under-minPlayers clean window cancellation
 */
import assert from 'node:assert/strict';
import { kur } from './sistem_opensro_parity.js';

// Fixed UTC anchor: 2026-12-30T20:00:00Z (top of hour)
const T0 = Date.UTC(2026, 11, 30, 20, 0, 0);

function makeEnv(startMs = T0 + 60_000) { // default 20:01Z (inside CTF & Survival registration!)
  const frames = [];
  const zones = new Map();
  let t = startMs;
  const mod = kur({
    frame: (ws, type, d) => frames.push({ to: ws.entityId, t: type, d }),
    broadcast: () => {},
    log: () => {},
    now: () => t,
    autoStartScheduler: false,
    olumKancasiEkle: () => {},
    sistemOrnegi: () => null,
    arenaZoneTransfer: (ws, zid, pos, opts) => {
      ws.zoneId = zid;
      ws.char.x = pos.x;
      ws.char.z = pos.z;
      frames.push({ to: ws.entityId, t: 'zone.transfer', d: { zoneId: zid } });
      frames.push({ to: ws.entityId, t: 'zone.init', d: { zoneId: zid, zoneName: opts?.name ?? zid, self: { charId: String(ws.char.id) }, entities: [] } });
      return true;
    },
  });
  const makeWs = (eid, cid, name, lv = 60, x = 9649, z = 1580) => ({
    isAuthed: true,
    entityId: eid,
    zoneId: 'jangan_province',
    char: { id: cid, name, level: lv, hp: 5000, maxHp: 5000, mp: 2000, maxMp: 2000, dead: false, x, z, y: 0 },
  });
  return { mod, frames, zones, makeWs, setNow: (ms) => { t = ms; }, advance: (ms) => { t += ms; } };
}

// ------------------------------------------------------------------ 1. UTC Scheduler & APK state names
{
  const { mod, frames, makeWs, setNow } = makeEnv(T0 + 45 * 60_000); // 20:45Z
  const p = makeWs(1, 1, 'SchedProbe');

  // At 20:45Z: CTF=scheduled, Sook=running (window closed/no room -> scheduled), Survival=running (-> scheduled)
  mod.mesaj(p, 'event.list', {});
  const l1 = frames.pop().d.events;
  const byId = (arr, id) => arr.find((e) => e.id === id);
  assert.equal(byId(l1, 'ctf_jangan').state, 'scheduled');
  // Trying to register during scheduled MUST refuse with APK-compatible event.queue state:'refused'
  mod.mesaj(p, 'event.register', { id: 'ctf_jangan' });
  const qRef = frames.find((m) => m.t === 'event.queue');
  assert.equal(qRef?.d.id, 'ctf_jangan');
  assert.equal(qRef?.d.state, 'refused');
  assert.equal(qRef?.d.key, 'err.event.closed');

  // Move to 20:02Z (CTF registration: 00-10, Survival registration: 00-08, Sook scheduled until 20:30)
  setNow(T0 + 2 * 60_000);
  frames.length = 0;
  mod.mesaj(p, 'event.list', {});
  const l2 = frames.pop().d.events;
  assert.equal(byId(l2, 'ctf_jangan').state, 'registration');
  assert.equal(byId(l2, 'survival_colosseum').state, 'registration');
  assert.equal(byId(l2, 'sook_ctf').state, 'scheduled');

  // Move to 20:32Z (Sook CTF registration: 30-40, Survival registration: 30-38, CTF scheduled)
  setNow(T0 + 32 * 60_000);
  frames.length = 0;
  mod.mesaj(p, 'event.list', {});
  const l3 = frames.pop().d.events;
  assert.equal(byId(l3, 'sook_ctf').state, 'registration');
  assert.equal(byId(l3, 'survival_colosseum').state, 'registration');
  assert.equal(byId(l3, 'ctf_jangan').state, 'scheduled');

  // Under-minPlayers auto-close at 20:40Z (only 1 player registered in Sook CTF)
  mod.mesaj(p, 'event.register', { id: 'sook_ctf' });
  assert.ok(frames.some((m) => m.t === 'event.queue' && m.d.id === 'sook_ctf' && m.d.state === 'registered' && m.d.count === 1));
  setNow(T0 + 40 * 60_000);
  frames.length = 0;
  mod.arena.tickScheduler();
  assert.equal(mod.arena.getRoom('sook_ctf'), null, 'must NOT start room with < minPlayers');
  assert.ok(frames.some((m) => m.t === 'event.queue' && m.d.id === 'sook_ctf' && m.d.state === 'unregistered' && m.d.count === 0));
  assert.ok(frames.some((m) => m.t === 'event.error' && m.d.id === 'sook_ctf' && m.d.key === 'err.event.min_players'));
  mod.arena.cleanup();
  console.log('PASS: UTC scheduler states, separate arena windows, refusal reasons, and < minPlayers cancellation');
}

// ------------------------------------------------------------------ 2. CTF (ctf_arena) full match via scheduler
{
  const { mod, frames, makeWs, setNow, advance } = makeEnv(T0 + 2 * 60_000); // 20:02Z
  const p1 = makeWs(101, 1, 'BlueHero');
  const p2 = makeWs(102, 2, 'RedHero');

  mod.mesaj(p1, 'event.register', { id: 'ctf_jangan' });
  mod.mesaj(p2, 'event.register', { id: 'ctf_jangan' });
  // Scheduler closes registration at 20:10Z -> auto-starts room & transfers via zone.transfer + zone.init!
  setNow(T0 + 10 * 60_000);
  mod.arena.tickScheduler();
  const rm = mod.arena.getRoom('ctf_jangan');
  assert.ok(rm && rm.state === 'countdown');
  assert.equal(p1.zoneId, 'ctf_arena', 'zoneId MUST match event_ctf.gd:481');
  assert.equal(p2.zoneId, 'ctf_arena');
  assert.ok(frames.some((m) => m.to === 101 && m.t === 'zone.init' && m.d.zoneId === 'ctf_arena'));
  const mFrame = frames.find((m) => m.to === 101 && m.t === 'event.match');
  assert.ok(Array.isArray(mFrame?.d.teams), 'event.match.teams MUST be an Array!');
  assert.equal(mFrame.d.teams.length, 2);

  mod.arena.startMatchNow('ctf_jangan');
  p1.char.x = 24201.6; p1.char.z = 8574.9;
  mod.mesaj(p1, 'event.flag', {});
  mod.arenaDisconnect(p1);
  assert.ok(frames.some((m) => m.t === 'event.event' && m.d.type === 'flag_dropped' && m.d.reason === 'disconnect'));
  assert.equal(mod.arenaReconnect(p1), true);

  for (let i = 0; i < 5; i++) {
    const rf = rm.flags.find((f) => f.team === 'red');
    p1.char.x = rf.x; p1.char.z = rf.z;
    mod.mesaj(p1, 'event.flag', {});
    p1.char.x = 23930.25; p1.char.z = 8574.9;
    mod.mesaj(p1, 'event.flag', {});
  }
  await new Promise((r) => setImmediate(r));
  assert.equal(frames.find((m) => m.to === 101 && m.t === 'event.end')?.d.result.you, 'win');
  assert.equal(p1.zoneId, 'jangan_province');
  advance(1000);
  frames.length = 0;
  mod.mesaj(p1, 'chest.list', {});
  await new Promise((r) => setImmediate(r));
  assert.ok(frames.find((m) => m.t === 'chest.list')?.d.items.some((x) => x.itemId === 'arena_coin' && x.qty === 20));
  mod.arena.cleanup();
  console.log('PASS: CTF (ctf_arena) scheduler auto-start + teams ARRAY + zone.init + reconnect + chest reward + restore');
}

// ------------------------------------------------------------------ 3. Survival Colosseum
{
  const { mod, frames, makeWs, setNow, advance } = makeEnv(T0 + 1 * 60_000); // 20:01Z
  const s1 = makeWs(201, 11, 'SurvivorA');
  const s2 = makeWs(202, 12, 'SurvivorB');
  mod.mesaj(s1, 'event.register', { id: 'survival_colosseum' });
  mod.mesaj(s2, 'event.register', { id: 'survival_colosseum' });
  setNow(T0 + 8 * 60_000);
  mod.arena.tickScheduler();
  const rm = mod.arena.getRoom('survival_colosseum');
  assert.ok(rm && s1.zoneId === 'survival_colosseum' && s2.zoneId === 'survival_colosseum');
  assert.notEqual(s1.char.x, s2.char.x);
  const mf = frames.find((m) => m.to === 201 && m.t === 'event.match');
  assert.ok(Array.isArray(mf?.d.players) && mf.d.players.length === 2);
  mod.arena.startMatchNow('survival_colosseum');
  advance(5000);
  assert.equal(mod.arenaKill(s1, s2), true);
  await new Promise((r) => setImmediate(r));
  assert.equal(frames.find((m) => m.to === 201 && m.t === 'event.end')?.d.result.you, 'win');
  assert.equal(s1.zoneId, 'jangan_province');
  mod.arena.cleanup();
  console.log('PASS: Survival Colosseum scheduler auto-start + startPads + players ARRAY + last_standing victory');
}

// ------------------------------------------------------------------ 4. Sook CTF
{
  const { mod, frames, makeWs, setNow, advance } = makeEnv(T0 + 31 * 60_000); // 20:31Z
  const b = makeWs(301, 21, 'SookBlue');
  const r = makeWs(302, 22, 'SookRed');
  mod.mesaj(b, 'event.register', { id: 'sook_ctf' });
  mod.mesaj(r, 'event.register', { id: 'sook_ctf' });
  setNow(T0 + 40 * 60_000);
  mod.arena.tickScheduler();
  const rm = mod.arena.getRoom('sook_ctf');
  assert.ok(rm && b.zoneId === 'sook_ctf' && r.zoneId === 'sook_ctf');
  assert.equal(b.char.x, -30.57);
  assert.equal(r.char.x, 318.46);
  mod.arena.startMatchNow('sook_ctf');
  mod.mesaj(b, 'event.key', {});
  assert.ok(frames.some((m) => m.t === 'event.event' && m.d.type === 'gate_open' && m.d.team === 'blue'));
  for (let i = 0; i < 3; i++) {
    const nf = rm.flags[0];
    b.char.x = nf.x; b.char.z = nf.z; mod.mesaj(b, 'event.flag', {});
    b.char.x = -30.57; b.char.z = -0.09; mod.mesaj(b, 'event.flag', {});
    if (i === 0) { mod.mesaj(b, 'event.flag', {}); assert.equal(rm.flags[0].state, 'pole'); }
    if (i < 2) {
      r.char.x = nf.x; r.char.z = nf.z; mod.mesaj(r, 'event.flag', {});
      advance(5000); mod.arenaKill(b, r); mod.mesaj(r, 'event.revive', {});
    }
  }
  await new Promise((res) => setImmediate(res));
  assert.equal(frames.find((m) => m.to === 301 && m.t === 'event.end')?.d.reward.items[0].itemId, 'sook_ticket');
  assert.equal(b.zoneId, 'jangan_province');
  mod.arena.cleanup();
  console.log('PASS: Sook CTF scheduler auto-start + gate_open + anti-exploit + sook_ticket reward');
}

console.log('ALL_THREE_ARENA_ENGINE_TESTS_PASS');
process.exit(0);
