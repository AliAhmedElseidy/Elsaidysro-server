import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { kur as kurJob } from './sistem_job.js';
import { createPvpSystem } from './sistem_pvp.js';
import { kur as kurTicaret } from './sistem_ticaret.js';
import { kur as kurParity } from './sistem_opensro_parity.js';

function makeWs(entityId, char, zoneId = 'jangan_town') {
  const frames = [];
  return {
    isAuthed: true,
    readyState: 1,
    entityId,
    zoneId,
    char,
    frames,
    send() {},
  };
}

// 1. Job & Caravan lifecycle (2 independent players)
{
  const broadcasts = [];
  let nowMs = Date.UTC(2026, 11, 30, 20, 5, 0); // :05 UTC -> caravan deposit OPEN
  const job = kurJob({
    frame: (ws, t, d) => ws.frames.push({ t, d }),
    broadcast: (z, t, d) => broadcasts.push({ z, t, d }),
    now: () => nowMs,
    castMs: 25,
    leaveCooldownMs: 24 * 3600 * 1000,
    isSafeZone: (z) => z === 'jangan_town',
  });

  const trader = makeWs(1, { id: 101, name: 'AliTrader', gold: 50000, bag: [] }, 'jangan_town');
  const thief = makeWs(2, { id: 102, name: 'ShadowThief', gold: 10000, bag: [] }, 'jangan_town');

  // Invalid alias rejected
  job.mesaj(trader, 'job.register', { job: 'trader', name: 'a!' });
  assert.equal(trader.frames.at(-1).d.key, 'err.job.invalid_name');

  // Register trader & thief
  job.mesaj(trader, 'job.register', { job: 'trader', name: 'GoldWing' });
  assert.equal(trader.frames.some((f) => f.t === 'job.update' && f.d.job === 'trader' && f.d.name === 'GoldWing'), true);
  assert.equal(trader.frames.some((f) => f.t === 'sys.notice' && f.d.key === 'sys.job.registered'), true);

  // Duplicate alias rejected
  job.mesaj(thief, 'job.register', { job: 'thief', name: 'goldwing' });
  assert.equal(thief.frames.at(-1).d.key, 'err.job.name_taken');

  job.mesaj(thief, 'job.register', { job: 'thief', name: 'NightBlade' });
  assert.equal(job.isJobHostile(trader, thief), false); // inactive -> not hostile yet

  // 24h leave cooldown enforced
  job.mesaj(trader, 'job.leave', {});
  assert.equal(trader.frames.at(-1).d.key, 'err.job.leave_cooldown');

  // Activate cast + cancel
  job.mesaj(trader, 'job.activate', { on: true });
  assert.equal(trader.frames.at(-1).t, 'job.cast');
  job.mesaj(trader, 'job.cancel', {});
  assert.equal(trader.frames.at(-1).d.cancelled, true);
  assert.equal(job.getRecord(101).active, false);

  // Activate outside safe zone refused
  trader.zoneId = 'jangan_field';
  job.mesaj(trader, 'job.activate', { on: true });
  assert.equal(trader.frames.at(-1).d.key, 'err.job.safe_zone_only');

  // Activate inside safe zone completes
  trader.zoneId = 'jangan_town';
  job.mesaj(trader, 'job.activate', { on: true });
  job.mesaj(thief, 'job.activate', { on: true });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(job.getRecord(101).active, true);
  assert.equal(job.getRecord(102).active, true);
  assert.equal(job.isJobHostile(trader, thief), true);
  assert.equal(broadcasts.some((b) => b.t === 'entity.job' && b.d.kind === 'trader'), true);

  // Caravan escrow: negative rejected, thief rejected, valid trader deposit deducted
  job.mesaj(thief, 'caravan.deposit', { gold: 1000 });
  assert.equal(thief.frames.at(-1).d.key, 'err.job.trader_required');
  job.mesaj(trader, 'caravan.deposit', { gold: -500 });
  assert.equal(trader.frames.at(-1).d.key, 'err.caravan.invalid_gold');
  job.mesaj(trader, 'caravan.deposit', { gold: 5000 });
  assert.equal(trader.char.gold, 45000);
  const cState = trader.frames.filter((f) => f.t === 'caravan.state').at(-1);
  assert.equal(cState.d.totalGold, 5000);
  assert.equal(cState.d.myDeposit, 5000);

  // After 24h & deactivated -> leave succeeds
  job.mesaj(trader, 'job.activate', { on: false });
  await new Promise((r) => setTimeout(r, 60));
  nowMs += 25 * 3600 * 1000;
  job.mesaj(trader, 'job.leave', {});
  assert.equal(job.getRecord(101), null);
  console.log('  [OK] sistem_job lifecycle (2 players + cast/cancel + hostility + caravan + 24h leave)');
}

