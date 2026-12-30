/**
 * Phase 17 — Isolated Staging Security & Anti-Exploit Guard (NOT deployed to prod).
 * Rebuilds STFilter 2.6.5 policy concepts cleanly for Node.js + PROTO=10 AND adds
 * authoritative movement/attack-rate checks that STFilter 2.6.5 itself did not have.
 *
 * ZERO Joymax binary opcodes, ZERO Windows Firewall/WMI dependencies.
 */

export const DEFAULT_COOLDOWNS_MS = Object.freeze({
  stallOpen: 5_000,
  exchangeReq: 3_000,
  globalChat: 10_000,
  guildReq: 5_000,
  unionReq: 5_000,
  zerk: 2_000,
  reverseScroll: 5_000,
  logoutCancel: 1_000,
  attackMinMs: 250,
  skillMinMs: 180,
});

export const DEFAULT_FLOOD_POLICY = Object.freeze({
  windowMs: 5_000,
  softMax: 45,
  hardMax: 120,
});

export function createP17SecurityGuard({
  cooldowns = DEFAULT_COOLDOWNS_MS,
  flood = DEFAULT_FLOOD_POLICY,
  maxSessionsPerAccount = 1,
  maxSessionsPerIp = 4,
  nowFn = () => Date.now(),
  maxEntries = 10_000,
} = {}) {
  const actionStamp = new Map();     // `${charId}:${action}` -> lastOkMs
  const floodBuckets = new Map();    // sessionKey -> number[]
  const moveState = new Map();       // charId -> { x, z, atMs, graceUntilMs }
  const ipSessions = new Map();      // ip -> Set(sessionId)
  const accSessions = new Map();     // accountKey -> Set(sessionId)

  function pruneOld(map, limit) {
    if (map.size <= limit) return;
    const drop = Math.max(1, map.size - limit);
    let i = 0;
    for (const k of map.keys()) {
      map.delete(k);
      if (++i >= drop) break;
    }
  }

  /** STFilter-style action cooldown (STALL_DELAY, EXCHANGE_REQ_DELAY, GLOBAL_CHAT_DELAY, ...). */
  function checkCooldown(charId, action) {
    const cd = Number(cooldowns[action] ?? 0);
    if (!Number.isFinite(cd) || cd <= 0) return { ok: true, retryAfterMs: 0 };
    const key = `${charId}:${action}`;
    const now = nowFn();
    const prev = actionStamp.get(key) ?? 0;
    const rem = prev + cd - now;
    if (rem > 0) return { ok: false, reason: 'ERR_COOLDOWN', action, retryAfterMs: rem };
    actionStamp.set(key, now);
    pruneOld(actionStamp, maxEntries);
    return { ok: true, retryAfterMs: 0 };
  }

  /** Sliding-window packet flood guard (soft ERR_RATE vs hard kick). */
  function checkFlood(sessionKey) {
    const now = nowFn();
    let arr = floodBuckets.get(sessionKey);
    if (!arr) { arr = []; floodBuckets.set(sessionKey, arr); }
    const cutoff = now - flood.windowMs;
    while (arr.length && arr[0] <= cutoff) arr.shift();
    arr.push(now);
    pruneOld(floodBuckets, maxEntries);
    if (arr.length > flood.hardMax) return { ok: false, level: 'hard', count: arr.length };
    if (arr.length > flood.softMax) return { ok: false, level: 'soft', count: arr.length };
    return { ok: true, level: 'ok', count: arr.length };
  }

  /** Server-side teleport grace window (after legitimate gate/return/respawn). */
  function grantTeleportGrace(charId, x, z, durationMs = 2_000) {
    const now = nowFn();
    moveState.set(String(charId), { x: Number(x), z: Number(z), atMs: now, graceUntilMs: now + durationMs });
    pruneOld(moveState, maxEntries);
  }

  /**
   * Authoritative displacement speed check (beyond STFilter 2.6.5, which delegated
   * physics to SR_GameServer.exe).
   */
  function validateMoveDelta(charId, x, z, maxSpeedU = 18.0, tolerance = 1.35, slackU = 4.0) {
    const k = String(charId);
    const nx = Number(x), nz = Number(z);
    if (!Number.isFinite(nx) || !Number.isFinite(nz)) {
      return { ok: false, reason: 'ERR_VALIDATION', detail: 'non_finite_coords' };
    }
    const now = nowFn();
    const prev = moveState.get(k);
    if (!prev || now <= prev.graceUntilMs) {
      moveState.set(k, { x: nx, z: nz, atMs: now, graceUntilMs: prev?.graceUntilMs ?? 0 });
      pruneOld(moveState, maxEntries);
      return { ok: true, dist: 0, maxAllowed: Infinity, graced: Boolean(prev) };
    }
    const dtSec = Math.max(0.05, (now - prev.atMs) / 1000);
    const dist = Math.hypot(nx - prev.x, nz - prev.z);
    const maxAllowed = maxSpeedU * dtSec * tolerance + slackU;
    if (dist > maxAllowed) {
      return { ok: false, reason: 'ERR_SPEED_ANOMALY', dist, maxAllowed, dtSec };
    }
    moveState.set(k, { x: nx, z: nz, atMs: now, graceUntilMs: 0 });
    return { ok: true, dist, maxAllowed, graced: false };
  }

  /** Prevents concurrent-state item/gold dupe races across trade/stall/dead/town-drop. */
  function validateEconomyState(ch, action, { inTown = false, allowTownDrop = false } = {}) {
    if (!ch || ch.dead) return { ok: false, reason: 'ERR_DEAD' };
    if (action === 'drop' && inTown && !allowTownDrop) {
      return { ok: false, reason: 'ERR_TOWN_DROP_DISABLED' };
    }
    if (ch.ticaretAktif && (action === 'stallOpen' || action === 'drop' || action === 'sell' || action === 'move')) {
      return { ok: false, reason: 'ERR_BUSY', detail: 'trade_active' };
    }
    if (ch.tezgahAcik && (action === 'exchangeReq' || action === 'drop' || action === 'sell')) {
      return { ok: false, reason: 'ERR_BUSY', detail: 'stall_open' };
    }
    return { ok: true };
  }

  /** Android-safe account/IP session cap (replaces Windows-only WMI HardwareID.cs). */
  function registerSession(sessionId, accountKey, ip) {
    const sid = String(sessionId);
    const ak = String(accountKey);
    const ipk = String(ip || 'unknown');
    const aSet = accSessions.get(ak) ?? new Set();
    const iSet = ipSessions.get(ipk) ?? new Set();
    if (!aSet.has(sid) && aSet.size >= maxSessionsPerAccount) {
      return { ok: false, reason: 'ERR_ACCOUNT_LIMIT', active: aSet.size };
    }
    if (!iSet.has(sid) && iSet.size >= maxSessionsPerIp) {
      return { ok: false, reason: 'ERR_IP_LIMIT', active: iSet.size };
    }
    aSet.add(sid); accSessions.set(ak, aSet);
    iSet.add(sid); ipSessions.set(ipk, iSet);
    return { ok: true };
  }

  function releaseSession(sessionId, accountKey, ip) {
    const sid = String(sessionId);
    const aSet = accSessions.get(String(accountKey));
    if (aSet) { aSet.delete(sid); if (!aSet.size) accSessions.delete(String(accountKey)); }
    const iSet = ipSessions.get(String(ip || 'unknown'));
    if (iSet) { iSet.delete(sid); if (!iSet.size) ipSessions.delete(String(ip || 'unknown')); }
  }

  /** Defensive text sanitizer (in addition to parameterized SQL — never replaces SQL params). */
  function sanitizeText(s, maxLen = 160) {
    return String(s ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  }

  return {
    checkCooldown,
    checkFlood,
    grantTeleportGrace,
    validateMoveDelta,
    validateEconomyState,
    registerSession,
    releaseSession,
    sanitizeText,
  };
}
