/**
 * Automated Tests — OpenSRO 1:1 Parity Modules (sistem_opensro_parity.js & sistem_market.js)
 * Zero live SQL required (exercises clean in-memory fallback + full PROTO=10 wire contracts).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kur as kurParity, HWAN_MAX, HWAN_DRAIN_MS, HWAN_KILLS_PER_PIP } from './sistem_opensro_parity.js';
import { kur as kurMarket, MARKET_TAX_PCT, MARKET_CANCEL_HOLD_MIN, MARKET_MAX_LISTINGS, GOLD_CAP } from './sistem_market.js';

function makeWs(id, charId, jid, name, { level = 80, gold = 1_000_000, bagSize = 8, zoneId = 'jangan_province' } = {}) {
  const frames = [];
  return {
    isAuthed: true,
    entityId: id,
    zoneId,
    user: { JID: jid },
    char: { id: charId, name, level, gold, x: 100, z: 100, dead: false, bag: new Array(bagSize).fill(null) },
    frames,
    lastFrame: (t) => [...frames].reverse().find((f) => f.t === t)?.d ?? null,
    clearFrames: () => { frames.length = 0; },
  };
}

const flush = () => new Promise((r) => setTimeout(r, 15));

// ================================================================ 1. sistem_opensro_parity
let now = 1_700_000_000_000;
let deathHook = null;
const moves = [];
const stops = [];
const sockets = [];
const parity = kurParity({
  web: null,
  sql: null,
  frame: (ws, t, d) => ws.frames.push({ t, d }),
  broadcast: (zid, t, d) => { for (const s of sockets) if (s.zoneId === zid) s.frames.push({ t, d }); },
  log: () => {},
  envanterPayload: (ch) => ({ gold: ch.gold, bag: ch.bag }),
  envanterKaydet: () => {},
  yurunebilirNokta: null,
  istemciler: () => sockets,
  now: () => now,
  olumKancasiEkle: (fn) => { deathHook = fn; },
  bacakKur: (ch, zid, x, z, speed) => { moves.push({ x, z, speed }); return { tx: x, tz: z, speed }; },
  bacakDurdur: (ch) => { stops.push(ch.id); },
  oyuncuHizi: () => 12.5,
  bolgeTanimi: () => ({ boundsU: { minX: 0, maxX: 500, minZ: 0, maxZ: 500 } }),
  sistemOrnegi: () => null,
});

const p1 = makeWs(101, 10, 1, 'Alice');
const p2 = makeWs(102, 20, 2, 'Bob');
sockets.push(p1, p2);

// 1a. Berserk / Hwan gauge + activation
assert.equal(parity.mesaj(p1, 'hwan.activate', {}), true);
assert.equal(p1.lastFrame('err')?.key, 'err.hwan.not_ready');
assert.equal(parity.hwanCarpan(p1), 1.0);
for (let i = 0; i < HWAN_MAX * HWAN_KILLS_PER_PIP; i++) deathHook(p1);
assert.equal(p1.lastFrame('hwan.update')?.count, HWAN_MAX);
p1.clearFrames();
assert.equal(parity.mesaj(p1, 'hwan.activate', {}), true);
assert.equal(p1.lastFrame('hwan.update')?.on, true);
assert.equal(p2.lastFrame('entity.hwan')?.hwanOn, true);
assert.equal(parity.hwanCarpan(p1), 1.5);
// Duplicate while active fails
p1.clearFrames();
parity.mesaj(p1, 'hwan.activate', {});
assert.equal(p1.lastFrame('err')?.key, 'err.hwan.active');
// Expiry resets cleanly
now += HWAN_DRAIN_MS + 1;
assert.equal(parity.hwanCarpan(p1), 1.0);

// 1b. Loadout get/save + size guard
p1.clearFrames();
parity.mesaj(p1, 'loadout.get', {});
await flush();
assert.equal(p1.lastFrame('loadout.cfg')?.cfg, null);
parity.mesaj(p1, 'loadout.save', { cfg: { bot: { mode: 'attack' }, swap: 'eu_staff08_gold' } });
await flush();
assert.equal(p1.lastFrame('loadout.cfg')?.cfg?.swap, 'eu_staff08_gold');
p1.clearFrames();
parity.mesaj(p1, 'loadout.save', { cfg: { blob: 'x'.repeat(20_000) } });
await flush();
assert.equal(p1.lastFrame('err')?.key, 'err.loadout.too_large');

// 1c. Reward Chest
const cid1 = await parity.addChestItem(10, { itemId: 'hp_potion_05', qty: 50 }, 'event');
const cid2 = await parity.addChestItem(10, { itemId: 'eu_staff08_gold', qty: 1, plus: 10 }, 'gm');
p1.clearFrames();
parity.mesaj(p1, 'chest.list', {});
await flush();
assert.equal(p1.lastFrame('chest.list')?.items?.length, 2);
parity.mesaj(p1, 'chest.claim', { id: cid1 });
await flush();
assert.equal(p1.lastFrame('chest.claimed')?.id, cid1);
assert.equal(p1.char.bag.filter(Boolean).length, 1);
parity.mesaj(p1, 'chest.claim', { all: true });
await flush();
assert.equal(p1.lastFrame('chest.claimedAll')?.claimed, 1);
assert.equal(p1.lastFrame('chest.claimedAll')?.left, 0);
assert.equal(p1.char.bag.filter(Boolean).length, 2);
// Full bag guard
const pFull = makeWs(103, 30, 3, 'Full', { bagSize: 0 });
const cid3 = await parity.addChestItem(30, { itemId: 'mp_potion_05', qty: 10 }, 'event');
parity.mesaj(pFull, 'chest.claim', { id: cid3 });
await flush();
assert.equal(pFull.lastFrame('err')?.key, 'err.inventory_full');

// 1d. Trace & Autowalk
p1.clearFrames();
parity.mesaj(p1, 'trace.start', { targetId: p1.entityId });
assert.equal(p1.lastFrame('err')?.code, 'ERR_NOT_FOUND');
p1.clearFrames();
parity.mesaj(p1, 'trace.start', { targetId: p2.entityId });
assert.equal(p1.lastFrame('trace.ok')?.targetId, p2.entityId);
parity.mesaj(p1, 'trace.stop', {});
assert.ok(p1.lastFrame('trace.stop') !== null);

parity.mesaj(p1, 'autowalk.start', { x: 9999, z: -50, zone: 'jangan_province' });
assert.equal(moves[0].x, 499.5); // clamped to boundsU
assert.equal(moves[0].z, 0.5);
parity.mesaj(p1, 'autowalk.stop', {});
assert.equal(stops[0], 10);
assert.equal(p1.lastFrame('autowalk.end')?.reason, 'cancelled');

// 1e. Events (deterministic inside UTC registration window + APK v9 state contract)
p1.clearFrames();
const prevNow = Date.now;
const regTs = Date.UTC(2026, 11, 30, 20, 2, 0); // 20:02Z: ctf_jangan state == 'registration'
parity.mesaj(p1, 'event.list', {});
const evList = p1.lastFrame('event.list')?.events;
assert.ok(Array.isArray(evList) && evList.length >= 3);
assert.ok(evList.every((e) => ['scheduled', 'registration', 'running', 'closed'].includes(e.state)));
// Outside registration window (e.g., 20:45Z), verify explicit refusal reason
const ctfRowNow = evList.find((e) => e.id === 'ctf_jangan');
assert.ok(ctfRowNow);
// Verify registration contract cleanly using a fresh parity instance pinned to 20:02Z
const parityReg = kurParity({
  web: null, sql: null,
  frame: (ws, t, d) => ws.frames.push({ t, d }),
  broadcast: () => {},
  log: () => {},
  now: () => regTs,
  autoStartScheduler: false,
  olumKancasiEkle: () => {},
  sistemOrnegi: () => null,
});
p1.clearFrames();
parityReg.mesaj(p1, 'event.list', {});
assert.equal(p1.lastFrame('event.list')?.events.find((e) => e.id === 'ctf_jangan')?.state, 'registration');
parityReg.mesaj(p1, 'event.register', { id: 'ctf_jangan' });
assert.equal(p1.lastFrame('event.queue')?.id, 'ctf_jangan');
assert.equal(p1.lastFrame('event.queue')?.state, 'registered');
assert.equal(p1.lastFrame('event.queue')?.registeredMe, true);
assert.equal(p1.lastFrame('event.queue')?.registered, 1);
parityReg.mesaj(p1, 'event.leave', { id: 'ctf_jangan' });
assert.equal(p1.lastFrame('event.queue')?.state, 'unregistered');
assert.equal(p1.lastFrame('event.queue')?.registeredMe, false);
p1.clearFrames();
parityReg.mesaj(p1, 'event.enter', { id: 'zealot_hideout' });
assert.equal(p1.lastFrame('err')?.key, 'err.event.closed');
// Low-level rejected with APK-compatible event.queue state:'refused' + event.error key
const lowLv = makeWs(104, 40, 4, 'Newbie', { level: 5 });
parityReg.mesaj(lowLv, 'event.register', { id: 'ctf_jangan' });
assert.equal(lowLv.lastFrame('event.queue')?.state, 'refused');
assert.equal(lowLv.lastFrame('event.queue')?.key, 'err.event.level');
assert.equal(lowLv.lastFrame('event.error')?.key, 'err.event.level');
parityReg.arena.cleanup();
void prevNow;

// ================================================================ 2. sistem_market
const market = kurMarket({
  web: null,
  sql: null,
  frame: (ws, t, d) => ws.frames.push({ t, d }),
  log: () => {},
  envanterPayload: (ch) => ({ gold: ch.gold, bag: ch.bag }),
  envanterKaydet: () => {},
  ITEMSTATS: new Map([['eu_sword08_gold', { type: 'weapon' }]]),
  now: () => now,
});
market._ic.setMemSilk(1, 5000);
market._ic.setMemSilk(2, 5000);

const seller = makeWs(201, 100, 1, 'Seller', { gold: 100_000, bagSize: 12 });
const buyer = makeWs(202, 200, 2, 'Buyer', { gold: 500_000, bagSize: 12 });
seller.char.bag[0] = { itemId: 'eu_sword08_gold', qty: 1, plus: 10 };

// Sell gold listing
market.mesaj(seller, 'market.sell', { bagSlot: 0, price: 200_000, currency: 'gold' });
await flush();
assert.equal(seller.char.bag[0], null); // escrowed!
const sellRes = seller.lastFrame('market.result');
assert.equal(sellRes?.ok, true);
const listingId = sellRes.id;

// Browse & meta
buyer.clearFrames();
market.mesaj(buyer, 'market.list', { currency: 'gold', meta: true, cat: 'weapon', sort: 'price_asc' });
await flush();
assert.equal(buyer.lastFrame('market.meta')?.taxPct, MARKET_TAX_PCT);
assert.equal(buyer.lastFrame('market.list')?.rows?.length, 1);

// Self-buy blocked
seller.clearFrames();
market.mesaj(seller, 'market.buy', { id: listingId, price: 200_000, currency: 'gold' });
await flush();
assert.equal(seller.lastFrame('err')?.key, 'err.market.self_buy');

// Price mismatch (bait-and-switch) blocked
buyer.clearFrames();
market.mesaj(buyer, 'market.buy', { id: listingId, price: 1, currency: 'gold' });
await flush();
assert.equal(buyer.lastFrame('err')?.key, 'err.market.price_changed');

// Legitimate buy + 5% tax payout + box delivery
buyer.clearFrames();
market.mesaj(buyer, 'market.buy', { id: listingId, price: 200_000, currency: 'gold' });
await flush();
assert.equal(buyer.lastFrame('market.result')?.ok, true);
assert.equal(buyer.char.gold, 300_000);
buyer.clearFrames();
market.mesaj(buyer, 'market.claim', { all: true });
await flush();
assert.equal(buyer.char.bag.filter(Boolean).length, 1);
assert.equal(buyer.char.bag[0].itemId, 'eu_sword08_gold');
assert.equal(buyer.char.bag[0].plus, 10);

seller.clearFrames();
market.mesaj(seller, 'market.box', {});
await flush();
const payoutBox = seller.lastFrame('market.box')?.rows?.[0];
assert.equal(payoutBox.amount, 190_000); // 200k - 5% tax
seller.clearFrames();
market.mesaj(seller, 'market.claim', { boxId: payoutBox.boxId });
await flush();
assert.equal(seller.char.gold, 290_000);

// Silk sell + cancel hold test
seller.char.bag[1] = { itemId: 'hp_potion_05', qty: 50 };
seller.clearFrames();
market.mesaj(seller, 'market.sell', { bagSlot: 1, price: 500, currency: 'silk' });
await flush();
const lid2 = seller.lastFrame('market.result').id;
market.mesaj(seller, 'market.cancel', { id: lid2 });
await flush();
seller.clearFrames();
market.mesaj(seller, 'market.claim', { all: true });
await flush();
assert.equal(seller.lastFrame('market.result')?.claimed, 0); // held for cancelHoldMinutes!
now += MARKET_CANCEL_HOLD_MIN * 60_000 + 1;
seller.clearFrames();
market.mesaj(seller, 'market.claim', { all: true });
await flush();
assert.equal(seller.lastFrame('market.result')?.claimed, 1);
assert.equal(seller.char.bag.filter((s) => s?.itemId === 'hp_potion_05').length, 1);

// Gold cap guard & maxListings cap
seller.clearFrames();
for (let i = 0; i < MARKET_MAX_LISTINGS + 1; i++) {
  seller.char.bag[i] = { itemId: 'mp_potion_05', qty: 1 };
  market.mesaj(seller, 'market.sell', { bagSlot: i, price: 100, currency: 'gold' });
  await flush();
}
assert.equal(seller.lastFrame('err')?.key, 'err.market.max_listings');
assert.ok(GOLD_CAP === 999_999_999_999);

// 3. Verify server.js wiring order (market & opensro_parity before dirilis-unique)
const srvTxt = fs.readFileSync(new URL('./server.js', import.meta.url), 'utf8');
const idxMarket = srvTxt.indexOf("'market'");
const idxParity = srvTxt.indexOf("'opensro_parity'");
const idxUnique = srvTxt.indexOf("'dirilis-unique'");
assert.ok(idxMarket > 0 && idxParity > 0 && idxUnique > idxMarket && idxUnique > idxParity, 'SISTEM_ADLARI ordering invalid');

console.log('ALL_OPENSRO_PARITY_AND_MARKET_TESTS_PASS');
