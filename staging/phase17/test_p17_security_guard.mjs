/**
 * Automated unit tests for Phase 17 staging security guard (isolated from production).
 */
import assert from 'node:assert/strict';
import { createP17SecurityGuard } from './p17_security_guard.mjs';

let now = 1_000_000;
const g = createP17SecurityGuard({
  nowFn: () => now,
  maxSessionsPerAccount: 1,
  maxSessionsPerIp: 2,
});

// 1. Action cooldowns
assert.equal(g.checkCooldown(3, 'stallOpen').ok, true);
const cdHit = g.checkCooldown(3, 'stallOpen');
assert.equal(cdHit.ok, false);
assert.equal(cdHit.reason, 'ERR_COOLDOWN');
assert.equal(cdHit.retryAfterMs, 5000);
now += 5000;
assert.equal(g.checkCooldown(3, 'stallOpen').ok, true);

// 2. Attack/skill min-interval spam check
assert.equal(g.checkCooldown(3, 'attackMinMs').ok, true);
assert.equal(g.checkCooldown(3, 'attackMinMs').ok, false);
now += 300;
assert.equal(g.checkCooldown(3, 'attackMinMs').ok, true);

// 3. Flood guard (soft vs hard)
let lvl = 'ok';
for (let i = 0; i < 45; i++) assert.equal(g.checkFlood('sess1').level, 'ok');
lvl = g.checkFlood('sess1').level;
assert.equal(lvl, 'soft');
for (let i = 0; i < 74; i++) g.checkFlood('sess1');
assert.equal(g.checkFlood('sess1').level, 'hard');
now += 5001;
assert.equal(g.checkFlood('sess1').level, 'ok');

// 4. Movement & teleport anomaly detector + teleport grace
assert.equal(g.validateMoveDelta(3, 100, 100).ok, true);
now += 500; // 0.5s -> maxAllowed = 18*0.5*1.35 + 4 = 16.15U
assert.equal(g.validateMoveDelta(3, 110, 100).ok, true);
const snap = g.validateMoveDelta(3, 250, 100);
assert.equal(snap.ok, false);
assert.equal(snap.reason, 'ERR_SPEED_ANOMALY');
assert.equal(g.validateMoveDelta(3, NaN, 0).ok, false);
g.grantTeleportGrace(3, 1000, 1000, 2000);
assert.equal(g.validateMoveDelta(3, 1002, 1001).ok, true);

// 5. Economy concurrency / town-drop guard
assert.equal(g.validateEconomyState({ dead: true }, 'sell').ok, false);
assert.equal(g.validateEconomyState({ dead: false }, 'drop', { inTown: true }).reason, 'ERR_TOWN_DROP_DISABLED');
assert.equal(g.validateEconomyState({ dead: false }, 'drop', { inTown: true, allowTownDrop: true }).ok, true);
assert.equal(g.validateEconomyState({ dead: false, ticaretAktif: true }, 'stallOpen').detail, 'trade_active');
assert.equal(g.validateEconomyState({ dead: false, tezgahAcik: true }, 'exchangeReq').detail, 'stall_open');
assert.equal(g.validateEconomyState({ dead: false }, 'sell').ok, true);

// 6. Session caps (Android-safe IP + account limit)
assert.equal(g.registerSession('s1', 'acc1', 'ipA').ok, true);
assert.equal(g.registerSession('s2', 'acc1', 'ipA').reason, 'ERR_ACCOUNT_LIMIT');
assert.equal(g.registerSession('s3', 'acc2', 'ipA').ok, true);
assert.equal(g.registerSession('s4', 'acc3', 'ipA').reason, 'ERR_IP_LIMIT');
g.releaseSession('s1', 'acc1', 'ipA');
assert.equal(g.registerSession('s4', 'acc3', 'ipA').ok, true);

// 7. Control-char text sanitization
assert.equal(g.sanitizeText('  Hi\x00\x07\nWorld  ', 20), 'HiWorld');

console.log('ALL_PHASE17_STAGING_SECURITY_GUARD_TESTS_PASS');
