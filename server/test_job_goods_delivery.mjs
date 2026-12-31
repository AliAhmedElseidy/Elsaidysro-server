/**
 * test_job_goods_delivery.mjs — Phase 41 Real-SQL End-to-End & Exploit Test Suite
 *
 * Tests sistem_job.js against REAL SRO_WEB_GAME SQL Server tables using isolated synthetic
 * CharIDs (990001..990005) cleaned up cleanly in finally {}.
 * Never touches real player accounts or characters.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { kur } from './sistem_job.js';

const req = createRequire(new URL('./package.json', import.meta.url));
const sql = req('mssql');
const cfg = JSON.parse(fs.readFileSync(new URL('./config.json', import.meta.url), 'utf8'));
const sc = cfg.sql;

const T_CID = 990001; // Trader
const H_CID = 990002; // Hunter
const TH1_CID = 990003; // Thief 1
const TH2_CID = 990004; // Thief 2
const TEST_CIDS = [T_CID, H_CID, TH1_CID, TH2_CID];

const safeAreas = JSON.parse(fs.readFileSync(new URL('./data/safe-areas.json', import.meta.url), 'utf8'));
function isSafeZone(zoneId, x, z) {
  const areas = safeAreas?.zones?.[zoneId];
  if (Array.isArray(areas) && Number.isFinite(Number(x)) && Number.isFinite(Number(z))) {
    for (const a of areas) {
      const sh = a?.shape;
      if (sh?.kind === 'box') {
        const cx = (a.x ?? 0) + (sh.ox ?? 0);
        const cz = (a.z ?? 0) + (sh.oz ?? 0);
        if (Math.abs(x - cx) <= (sh.hx ?? 0) && Math.abs(z - cz) <= (sh.hz ?? 0)) return true;
      }
    }
    return false;
  }
  return false;
}

function makeWs(cid, name, zoneId, x, z, gold) {
  const sent = [];
  return {
    isAuthed: true,
    entityId: cid,
    zoneId,
    char: { id: cid, name, x, z, gold },
    sent,
    clear() { sent.length = 0; },
    last(t) { for (let i = sent.length - 1; i >= 0; i--) if (sent[i].t === t) return sent[i].d; return null; },
    all(t) { return sent.filter((f) => f.t === t).map((f) => f.d); },
  };
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFrames(ws, t, n = 1, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (ws.all(t).length >= n) return;
    await delay(20);
  }
}

const pool = await sql.connect({
  server: sc.server,
  port: Number(sc.port || 1433),
  user: sc.user,
  password: sc.password,
  database: sc.databases.web,
  options: { encrypt: Boolean(sc.encrypt), trustServerCertificate: true },
});

const createdDrops = [];
let fixedNow = Date.UTC(2026, 11, 31, 14, 5, 0); // :05 UTC => caravan window OPEN!

async function cleanup() {
  const idList = TEST_CIDS.join(',');
  await pool.request().query(`
    DELETE FROM dbo.WebJobSettlement WHERE CharID IN (${idList}) OR CounterpartyCharID IN (${idList});
    DELETE FROM dbo.WebJobCargo WHERE CharID IN (${idList}) OR OwnerCharID IN (${idList});
    DELETE FROM dbo.WebJobDrop WHERE OwnerCharID IN (${idList}) OR PickedByCharID IN (${idList});
    DELETE FROM dbo.WebJobTransport WHERE CharID IN (${idList});
    DELETE FROM dbo.WebJobCaravanDeposit WHERE CharID IN (${idList});
    DELETE FROM dbo.WebCharJob WHERE CharID IN (${idList});
  `);
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS [${passed}]: ${name}`);
}

try {
  await cleanup();

  const clients = [];
  const makeEngine = () => kur({
    frame: (ws, t, d) => ws.sent.push({ t, d }),
    broadcast: (zid, t, d) => { for (const c of clients) if (c.zoneId === zid) c.sent.push({ t, d }); },
    log: () => {},
    now: () => fixedNow,
    castMs: 0,
    leaveCooldownMs: 1000,
    isSafeZone,
    istemciler: () => clients,
    enforceNpcRange: true,
    requireSameTownZone: false,
  });

  const job = makeEngine();
  await job.webBagla(pool, sql);

  // Place players inside Jangan town safe box (9628 +/- 384, 1738 +/- 267) right near Jodaesan (9768.05, 1512.03)
  const trader = makeWs(T_CID, 'P41Trader', 'jangan_province', 9768.05, 1512.03, 5_000_000);
  const hunter = makeWs(H_CID, 'P41Hunter', 'jangan_province', 9770.0, 1515.0, 1_000_000);
  const thief1 = makeWs(TH1_CID, 'P41Thief1', 'jangan_province', 9765.0, 1510.0, 1_000_000);
  const thief2 = makeWs(TH2_CID, 'P41Thief2', 'jangan_province', 9765.0, 1510.0, 1_000_000);
  clients.push(trader, hunter, thief1, thief2);

  await test('Player-to-Player trade messages strictly untouched (returns false)', async () => {
    for (const msg of ['trade.request', 'trade.respond', 'trade.offerItem', 'trade.retract', 'trade.setGold', 'trade.approve', 'trade.unapprove', 'trade.confirm', 'trade.cancel']) {
      assert.equal(job.mesaj(trader, msg, {}), false, `${msg} must stay in sistem_ticaret.js`);
    }
  });

  await test('Register + activate Trader, Hunter, Thieves (outdoor activation blocked)', async () => {
    job.mesaj(trader, 'job.register', { job: 'trader', name: 'P41_Trader' });
    job.mesaj(hunter, 'job.register', { job: 'hunter', name: 'P41_Hunter' });
    job.mesaj(thief1, 'job.register', { job: 'thief', name: 'P41_Thief1' });
    job.mesaj(thief2, 'job.register', { job: 'thief', name: 'P41_Thief2' });

    // Outdoor activation check (outside Jangan safe box!)
    trader.char.x = 12000; trader.char.z = 5000;
    trader.clear();
    job.mesaj(trader, 'job.activate', { on: true });
    assert.equal(trader.last('err')?.key, 'err.job.safe_zone_only');

    // Back inside town safe box
    trader.char.x = 9768.05; trader.char.z = 1512.03;
    job.mesaj(trader, 'job.activate', { on: true });
    job.mesaj(hunter, 'job.activate', { on: true });
    job.mesaj(thief1, 'job.activate', { on: true });
    job.mesaj(thief2, 'job.activate', { on: true });
    assert.equal(job.getRecord(T_CID).active, true);
    assert.equal(job.isJobHostile(thief1, trader), true);
    assert.equal(job.isJobHostile(hunter, trader), false);
    assert.equal(job.isJobHostile(thief1, hunter), true);
  });

  await test('Transport summon/mount/dismount + Shop + Buy validation & anti-exploit', async () => {
    // Buying without transport fails
    trader.clear();
    job.mesaj(trader, 'trade.buy', { id: 'trade_ch_01', qty: 1 });
    await waitFrames(trader, 'trade.result', 1);
    assert.equal(trader.last('trade.result')?.why, 'no_transport');

    // Summon & mount
    trader.clear();
    job.mesaj(trader, 'trade.transport', { op: 'summon' });
    await waitFrames(trader, 'cos.cargo', 1);
    assert.equal(trader.last('cos.cargo')?.transport?.code, 'COS_T_WHITEELEPHANT_20');

    // Open Jangan shop
    trader.clear();
    job.mesaj(trader, 'trade.shop', { npc: 'jangan_special' });
    assert.equal(trader.last('trade.shop')?.goods?.length, 4);

    // Thief cannot buy trader goods
    thief1.clear();
    job.mesaj(thief1, 'trade.buy', { id: 'trade_ch_01', qty: 1 });
    await waitFrames(thief1, 'trade.result', 1);
    assert.equal(thief1.last('trade.result')?.why, 'trader_required');

    // Invalid qty, wrong town, insufficient gold blocked
    trader.clear();
    job.mesaj(trader, 'trade.buy', { id: 'trade_ch_01', qty: 99 });
    await waitFrames(trader, 'trade.result', 1);
    assert.equal(trader.last('trade.result')?.why, 'invalid_qty');

    trader.clear();
    job.mesaj(trader, 'trade.buy', { id: 'trade_kt_01', qty: 1, npc: 'jangan_special' });
    await waitFrames(trader, 'trade.result', 1);
    assert.equal(trader.last('trade.result')?.why, 'wrong_town');

    // Client tries spoofing price=1 -> server ignores price and checks real 1,000,000!
    trader.clear();
    job.mesaj(trader, 'trade.buy', { id: 'trade_ch_01', qty: 2, price: 1, npc: 'jangan_special' });
    await waitFrames(trader, 'trade.result', 1);
    assert.equal(trader.last('trade.result')?.outcome, 'bought');
    assert.equal(trader.last('trade.result')?.cost, 2_000_000);
    assert.equal(trader.char.gold, 3_000_000);

    // Cannot dismiss transport or leave job while carrying cargo
    trader.clear();
    job.mesaj(trader, 'trade.transport', { op: 'dismiss' });
    await waitFrames(trader, 'err', 1);
    assert.equal(trader.last('err')?.key, 'err.trade.cargo_not_empty');
  });

  await test('Same-town resell exploit BLOCKED', async () => {
    trader.clear();
    job.mesaj(trader, 'trade.deliver', { npc: 'jangan_special' });
    await waitFrames(trader, 'trade.result', 1);
    assert.equal(trader.last('trade.result')?.why, 'same_town');
    assert.equal(trader.char.gold, 3_000_000);
  });

  await test('SQL Persistence across simulated server restart (new engine instance + caravan deposit)', async () => {
    // Deposit 500,000 to caravan pool in SQL
    trader.clear();
    job.mesaj(trader, 'caravan.deposit', { gold: 500_000 });
    await waitFrames(trader, 'caravan.state', 1);
    assert.equal(trader.last('caravan.state')?.myDeposit, 500_000);
    assert.equal(trader.char.gold, 2_500_000);

    // Simulate full process restart: brand new kur() instance with empty Maps!
    const job2 = makeEngine();
    await job2.webBagla(pool, sql);
    await job2.yukle(trader.char);
    assert.equal(job2.getRecord(T_CID)?.alias, 'P41_Trader');
    assert.equal(job2.getTransport(T_CID)?.summoned, true);
    assert.equal(job2.getCargo(T_CID).length, 1);
    assert.equal(job2.getCargo(T_CID)[0].qty, 2);

    trader.clear();
    job2.mesaj(trader, 'caravan.state', {});
    assert.equal(trader.last('caravan.state')?.myDeposit, 500_000);
  });

  await test('Cross-town Delivery + Hunter Escort Share + Concurrent Double-Delivery BLOCKED', async () => {
    // Move Trader + escorting Hunter to Hotan specialty NPC (227.33, 135.68)
    trader.zoneId = 'hotan_province'; trader.char.x = 227.33; trader.char.z = 135.68;
    hunter.zoneId = 'hotan_province'; hunter.char.x = 230.0; hunter.char.z = 136.0;

    // Hotan shop returns goods: [] so Android can_sell() activates!
    trader.clear();
    job.mesaj(trader, 'trade.shop', { npc: 'hotan_special' });
    assert.equal(trader.last('trade.shop')?.goods?.length, 0);
    assert.equal(trader.last('trade.shop')?.sellMode, true);

    // Fire 3 concurrent deliveries at once!
    trader.clear(); hunter.clear();
    job.mesaj(trader, 'trade.deliver', { npc: 'hotan_special' });
    job.mesaj(trader, 'trade.deliver', { npc: 'hotan_special' });
    job.mesaj(trader, 'trade.deliver', { npc: 'hotan_special' });
    await waitFrames(trader, 'trade.result', 3);

    const results = trader.all('trade.result');
    const sold = results.filter((r) => r.outcome === 'sold');
    const refused = results.filter((r) => r.outcome === 'refused');
    assert.equal(sold.length, 1, 'EXACTLY ONE delivery must succeed');
    assert.equal(refused.length, 2, 'Two duplicate deliveries must be refused');
    assert.equal(sold[0].payout, 4_000_000);
    assert.equal(sold[0].profit, 2_000_000);
    assert.equal(trader.char.gold, 6_500_000); // 2.5M + 4.0M

    // Hunter received 15% of 2M profit = 300,000 exactly ONCE
    const shares = hunter.all('trade.share');
    assert.equal(shares.length, 1);
    assert.equal(shares[0].amount, 300_000);
    assert.equal(hunter.char.gold, 1_300_000);

    // Verify SQL ledger counts
    const leg = await pool.request().query(`SELECT Kind, COUNT(*) AS c FROM dbo.WebJobSettlement WHERE CharID IN (${T_CID},${H_CID}) GROUP BY Kind`);
    const map = Object.fromEntries(leg.recordset.map((r) => [r.Kind, r.c]));
    assert.equal(map.BUY, 1);
    assert.equal(map.TRADER_DELIVER, 1);
    assert.equal(map.HUNTER_REWARD, 1);
  });

  await test('Thief Kill Trader (safe zone blocked vs field allowed) + Concurrent Pick Race + Stolen Sell', async () => {
    // Trader buys 1x Red Silk in Jangan
    trader.zoneId = 'jangan_province'; trader.char.x = 9768.05; trader.char.z = 1512.03;
    trader.clear();
    job.mesaj(trader, 'trade.buy', { id: 'trade_ch_02', qty: 1, npc: 'jangan_special' });
    await waitFrames(trader, 'trade.result', 1);
    assert.equal(trader.last('trade.result')?.outcome, 'bought');

    // Safe zone kill must NOT drop cargo
    const safeDrop = await job.onPlayerKill(thief1, trader);
    assert.equal(safeDrop, false);

    // Move Trader + both Thieves OUTSIDE Jangan safe box
    trader.char.x = 12000; trader.char.z = 5000;
    thief1.char.x = 12002; thief1.char.z = 5000;
    thief2.char.x = 12002; thief2.char.z = 5000;
    trader.clear(); thief1.clear(); thief2.clear();

    const drop = await job.onPlayerKill(thief1, trader);
    assert.ok(drop && drop.dropId, 'Trader cargo must drop outside safe zone');
    createdDrops.push(drop.dropId);
    assert.equal(trader.last('trade.result')?.outcome, 'transport_lost');
    assert.equal(job.getCargo(T_CID).length, 0);

    // Two Thieves click pick simultaneously!
    thief1.clear(); thief2.clear();
    job.mesaj(thief1, 'trade.pick', { id: drop.dropId });
    job.mesaj(thief2, 'trade.pick', { id: drop.dropId });
    await delay(300);
    const winners = [thief1, thief2].filter((w) => w.last('trade.result')?.outcome === 'stolen');
    const losers = [thief1, thief2].filter((w) => w.last('trade.result')?.outcome === 'refused');
    assert.equal(winners.length, 1, 'EXACTLY ONE thief wins the drop');
    assert.equal(losers.length, 1, 'Second thief must be refused');

    const winner = winners[0];
    // Thief sells stolen good at Thief Village (13679.01, 1336.14) -> 0.75x = 750,000
    winner.zoneId = 'thief_village'; winner.char.x = 13679.01; winner.char.z = 1336.14;
    winner.clear();
    job.mesaj(winner, 'trade.shop', { npc: 'thief_buy' });
    assert.equal(winner.last('trade.shop')?.npc, 'thief_buy');
    job.mesaj(winner, 'trade.deliver', { npc: 'thief_buy' });
    job.mesaj(winner, 'trade.deliver', { npc: 'thief_buy' }); // duplicate attempt
    await waitFrames(winner, 'trade.result', 2);
    const wSold = winner.all('trade.result').filter((r) => r.outcome === 'stolen_sold');
    assert.equal(wSold.length, 1);
    assert.equal(wSold[0].payout, 750_000);
  });

  await test('Hunter Kills Thief with Stolen Goods -> Owner Recovery Window + 15% Bounty', async () => {
    // Trader buys 1x Blue Celadon Vase & Thief1 steals it outside town
    trader.zoneId = 'jangan_province'; trader.char.x = 9768.05; trader.char.z = 1512.03;
    trader.clear();
    job.mesaj(trader, 'trade.buy', { id: 'trade_ch_03', qty: 1, npc: 'jangan_special' });
    await waitFrames(trader, 'trade.result', 1);

    trader.char.x = 12000; trader.char.z = 5000;
    thief1.zoneId = 'jangan_province'; thief1.char.x = 12002; thief1.char.z = 5000;
    thief2.zoneId = 'jangan_province'; thief2.char.x = 12002; thief2.char.z = 5000;
    hunter.zoneId = 'jangan_province'; hunter.char.x = 12003; hunter.char.z = 5000;

    const drop1 = await job.onPlayerKill(thief1, trader);
    thief1.clear();
    job.mesaj(thief1, 'trade.pick', { id: drop1.dropId });
    await waitFrames(thief1, 'trade.result', 1);
    assert.equal(thief1.last('trade.result')?.outcome, 'stolen');

    // Hunter kills Thief1 -> bounty 15% of 1M = 150,000 + ownerOnly recovery drop!
    const hBefore = hunter.char.gold;
    hunter.clear(); thief1.clear();
    const ok = await job.onPlayerKill(hunter, thief1);
    assert.equal(ok, true);
    assert.equal(hunter.char.gold, hBefore + 150_000);
    assert.equal(hunter.last('trade.share')?.bounty, true);

    const drop2Id = thief1.last('trade.result')?.dropId;
    assert.ok(drop2Id);

    // Another thief cannot steal during ownerOnly recovery window
    thief2.clear();
    job.mesaj(thief2, 'trade.pick', { id: drop2Id });
    await waitFrames(thief2, 'trade.result', 1);
    assert.equal(thief2.last('trade.result')?.why, 'owner_only');

    // Original Trader recovers cargo cleanly!
    trader.clear();
    job.mesaj(trader, 'trade.pick', { id: drop2Id });
    await waitFrames(trader, 'trade.result', 1);
    assert.equal(trader.last('trade.result')?.outcome, 'recovered');
    assert.equal(job.getCargo(T_CID).length, 1);
    assert.equal(job.getCargo(T_CID)[0].isStolen, false);
  });

  console.log(`\nALL_P41_SQL_TESTS_PASS (${passed}/8 groups)`);
} finally {
  await cleanup();
  await pool.close();
  console.log('CLEANUP_SYNTHETIC_ROWS_OK');
}
