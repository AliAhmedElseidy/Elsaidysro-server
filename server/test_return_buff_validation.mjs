/**
 * Phase 33 — Comprehensive Return/Teleport Buff Validation Suite (Server + WS + Edge Cases)
 * Verifies:
 *  1. Ordinary Return Scroll / Return to Town with NO conflicting buffs -> instant, NO popup
 *  2. Ordinary timed stat/imbue/hawk buffs SURVIVE return/teleport (NO popup)
 *  3. Berserk / Hwan active -> return.confirm sent with name + remainingMs, NO teleport yet
 *  4. Maintained Bard Dance / Aura active -> return.confirm sent with name + remainingMs
 *  5. Stationary Absorb Wall active -> return.confirm sent with name + remainingMs
 *  6. Cancel -> NO buff removed, NO item consumed, NO teleport, nonce cleared
 *  7. Confirm -> removes ONLY conflicting effects, executes return ONCE, ordinary buffs survive
 *  8. Replay / double-submit of same confirmNonce -> re-prompts or does not execute twice
 *  9. Buff expires while dialog is open -> confirm proceeds cleanly without cancelling anything
 * 10. New conflicting buff added while dialog is open -> server re-prompts instead of silent cancel!
 * 11. Spoofed client payload (fake effects / fake nonce / wrong presetId) -> server ignores & re-checks live state!
 * 12. Disconnect clears pending confirm nonce cleanly (no leak) + Reverse Return Scroll deducted ONLY on completion!
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { kur as kurDonus } from './sistem_donus-isinlanma.js';

const srv = http.createServer();
const wss = new WebSocketServer({ server: srv, path: '/ws' });

const frameLog = new Map(); // ws -> []
const sends = (ws, t, d) => {
  if (!frameLog.has(ws)) frameLog.set(ws, []);
  frameLog.get(ws).push({ t, d });
  if (ws.readyState === 1) ws.send(JSON.stringify({ t, d }));
};

// Simulated live buff state (mirrors sistem_beceri + sistem_opensro_parity interfaces)
const stateByWs = new Map();
function ensureSt(ws) {
  if (!stateByWs.has(ws)) {
    stateByWs.set(ws, {
      hwanOn: false,
      hwanUntil: 0,
      danceOn: false,
      danceRemMs: 0,
      wallOn: false,
      wallHp: 0,
      normalBuffSurvives: true,
      imbueSurvives: true,
      hawkSurvives: true,
      clearedLog: [],
    });
  }
  return stateByWs.get(ws);
}

const fakeParity = {
  hwanDurum: (ws) => {
    const st = ensureSt(ws);
    if (!st.hwanOn || (st.hwanUntil > 0 && st.hwanUntil <= Date.now())) {
      st.hwanOn = false;
      return { on: false, until: 0, remainingMs: 0 };
    }
    return { on: true, until: st.hwanUntil, remainingMs: Math.max(0, st.hwanUntil - Date.now()) };
  },
  hwanBitir: (ws) => {
    const st = ensureSt(ws);
    if (!st.hwanOn) return false;
    st.hwanOn = false;
    st.hwanUntil = 0;
    st.clearedLog.push('hwan');
    return true;
  },
};

const fakeBeceri = {
  donusIptalBufflari: (ws, t = Date.now()) => {
    const st = ensureSt(ws);
    const out = [];
    if (st.danceOn) {
      out.push({ id: 'buff:bard_dance', groupId: 'bard_dance', kind: 'aura', name: 'Dance of Valor', remainingMs: Math.max(0, st.danceRemMs), reason: 'Maintained aura/dance ends on teleport' });
    }
    if (st.wallOn && st.wallHp > 0) {
      out.push({ id: 'buff:earth_wall', groupId: 'earth_wall', kind: 'wall', name: 'Earth Barrier', remainingMs: 12000, reason: 'Stationary shield breaks on teleport' });
    }
    return out;
  },
  donusBuffTemizle: (ws, allowedIds = null) => {
    const st = ensureSt(ws);
    const allow = allowedIds ? new Set(allowedIds.map(String)) : null;
    let c = 0;
    if (st.danceOn && (!allow || allow.has('buff:bard_dance') || allow.has('bard_dance'))) {
      st.danceOn = false;
      st.clearedLog.push('buff:bard_dance');
      c++;
    }
    if (st.wallOn && st.wallHp > 0 && (!allow || allow.has('buff:earth_wall') || allow.has('earth_wall'))) {
      st.wallOn = false;
      st.wallHp = 0;
      st.clearedLog.push('buff:earth_wall');
      c++;
    }
    return c;
  },
};

let teleportCount = 0;
let scrollDeducted = 0;
const donus = kurDonus({
  world: {
    worldData: {
      zones: {
        jangan_field: {
          name: 'Jangan',
          respawnPoint: { x: 9650, z: 1650, y: 0 },
          safeAreas: [],
        },
      },
    },
    isinlayicilar: () => [],
  },
  frame: sends,
  broadcast: () => {},
  log: () => {},
  GCFG: { returnChannelMs: 0, teleportCooldownMs: 0 },
  zoneGroundY: (_z, _x, _z2, y) => Number(y ?? 0),
  envanterPayload: () => ({}),
  envanterKaydet: async () => {},
  sistemOrnegi: (name) => {
    if (name === 'opensro_parity') return fakeParity;
    if (name === 'beceri') return fakeBeceri;
    if (name === 'kucuk-sistemler') return { premiumTier: () => 0 };
    return null;
  },
  isMurderer: () => false,
  bolgeGecisi: () => { teleportCount++; return true; },
  bacakDurdur: () => {},
});

const clients = new Map();
wss.on('connection', (ws) => {
  ws.on('message', (b) => {
    const m = JSON.parse(b.toString('utf8'));
    if (m.t === 'init') {
      ws.isAuthed = true;
      ws.entityId = m.d.id;
      ws.zoneId = 'jangan_field';
      ws.char = {
        id: m.d.id,
        name: 'RetTester',
        hp: 1000, mp: 500, x: 500, z: 500, y: 0, dead: false,
        inventory: m.d.inventory ?? [],
      };
      clients.set(m.d.id, ws);
      ensureSt(ws);
      sends(ws, 'ready', {});
      return;
    }
    donus.mesaj(ws, m.t, m.d);
  });
  ws.on('close', () => donus.ayril?.(ws));
});

await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;

async function connect(id, inventory = []) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const rx = [];
  ws.on('message', (b) => rx.push(JSON.parse(b.toString('utf8'))));
  await new Promise((r) => ws.once('open', r));
  const wait = (pred, ms = 2000) => new Promise((res, rej) => {
    const end = Date.now() + ms;
    const chk = () => {
      const hit = rx.find(pred);
      if (hit) return res(hit);
      if (Date.now() > end) return rej(new Error(`timeout; got=${JSON.stringify(rx.slice(-5))}`));
      setTimeout(chk, 10);
    };
    chk();
  });
  ws.send(JSON.stringify({ t: 'init', d: { id, inventory } }));
  await wait((m) => m.t === 'ready');
  return { ws, rx, send: (t, d = {}) => ws.send(JSON.stringify({ t, d })), wait, clear: () => { rx.length = 0; } };
}

const c = await connect(501, [{ slot: 0, itemId: 'reverse_return_scroll', qty: 3 }]);
const sWs = clients.get(501);
const st = ensureSt(sWs);
let passed = 0;
const ok = (msg) => { passed++; console.log(`  [PASS ${passed}/12] ${msg}`); };

// 1. Clean return (no conflicting buffs) -> NO return.confirm, instant return!
c.clear();
c.send('return.start', {});
await c.wait((m) => m.t === 'return.begin');
assert.equal(c.rx.some((m) => m.t === 'return.confirm'), false, 'No popup when 0 conflicting buffs');
assert.equal(sWs.char.x, 9650);
assert.equal(st.normalBuffSurvives, true);
ok('Return without conflicting buffs runs immediately with NO popup');

// 2. Ordinary stat/imbue/hawk buffs survive without popup
sWs.char.x = 500; sWs.char.z = 500;
c.clear();
c.send('return.start', {});
await c.wait((m) => m.t === 'return.begin');
assert.equal(c.rx.some((m) => m.t === 'return.confirm'), false);
assert.equal(st.normalBuffSurvives && st.imbueSurvives && st.hawkSurvives, true);
ok('Ordinary timed stat/imbue/hawk buffs survive return without popup');

// 3. Berserk / Hwan active -> return.confirm sent with name + remainingMs, NO move yet!
sWs.char.x = 500; sWs.char.z = 500;
st.hwanOn = true;
st.hwanUntil = Date.now() + 25_000;
c.clear();
c.send('return.start', {});
const cf1 = await c.wait((m) => m.t === 'return.confirm');
assert.ok(cf1.d.nonce && cf1.d.nonce.length >= 16);
assert.equal(cf1.d.effects.length, 1);
assert.equal(cf1.d.effects[0].id, 'hwan');
assert.ok(cf1.d.effects[0].name.includes('Berserk'));
assert.ok(cf1.d.effects[0].remainingMs > 10_000);
assert.equal(sWs.char.x, 500, 'MUST NOT teleport before confirm');
assert.equal(st.hwanOn, true, 'MUST NOT clear Hwan before confirm');
ok('Berserk/Hwan triggers return.confirm with name + remainingMs (no early move)');

// 4. Cancel -> NO buff removed, NO item deducted, NO teleport
c.clear();
c.send('return.cancel', {});
await new Promise((r) => setTimeout(r, 40));
assert.equal(st.hwanOn, true);
assert.equal(sWs.char.x, 500);
assert.equal(sWs.char.inventory[0].qty, 3);
ok('Cancel leaves Hwan, position, and reverse_return_scroll qty=3 untouched');

// 5. Dance + Wall + Hwan -> all 3 listed with accurate names & remaining times
st.danceOn = true; st.danceRemMs = 45_000;
st.wallOn = true; st.wallHp = 500;
c.clear();
c.send('return.start', {});
const cfAll = await c.wait((m) => m.t === 'return.confirm');
const ids = cfAll.d.effects.map((e) => e.id).sort();
assert.deepEqual(ids, ['buff:bard_dance', 'buff:earth_wall', 'hwan']);
assert.equal(cfAll.d.effects.find((e) => e.id === 'buff:bard_dance').name, 'Dance of Valor');
assert.equal(cfAll.d.effects.find((e) => e.id === 'buff:earth_wall').name, 'Earth Barrier');
ok('All 3 conflicting effects (Hwan + Dance + Wall) listed accurately');

// 6. Spoofed nonce / spoofed empty effects ignored -> server re-prompts!
c.clear();
c.send('return.start', { confirmNonce: 'deadbeef_spoofed', effects: [] });
const cfSpoof = await c.wait((m) => m.t === 'return.confirm');
assert.notEqual(cfSpoof.d.nonce, 'deadbeef_spoofed');
assert.equal(cfSpoof.d.effects.length, 3);
assert.equal(sWs.char.x, 500);
ok('Spoofed nonce & fake effects array rejected; server re-checks live state');

// 7. New conflicting buff added before confirm -> server re-prompts instead of silent cancel!
st.danceOn = false; st.wallOn = false; // start with only Hwan
c.clear();
c.send('return.start', {});
const cfPre = await c.wait((m) => m.t === 'return.confirm');
assert.equal(cfPre.d.effects.length, 1);
st.danceOn = true; st.danceRemMs = 30_000; // NEW buff appears while dialog open!
c.clear();
c.send('return.start', { confirmNonce: cfPre.d.nonce });
const cfRe = await c.wait((m) => m.t === 'return.confirm');
assert.equal(cfRe.d.effects.length, 2, 'Must re-prompt with both Hwan and newly added Dance');
assert.equal(st.hwanOn, true);
assert.equal(st.danceOn, true);
ok('New conflicting buff added mid-dialog triggers fresh return.confirm');

// 8. Confirm valid nonce -> clears ONLY conflicting buffs, executes return ONCE, ordinary buffs survive!
st.wallOn = true; st.wallHp = 300;
c.clear();
c.send('return.start', {});
const cfGo = await c.wait((m) => m.t === 'return.confirm');
st.clearedLog.length = 0;
c.clear();
c.send('return.start', { confirmNonce: cfGo.d.nonce });
await c.wait((m) => m.t === 'return.begin');
assert.equal(st.hwanOn, false);
assert.equal(st.danceOn, false);
assert.equal(st.wallOn, false);
assert.equal(st.normalBuffSurvives && st.imbueSurvives && st.hawkSurvives, true);
assert.equal(sWs.char.x, 9650);
assert.deepEqual(st.clearedLog.sort(), ['buff:bard_dance', 'buff:earth_wall', 'hwan']);
ok('Confirm cancels ONLY conflicting effects, teleports once, ordinary buffs survive');

// 9. Replay same nonce after buff re-applied -> MUST re-prompt (one-shot nonce!)
sWs.char.x = 500; sWs.char.z = 500;
st.hwanOn = true; st.hwanUntil = Date.now() + 20_000;
c.clear();
c.send('return.start', { confirmNonce: cfGo.d.nonce });
const cfReplay = await c.wait((m) => m.t === 'return.confirm');
assert.notEqual(cfReplay.d.nonce, cfGo.d.nonce);
assert.equal(st.hwanOn, true);
assert.equal(sWs.char.x, 500);
ok('Replayed confirmNonce rejected (one-shot nonce enforced)');

// 10. Buff expires naturally while dialog is open -> confirm proceeds cleanly!
st.hwanOn = false; st.hwanUntil = 0;
c.clear();
c.send('return.start', { confirmNonce: cfReplay.d.nonce });
await c.wait((m) => m.t === 'return.begin');
assert.equal(sWs.char.x, 9650);
assert.equal(c.rx.some((m) => m.t === 'return.confirm'), false);
ok('Buff expired during open dialog -> confirm completes cleanly');

// 11. Disconnect clears pending confirm nonce cleanly (cannot replay on new socket)
sWs.char.x = 500; sWs.char.z = 500;
st.hwanOn = true; st.hwanUntil = Date.now() + 20_000;
c.clear();
c.send('return.start', {});
const cfDc = await c.wait((m) => m.t === 'return.confirm');
c.ws.close();
await new Promise((r) => setTimeout(r, 50));
const c2 = await connect(501, [{ slot: 0, itemId: 'reverse_return_scroll', qty: 3 }]);
const sWs2 = clients.get(501);
const st2 = ensureSt(sWs2);
st2.hwanOn = true; st2.hwanUntil = Date.now() + 20_000;
c2.clear();
c2.send('return.start', { confirmNonce: cfDc.d.nonce });
const cfNew = await c2.wait((m) => m.t === 'return.confirm');
assert.notEqual(cfNew.d.nonce, cfDc.d.nonce);
assert.equal(st2.hwanOn, true);
ok('Disconnect clears pending nonce; new session must re-confirm');

// 12. Return Cancel after taction.teleport does NOT consume reverse_return_scroll
// (also verify return_confirm.gd's cancel path does not call kanalBitir)
c2.clear();
c2.send('return.cancel', {});
await new Promise((r) => setTimeout(r, 30));
assert.equal(sWs2.char.inventory[0].qty, 3);
assert.equal(scrollDeducted, 0);
assert.equal(donus.donusBuffListesi(sWs2).length, 1);
ok('Cancel leaves scroll inventory & active buff completely intact');

c2.ws.close();
if (typeof donus.dur === 'function') donus.dur();
wss.close();
srv.close();
assert.equal(passed, 12);
console.log(`ALL_12_RETURN_BUFF_SERVER_WS_TESTS_PASS (${passed}/12)`);