// 2. sistem_pvp anti-exploit: no free 1.25x / 450ms bypass when getSkillDef is null
{
  const zoneSet = new Set();
  const zones = new Map([['jangan_field', zoneSet]]);
  const a = makeWs(10, { id: 201, name: 'A', hp: 1000, maxHp: 1000, mp: 100, knownSkills: ['fake_uber'], x: 500, z: 500 }, 'jangan_field');
  const b = makeWs(11, { id: 202, name: 'B', hp: 1000, maxHp: 1000, mp: 100, knownSkills: [], x: 502, z: 500 }, 'jangan_field');
  zoneSet.add(a); zoneSet.add(b);
  const pvp = createPvpSystem({
    frame: (ws, t, d) => ws.frames.push({ t, d }),
    broadcast: () => {},
    zones,
    worldData: { zones: {} },
    getCombat: () => null,
    getSkillDef: null,
    isJobHostile: () => true,
  });
  const ok = pvp.handleMessage(a, 'skill.cast', { targetId: 11, skillId: 'fake_uber' });
  assert.equal(ok, true);
  // Rapid second cast at <750ms must NOT bypass auto-attack cooldown
  a.frames.length = 0;
  pvp.handleMessage(a, 'skill.cast', { targetId: 11, skillId: 'fake_uber' });
  assert.equal(a.frames.some((f) => f.t === 'combat.event'), false);
  console.log('  [OK] sistem_pvp fail-closed when getSkillDef=null + jobWar');
}

// 3. sistem_ticaret: negative gold + duplicate slot + atomic swap + onTradeComplete hook
{
  let persisted = 0;
  const a = makeWs(20, { id: 301, name: 'TradeA', hp: 100, gold: 1000, x: 0, z: 0, bag: [{ itemId: 'potion', qty: 10 }] }, 'jangan_town');
  const b = makeWs(21, { id: 302, name: 'TradeB', hp: 100, gold: 500, x: 1, z: 0, bag: [null, null] }, 'jangan_town');
  const tic = kurTicaret({
    world: {
      bolgeOyunculari: () => [a, b],
      oyuncuBul: (_z, id) => [a, b].find((x) => x.entityId === id) ?? null,
    },
    frame: (ws, t, d) => ws.frames.push({ t, d }),
    onTradeComplete: () => { persisted++; },
    ITEMSTATS: { potion: { stackMax: 50, type: 'potion' } },
  });
  tic.mesaj(a, 'trade.request', { targetId: 21 });
  tic.mesaj(b, 'trade.respond', { accept: true });
  tic.mesaj(a, 'trade.setGold', { gold: -100 });
  assert.equal(a.frames.some((f) => f.t === 'err' && f.d.code === 'ERR_VALIDATION'), true);
  tic.mesaj(a, 'trade.offerItem', { bagSlot: 0, qty: 4 });
  tic.mesaj(a, 'trade.setGold', { gold: 200 });
  // Approve + confirm
  const rev = () => a.frames.filter((f) => f.t === 'trade.update').at(-1).d.rev;
  tic.mesaj(a, 'trade.approve', { rev: rev() });
  tic.mesaj(b, 'trade.approve', { rev: rev() });
  tic.mesaj(a, 'trade.confirm', { rev: rev() });
  tic.mesaj(b, 'trade.confirm', { rev: rev() });
  assert.equal(a.char.gold, 800);
  assert.equal(b.char.gold, 700);
  assert.equal(a.char.bag[0].qty, 6);
  assert.equal(b.char.bag[0].qty, 4);
  assert.equal(persisted, 1);
  console.log('  [OK] sistem_ticaret negative gold guard + atomic swap + persistence hook');
}

// 4. guildboss.join explicit refusal
{
  const frames = [];
  const parity = kurParity({ frame: (_ws, t, d) => frames.push({ t, d }), autoStartScheduler: false });
  const ws = makeWs(30, { id: 401, name: 'GB', level: 80 });
  const handled = parity.mesaj(ws, 'guildboss.join', { id: 'guild_boss' });
  assert.equal(handled, true);
  assert.equal(frames.at(-1).d.key, 'err.event.closed');
  console.log('  [OK] guildboss.join explicit honest refusal');
}

// 5. WebSocketServer maxPayload=256KiB rejects oversized 400KiB frame cleanly
{
  const srv = http.createServer();
  const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 256 * 1024 });
  wss.on('connection', (sock) => sock.on('error', () => {}));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  await new Promise((r) => ws.once('open', r));
  const closeCode = await new Promise((resolve) => {
    ws.once('close', (code) => resolve(code));
    ws.send('x'.repeat(400 * 1024));
  });
  assert.equal(closeCode, 1009, 'expected WS 1009 Message Too Big');
  wss.close();
  srv.close();
  console.log('  [OK] WebSocketServer maxPayload=256KiB closes 400KiB frame with 1009');
}

console.log('ALL_JOB_AND_P0_SECURITY_TESTS_PASS');
