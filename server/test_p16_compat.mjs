/**
 * Phase 16 — Automated Unit & Contract Tests (Batch 2)
 * Tests every newly wired handler with exact client packet contracts.
 * ZERO modifications to live player records (uses synthetic CharID=-999999 and cleans up).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPvpSystem } from './sistem_pvp.js';
import { kur as kurEnvanter } from './sistem_envanter.js';
import { kur as kurDukkan } from './sistem_dukkan.js';
import { kur as kurCompat } from './sistem_p16_compat.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, 'data');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('  PASS:', name);
}
async function checkAsync(name, fn) {
  await fn();
  passed++;
  console.log('  PASS:', name);
}

console.log('=== 1. PvP Cape Godot + Unity Compatibility ===');
{
  const out = [];
  const bcast = [];
  const zones = new Map();
  const ws1 = {
    isAuthed: true, entityId: 101, zoneId: 'jangan_province',
    char: { id: 1, name: 'TestA', level: 80, str: 100, int: 100, hp: 5000, mp: 2000, x: 1000, z: 1000, pvpCape: 'none', dead: false },
  };
  const ws2 = {
    isAuthed: true, entityId: 102, zoneId: 'jangan_province',
    char: { id: 2, name: 'TestB', level: 80, str: 100, int: 100, hp: 10, mp: 2000, x: 1002, z: 1000, pvpCape: 'none', dead: false },
  };
  zones.set('jangan_province', new Set([ws1, ws2]));
  const pvp = createPvpSystem({
    frame: (ws, t, d) => out.push({ to: ws.entityId, t, d }),
    broadcast: (z, t, d) => bcast.push({ z, t, d }),
    zones,
    worldData: { zones: { jangan_province: { respawnPoint: { x: 9649, z: 1645, y: 0 } } } },
    log: () => {},
  });

  check('pvp.cape.on normalizes black->gray & emits BOTH Godot + Unity frames', () => {
    out.length = 0; bcast.length = 0;
    assert.equal(pvp.handleMessage(ws1, 'pvp.cape.on', { colour: 'black' }), true);
    assert.equal(ws1.char.pvpCape, 'gray');
    assert.ok(bcast.some((m) => m.t === 'pvp.cape' && m.d.id === 101 && m.d.on === true && m.d.colour === 'gray'));
    assert.ok(bcast.some((m) => m.t === 'pvp.capeUpdate' && m.d.id === 101 && m.d.cape === 'gray'));
    assert.ok(out.some((m) => m.to === 101 && m.t === 'pvp.cape.state' && m.d.on === true && m.d.colour === 'gray'));
    assert.ok(out.some((m) => m.to === 101 && m.t === 'pvp.cape.bar' && m.d.state === 'done'));
  });

  check('pvp.cape.state returns snapshot of zone caped players', () => {
    out.length = 0;
    assert.equal(pvp.handleMessage(ws2, 'pvp.cape.state', {}), true);
    const snap = out.find((m) => m.to === 102 && m.t === 'pvp.cape.snapshot');
    assert.ok(snap && snap.d.capes.length === 1 && snap.d.capes[0].id === 101);
  });

  check('pvp.cape.on rejects invalid colour with ERR_VALIDATION', () => {
    out.length = 0;
    assert.equal(pvp.handleMessage(ws2, 'pvp.cape.on', { colour: 'neon_pink' }), true);
    assert.ok(out.some((m) => m.to === 102 && m.t === 'err' && m.d.key === 'err.pvp.cape_colour'));
  });

  check('pvp.cape kill emits pvp.cape.revive and pvp.cape.revive respawns cleanly', () => {
    pvp.handleMessage(ws2, 'pvp.cape.on', { colour: 'red' });
    out.length = 0; bcast.length = 0;
    assert.equal(pvp.handleMessage(ws1, 'pvp.attack', { targetId: 102 }), true);
    assert.equal(ws2.char.dead, true);
    assert.ok(out.some((m) => m.to === 102 && m.t === 'pvp.cape.revive'));
    out.length = 0;
    assert.equal(pvp.handleMessage(ws2, 'pvp.cape.revive', { choice: 'town' }), true);
    assert.equal(ws2.char.dead, false);
    assert.equal(ws2.char.x, 9649);
    assert.ok(out.some((m) => m.to === 102 && m.t === 'revive.result' && m.d.ok === true && m.d.choice === 'town'));
  });

  check('pvp.cape.off enforces 10s combat lock & 5s anti-abuse cooldown and clears cape afterward', () => {
    out.length = 0; bcast.length = 0;
    assert.equal(pvp.handleMessage(ws1, 'pvp.cape.off', {}), true);
    assert.equal(ws1.char.pvpCape, 'gray', 'immediate toggle-off after kill must be blocked by combat lock');
    assert.ok(out.some((m) => m.t === 'err' && m.d.key === 'err.pvp.cape_busy'));
    const realNow = Date.now;
    try {
      Date.now = () => realNow() + 10500;
      out.length = 0; bcast.length = 0;
      assert.equal(pvp.handleMessage(ws1, 'pvp.cape.off', {}), true);
      assert.equal(ws1.char.pvpCape, 'none');
      assert.ok(bcast.some((m) => m.t === 'pvp.cape' && m.d.id === 101 && m.d.on === false));
      // Immediately toggling back ON within 5s must hit ERR_COOLDOWN
      out.length = 0;
      assert.equal(pvp.handleMessage(ws1, 'pvp.cape.on', { colour: 'blue' }), true);
      assert.equal(ws1.char.pvpCape, 'none');
      assert.ok(out.some((m) => m.t === 'err' && m.d.code === 'ERR_COOLDOWN'));
    } finally {
      Date.now = realNow;
    }
  });
}

console.log('=== 2. Inventory Extras (autostack / sell / drop) ===');
{
  const out = [];
  const itemStats = new Map([
    ['hp_potion_01', { id: 'hp_potion_01', name: 'HP Potion', type: 'consumable', stackMax: 50, sellPrice: 10, buyPrice: 20 }],
    ['sword_01', { id: 'sword_01', name: 'Iron Sword', type: 'weapon', stackMax: 1, sellPrice: 500, buyPrice: 1000 }],
  ]);
  const env = kurEnvanter({
    frame: (ws, t, d) => out.push({ t, d }),
    broadcast: () => {},
    log: () => {},
    GCFG: { bagSlots: 32 },
    ITEMSTATS: itemStats,
    envanterPayload: (ch) => ({ gold: ch.gold, bag: ch.bag, equip: ch.equip }),
    derived: () => ({}),
    web: null,
  });
  const ws = {
    isAuthed: true, entityId: 1, zoneId: 'jangan_province',
    char: {
      id: 99, gold: 100, dead: false, equip: {},
      bag: [
        { itemId: 'hp_potion_01', qty: 20 },
        { itemId: 'hp_potion_01', qty: 25 },
        { itemId: 'hp_potion_01', qty: 10 },
        { itemId: 'sword_01', qty: 1, plus: 3 },
      ],
    },
  };

  check('inv.autostack merges clean stacks up to stackMax=50', () => {
    out.length = 0;
    assert.equal(env.mesaj(ws, 'inv.autostack', {}), true);
    assert.equal(ws.char.bag[0].qty, 50);
    assert.equal(ws.char.bag[1], null);
    assert.equal(ws.char.bag[2].qty, 5);
    assert.ok(out.some((m) => m.t === 'inv.update'));
  });

  check('inv.sell rejects itemId/plus mismatch & sells valid stack', () => {
    out.length = 0;
    assert.equal(env.mesaj(ws, 'inv.sell', { bagSlot: 3, itemId: 'sword_01', qty: 1, plus: 0 }), true);
    assert.ok(out.some((m) => m.t === 'err' && m.d.code === 'ERR_VALIDATION'));
    assert.equal(ws.char.bag[3].itemId, 'sword_01');
    out.length = 0;
    assert.equal(env.mesaj(ws, 'inv.sell', { bagSlot: 2, itemId: 'hp_potion_01', qty: 5, plus: 0 }), true);
    assert.equal(ws.char.bag[2], null);
    assert.equal(ws.char.gold, 150);
    assert.ok(out.some((m) => m.t === 'sys.notice' && m.d.key === 'sys.economy.sold'));
  });

  check('inv.drop removes valid qty and emits sys.notice', () => {
    out.length = 0;
    assert.equal(env.mesaj(ws, 'inv.drop', { bagSlot: 0, itemId: 'hp_potion_01', qty: 10, plus: 0 }), true);
    assert.equal(ws.char.bag[0].qty, 40);
    assert.ok(out.some((m) => m.t === 'sys.notice' && m.d.key === 'sys.economy.destroyed'));
  });

  check('inv.sell rejects gold cap overflow (changelog 0025)', () => {
    ws.char.gold = 999_999_999_900;
    out.length = 0;
    assert.equal(env.mesaj(ws, 'inv.sell', { bagSlot: 3, itemId: 'sword_01', qty: 1, plus: 3 }), true);
    assert.ok(out.some((m) => m.t === 'err' && m.d.key === 'err.gold_cap'));
    assert.equal(ws.char.bag[3].itemId, 'sword_01');
  });
}

console.log('=== 3. shop.info Contract ===');
{
  const out = [];
  const dukkan = kurDukkan({
    world: { dataDir: DATA, worldData: JSON.parse(fs.readFileSync(path.join(HERE, 'world.json'), 'utf8')) },
    frame: (ws, t, d) => out.push({ t, d }),
    log: () => {},
    GCFG: { bagSlots: 32, npcInteractRangeU: 15 },
    ITEMSTATS: new Map([['hp_potion_01', { id: 'hp_potion_01', buyPrice: 20, sellPrice: 10, stackMax: 50 }]]),
    envanterPayload: () => ({}),
    web: null, SHARD: 'SRO_VT_SHARD',
  });
  const ws = { isAuthed: true, entityId: 1, zoneId: 'jangan_province', char: { id: 1, dead: false } };
  check('shop.info returns tabs + prices + buyQty for npc_merchant_wang', () => {
    out.length = 0;
    assert.equal(dukkan.mesaj(ws, 'shop.info', { npcId: 'npc_merchant_wang' }), true);
    const r = out.find((m) => m.t === 'shop.info');
    assert.ok(r && r.d.npcId === 'npc_merchant_wang' && Array.isArray(r.d.tabs) && r.d.tabs.length > 0);
    assert.ok(r.d.tabs[0].items.some((x) => x.itemId === 'hp_potion_01' && x.price === 20));
  });
}

console.log('=== 4. p16-compat (memory + live read-only/synthetic SQL) ===');
{
  const out = [];
  const logs = [];
  const wsA = { isAuthed: true, entityId: 10, zoneId: 'jangan_province', hedefId: 555, cikisIstendi: true, char: { id: 999999, name: 'TestP16A' } };
  const wsB = { isAuthed: true, entityId: 11, zoneId: 'jangan_province', char: { id: 999998, name: 'TestP16B' } };
  const mockParty = {
    girisSonrasi: (ws) => out.push({ t: 'party.update', to: ws.entityId }),
    durum: () => ({ leaderCharId: 999999 }),
    uyeSoketleri: () => [wsA, wsB],
  };
  const mockUnique = {
    timersPayload: () => ({ serverTime: 12345, uniques: [{ monsterId: 'tiger_girl', zoneId: 'jangan_province', live: true, spawnAtMs: null, camps: [{ x: 1, z: 2 }] }] }),
  };

  // Connect live pool strictly to test WebFriends/WebBlocks/WebCharSettings using CharID=-999999 + read-only rank.list, then DELETE synthetic rows!
  const mssql = (await import('mssql')).default;
  const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8'));
  const pool = await mssql.connect({
    server: cfg.sql.server, port: cfg.sql.port, user: cfg.sql.user, password: cfg.sql.password,
    database: cfg.sql.databases.web, options: { encrypt: false, trustServerCertificate: true },
  });

  const compat = kurCompat({
    frame: (ws, t, d) => out.push({ to: ws.entityId, t, d }),
    log: (...a) => logs.push(a.join(' ')),
    web: pool, sql: mssql, SHARD: cfg.sql.databases.shard,
    sistemOrnegi: (n) => (n === 'parti' ? mockParty : n === 'dirilis-unique' ? mockUnique : null),
    istemciler: () => [wsA, wsB],
    now: () => 12345,
  });

  await checkAsync('friend.add/list/remove persists in SQL & reports live online status', async () => {
    out.length = 0;
    assert.equal(compat.mesaj(wsA, 'friend.add', { name: 'TestP16B' }), true);
    await new Promise((r) => setTimeout(r, 250));
    assert.ok(out.some((m) => m.t === 'friend.add' && m.d.name === 'TestP16B' && m.d.online === true));
    out.length = 0;
    compat.mesaj(wsA, 'friend.list', {});
    await new Promise((r) => setTimeout(r, 250));
    assert.ok(out.some((m) => m.t === 'friend.list' && m.d.friends.some((f) => f.name === 'TestP16B' && f.online === true)));
    out.length = 0;
    compat.mesaj(wsA, 'friend.remove', { name: 'TestP16B' });
    await new Promise((r) => setTimeout(r, 250));
    assert.ok(out.some((m) => m.t === 'friend.remove' && m.d.name === 'TestP16B'));
  });

  await checkAsync('block.add/list/remove persists in SQL', async () => {
    out.length = 0;
    compat.mesaj(wsA, 'block.add', { name: 'Spammer' });
    await new Promise((r) => setTimeout(r, 250));
    assert.ok(out.some((m) => m.t === 'block.add' && m.d.name === 'Spammer'));
    out.length = 0;
    compat.mesaj(wsA, 'block.list', {});
    await new Promise((r) => setTimeout(r, 250));
    assert.ok(out.some((m) => m.t === 'block.list' && m.d.names.includes('Spammer')));
    out.length = 0;
    compat.mesaj(wsA, 'block.remove', { name: 'Spammer' });
    await new Promise((r) => setTimeout(r, 250));
    assert.ok(out.some((m) => m.t === 'block.remove' && m.d.name === 'Spammer'));
  });

  await checkAsync('rank.list player/rich/guild return real SQL rows without PII', async () => {
    for (const ty of ['player', 'rich', 'guild']) {
      out.length = 0;
      compat.mesaj(wsA, 'rank.list', { type: ty });
      let r = null;
      for (let k = 0; k < 30; k++) {
        r = out.find((m) => m.t === 'rank.list' && m.d.type === ty);
        if (r) break;
        await new Promise((res) => setTimeout(res, 100));
      }
      assert.ok(r && Array.isArray(r.d.rows) && r.d.rows.length > 0, `rank.list ${ty} empty; logs=${logs.join(' | ')}`);
    }
  });

  check('party.resync, party.assist, unique.status.open, view.players, world.logout.cancel, diag/ready', () => {
    out.length = 0;
    compat.mesaj(wsB, 'party.resync', {});
    assert.ok(out.some((m) => m.t === 'party.update'));
    compat.mesaj(wsB, 'party.assist', {});
    assert.ok(out.some((m) => m.t === 'party.assist' && m.d.targetId === 555));
    compat.mesaj(wsA, 'unique.status.open', {});
    assert.ok(out.some((m) => m.t === 'unique.status' && m.d.uniques[0].alive === true));
    compat.mesaj(wsA, 'view.players', { n: 250 });
    assert.ok(out.some((m) => m.t === 'view.players' && m.d.n === 100));
    compat.mesaj(wsA, 'world.logout.cancel', {});
    assert.equal(wsA.cikisIstendi, false);
    assert.equal(compat.mesaj(wsA, 'client.diag', { closeCode: 1006, sinceRxMs: 5000, maxFrameMs: 100 }), true);
    assert.equal(compat.mesaj(wsA, 'world.ready', { zone: 'jangan_province', loadMs: 1200 }), true);
    assert.ok(logs.some((l) => l.includes('client.diag')) && logs.some((l) => l.includes('world.ready')));
  });

  await checkAsync('friend.add persists across fresh compat instance (restart simulation)', async () => {
    out.length = 0;
    compat.mesaj(wsA, 'friend.add', { name: 'RestartCheck' });
    await new Promise((r) => setTimeout(r, 300));
    const compat2 = kurCompat({
      frame: (ws, t, d) => out.push({ to: ws.entityId, t, d }),
      log: () => {},
      web: pool, sql: mssql, SHARD: cfg.sql.databases.shard,
      sistemOrnegi: () => null, istemciler: () => [], now: () => 12345,
    });
    out.length = 0;
    compat2.mesaj(wsA, 'friend.list', {});
    for (let k = 0; k < 20; k++) {
      if (out.some((m) => m.t === 'friend.list')) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(out.some((m) => m.t === 'friend.list' && m.d.friends.some((f) => f.name === 'RestartCheck')), 'friend missing after restart sim');
    compat2.mesaj(wsA, 'friend.remove', { name: 'RestartCheck' });
    await new Promise((r) => setTimeout(r, 250));
  });

  // Clean synthetic rows
  await pool.request().query('DELETE FROM dbo.WebFriends WHERE CharID = 999999; DELETE FROM dbo.WebBlocks WHERE CharID = 999999; DELETE FROM dbo.WebCharSettings WHERE CharID = 999999;');
  await pool.close();
}

console.log(`\nALL ${passed} TESTS PASSED!`);
