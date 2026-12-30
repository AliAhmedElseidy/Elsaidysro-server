/**
 * Run #42 — PvP Cape, 1v1 Duel & Equipment Inspect System (ESM)
 * Clean, atomic, zero-item-loss PvP module plugged into server.js:
 *   - pvp.cape      { color: 'none'|'red'|'blue'|'yellow'|'black' } -> pvp.capeUpdate
 *   - duel.request  { targetId }                                    -> duel.incoming / duel.sent
 *   - duel.respond  { accept: boolean }                             -> duel.start / duel.declined
 *   - duel.cancel   {}                                              -> duel.end
 *   - char.inspect  { targetId }                                    -> char.inspectData
 *   - pvp.attack    { targetId, skillId? }                          -> combat.event + vitals.update (+ duel.end)
 * Also intercepts combat.attack / skill.cast when targetId/id is a live player in the same zone
 * ONLY if an active duel exists OR both players are outside town safe zones wearing different capes.
 */

const VALID_CAPES = new Set(['none', 'red', 'blue', 'yellow', 'black', 'gray', 'grey', 'white']);
const GODOT_CAPES = ['red', 'blue', 'yellow', 'white', 'gray'];

function normCape(raw) {
  const s = String(raw ?? 'none').toLowerCase().trim();
  if (!s || s === 'none') return 'none';
  if (s === 'black' || s === 'grey' || s === 'gray') return 'gray';
  return VALID_CAPES.has(s) ? s : 'none';
}

// Town safe rectangles (Jangan & Donwhang inner walls)
function isInsideTownSafeArea(zoneId, x, z, worldData) {
  const zInfo = worldData?.zones?.[zoneId];
  const areas = zInfo?.safeAreas;
  if (Array.isArray(areas)) {
    for (const a of areas) {
      const sh = a?.shape;
      if (sh?.kind === 'box') {
        const cx = (a.x ?? 0) + (sh.ox ?? 0);
        const cz = (a.z ?? 0) + (sh.oz ?? 0);
        if (Math.abs(x - cx) <= (sh.hx ?? 0) && Math.abs(z - cz) <= (sh.hz ?? 0)) return true;
      } else if (sh?.kind === 'circle' || a?.radius) {
        const r = sh?.r ?? a?.radius ?? 0;
        const dx = x - (a.x ?? 0), dz = z - (a.z ?? 0);
        if (dx * dx + dz * dz <= r * r) return true;
      }
    }
  }
  const zk = String(zoneId ?? '').toLowerCase();
  if (zk.includes('jangan')) return x >= 9420 && x <= 9880 && z >= 1340 && z <= 1820;
  if (zk.includes('donwhang')) return x >= 5180 && x <= 5480 && z >= 2920 && z <= 3240;
  return false;
}

export function createPvpSystem({
  frame, broadcast, zones, worldData, getCombat, getSkillDef = null,
  inSameArenaMatch = null, inActiveArena = null, isJobHostile = null, inSameParty = null, onPlayerKill = null,
  pkStore = null,
  pkEnabled = true,
  channelId = 1,
  // Server policy defaults — exact vSRO 1.188 values are UNKNOWN from local extracted files:
  pkMinLevel = 20,
  pkPenaltyPerKill = 1000,
  pkPlayerDeathRelief = 200,
  pkMonsterDeathRelief = 600,
  pkSelfDefenseMs = 30_000,
  now: nowFn = () => Date.now(),
  log = () => {},
}) {
  const pendingDuels = new Map(); // targetEntityId -> { fromWs, exp }
  const activeDuels = new Map();  // entityId -> { oppWs, startAt, endAt }
  const lastSwingMs = new Map();  // entityId -> ms
  const lastCapeMs = new Map();   // entityId -> ms
  const lastDuelReqMs = new Map();// entityId -> ms
  const lastReviveMs = new Map(); // entityId -> ms
  const lastSkillCdMs = new Map();// `${entityId}:${skillId}` -> readyAtMs
  const lastPvpCombatMs = new Map(); // entityId -> ms (server combat lock policy: 10s; exact vSRO duration UNKNOWN)
  const lastPkSwitchMs = new Map();  // entityId -> ms (server policy: 5s; exact vSRO duration UNKNOWN)
  const pkAggressors = new Map();    // `${aggressorEntityId}:${victimEntityId}` -> expMs

  const CAPE_SWITCH_CD_MS = 5000;
  const CAPE_COMBAT_LOCK_MS = 10_000;
  const DUEL_REQ_CD_MS = 3000;
  const REVIVE_HERE_CD_MS = 10_000;

  function isInArena(ws) {
    try { return Boolean(inActiveArena?.(ws)); } catch { return false; }
  }

  function capeSwitchLockReason(ws, now = nowFn()) {
    if (ws?.char?.dead) return { code: 'ERR_DEAD', key: 'err.pvp.cape_dead' };
    if (activeDuels.has(ws?.entityId) || isInArena(ws)) return { code: 'ERR_BUSY', key: 'err.pvp.cape_event' };
    const lastHit = lastPvpCombatMs.get(ws?.entityId) ?? 0;
    if (lastHit > 0 && now - lastHit < CAPE_COMBAT_LOCK_MS) return { code: 'ERR_BUSY', key: 'err.pvp.cape_busy' };
    return null;
  }

  function utcDayKey(ms = nowFn()) {
    return new Date(ms).toISOString().slice(0, 10);
  }

  function ensurePkRecord(ch, now = nowFn()) {
    if (!ch) return { dailyPk: 0, totalPk: 0, penaltyPoint: 0, penaltyForfeit: 0, dailyResetDay: utcDayKey(now) };
    if (!ch.pk || typeof ch.pk !== 'object') {
      ch.pk = {
        dailyPk: Math.max(0, Math.min(255, Math.trunc(Number(ch.dailyPk ?? ch.DailyPK ?? 0)))),
        totalPk: Math.max(0, Math.min(32767, Math.trunc(Number(ch.totalPk ?? ch.TotalPK ?? 0)))),
        penaltyPoint: Math.max(0, Math.trunc(Number(ch.penaltyPoint ?? ch.PKPenaltyPoint ?? 0))),
        penaltyForfeit: Math.max(0, Math.trunc(Number(ch.penaltyForfeit ?? ch.PenaltyForfeit ?? 0))),
        dailyResetDay: String(ch.dailyResetDay ?? utcDayKey(now)),
      };
    }
    const today = utcDayKey(now);
    if (ch.pk.dailyResetDay !== today) {
      ch.pk.dailyPk = 0;
      ch.pk.dailyResetDay = today;
      if (pkStore && ch.id) {
        Promise.resolve(pkStore.saveChar(ch.id, ch.pk, now)).catch(() => {});
      }
    }
    ch.dailyPk = ch.pk.dailyPk;
    ch.totalPk = ch.pk.totalPk;
    ch.penaltyPoint = ch.pk.penaltyPoint;
    ch.penaltyForfeit = ch.pk.penaltyForfeit;
    ch.murderer = ch.pk.penaltyPoint > 0;
    return ch.pk;
  }

  function isMurderer(wsOrCh) {
    const ch = wsOrCh?.char ?? wsOrCh;
    if (!ch) return false;
    const rec = ensurePkRecord(ch);
    return rec.penaltyPoint > 0;
  }

  function isSelfDefense(srcWs, dstWs, now = nowFn()) {
    const key = `${dstWs.entityId}:${srcWs.entityId}`;
    const exp = pkAggressors.get(key) ?? 0;
    if (exp > now) return true;
    if (exp > 0) pkAggressors.delete(key);
    return false;
  }

  function clearAggressorsFor(entityId) {
    const eid = String(entityId);
    for (const k of pkAggressors.keys()) {
      const [a, b] = k.split(':');
      if (a === eid || b === eid) pkAggressors.delete(k);
    }
  }

  function pkPayload(ws, now = nowFn()) {
    const rec = ensurePkRecord(ws?.char, now);
    const lock = capeSwitchLockReason(ws, now);
    return {
      id: ws?.entityId ?? 0,
      pkMode: Boolean(ws?.char?.pkMode),
      murderer: rec.penaltyPoint > 0,
      dailyPk: rec.dailyPk,
      totalPk: rec.totalPk,
      penaltyPoint: rec.penaltyPoint,
      penaltyForfeit: rec.penaltyForfeit,
      minLevel: pkMinLevel,
      channelOk: Number(channelId) === 1,
      switchLocked: Boolean(lock),
      dailyResetDay: rec.dailyResetDay,
    };
  }

  function emitPkState(ws) {
    if (!ws?.isAuthed || !ws?.char) return;
    frame(ws, 'pvp.pk.state', pkPayload(ws));
  }

  function broadcastPkUpdate(ws, exclude = null) {
    if (!ws?.zoneId || !ws?.char) return;
    const p = pkPayload(ws);
    broadcast(ws.zoneId, 'pvp.pk.update', {
      id: p.id,
      pkMode: p.pkMode,
      murderer: p.murderer,
      dailyPk: p.dailyPk,
      totalPk: p.totalPk,
      penaltyPoint: p.penaltyPoint,
    }, exclude);
  }

  function zonePkList(zoneId) {
    const out = [];
    const set = zones.get(zoneId);
    if (!set) return out;
    const now = nowFn();
    for (const c of set) {
      if (!c?.isAuthed || !c.char) continue;
      const rec = ensurePkRecord(c.char, now);
      if (c.char.pkMode || rec.penaltyPoint > 0) {
        out.push({
          id: c.entityId,
          pkMode: Boolean(c.char.pkMode),
          murderer: rec.penaltyPoint > 0,
          penaltyPoint: rec.penaltyPoint,
          dailyPk: rec.dailyPk,
          totalPk: rec.totalPk,
        });
      }
    }
    return out;
  }

  function persistPk(ch, now = nowFn()) {
    if (pkStore && ch?.id && ch?.pk) {
      Promise.resolve(pkStore.saveChar(ch.id, ch.pk, now)).catch(() => {});
    }
  }

  async function loadCharPk(ws) {
    if (!ws?.char?.id || !pkStore) return;
    const loaded = await pkStore.loadChar(ws.char.id);
    if (loaded) {
      ws.char.pk = loaded;
      ensurePkRecord(ws.char, nowFn());
    } else {
      ensurePkRecord(ws.char, nowFn());
    }
    if (ws.isAuthed) {
      emitPkState(ws);
      broadcastPkUpdate(ws, ws);
    }
  }

  function onMonsterKillPlayer(ws) {
    if (!ws?.char) return false;
    const now = nowFn();
    const rec = ensurePkRecord(ws.char, now);
    if (rec.penaltyPoint <= 0) return false;
    rec.penaltyPoint = Math.max(0, rec.penaltyPoint - pkMonsterDeathRelief);
    rec.dailyPk = Math.max(0, rec.dailyPk - 1);
    ensurePkRecord(ws.char, now);
    persistPk(ws.char, now);
    if (ws.isAuthed) {
      emitPkState(ws);
      broadcastPkUpdate(ws);
    }
    return true;
  }

  function cleanupEntity(ws, notifyReason = null) {
    if (!ws) return;
    clearDuel(ws, notifyReason);
    clearAggressorsFor(ws.entityId);
    lastSwingMs.delete(ws.entityId);
    lastPvpCombatMs.delete(ws.entityId);
    lastPkSwitchMs.delete(ws.entityId);
    const prefix = `${ws.entityId}:`;
    for (const k of lastSkillCdMs.keys()) {
      if (k.startsWith(prefix)) lastSkillCdMs.delete(k);
    }
    if (normCape(ws.char?.pvpCape) !== 'none' && ws.zoneId) {
      broadcast(ws.zoneId, 'pvp.cape', { id: ws.entityId, on: false, colour: '' }, ws);
    }
    if (ws.char?.pkMode) {
      ws.char.pkMode = false;
      if (ws.zoneId) broadcastPkUpdate(ws, ws);
    }
  }

  function findPlayerWs(zoneId, entityId) {
    const idNum = Number(entityId);
    if (!Number.isFinite(idNum) || idNum <= 0) return null;
    const set = zones.get(zoneId);
    if (!set) return null;
    for (const c of set) {
      if (c.isAuthed && c.entityId === idNum) return c;
    }
    return null;
  }

  function clearDuel(ws, notifyReason = null) {
    if (!ws) return;
    const act = activeDuels.get(ws.entityId);
    if (act) {
      activeDuels.delete(ws.entityId);
      if (act.oppWs) {
        activeDuels.delete(act.oppWs.entityId);
        if (notifyReason) {
          frame(act.oppWs, 'duel.end', {
            winnerId: act.oppWs.entityId,
            winnerName: act.oppWs.char?.name ?? 'Player',
            loserId: ws.entityId,
            loserName: ws.char?.name ?? 'Player',
            reason: notifyReason,
          });
        }
      }
    }
    pendingDuels.delete(ws.entityId);
    for (const [tid, inv] of pendingDuels.entries()) {
      if (inv.fromWs === ws) pendingDuels.delete(tid);
    }
  }

  function maxHpMp(ch) {
    const combat = getCombat?.();
    if (combat?.turetilmis) {
      const d = combat.turetilmis(ch);
      return { maxHp: Math.max(1, Math.round(d.maxHp ?? ch.hp ?? 100)), maxMp: Math.max(1, Math.round(d.maxMp ?? ch.mp ?? 100)) };
    }
    const lv = Math.max(1, Number(ch.level ?? 1));
    const maxHp = Math.max(100, Math.floor(Number(ch.str ?? 20) * 10 * Math.pow(1.02, lv - 1)));
    const maxMp = Math.max(100, Math.floor(Number(ch.int ?? 20) * 10 * Math.pow(1.02, lv - 1)));
    return { maxHp, maxMp };
  }

  function canPvpHit(srcWs, dstWs) {
    if (!srcWs || !dstWs || srcWs === dstWs) return { ok: false, mode: null, reason: 'invalid' };
    if (!srcWs.isAuthed || !dstWs.isAuthed || srcWs.zoneId !== dstWs.zoneId) return { ok: false, mode: null, reason: 'zone' };
    if (srcWs.char?.dead || dstWs.char?.dead) return { ok: false, mode: null, reason: 'dead' };

    const act = activeDuels.get(srcWs.entityId);
    if (act && act.oppWs === dstWs) {
      const now = nowFn();
      if (now < act.startAt) return { ok: false, mode: 'duel', reason: 'countdown' };
      if (now > act.endAt) {
        clearDuel(srcWs, 'timeout');
        return { ok: false, mode: null, reason: 'timeout' };
      }
      return { ok: true, mode: 'duel' };
    }

    if (inSameArenaMatch?.(srcWs, dstWs)) return { ok: true, mode: 'arena' };
    if (isJobHostile?.(srcWs, dstWs)) {
      if (isInsideTownSafeArea(srcWs.zoneId, srcWs.char.x, srcWs.char.z, worldData) ||
          isInsideTownSafeArea(dstWs.zoneId, dstWs.char.x, dstWs.char.z, worldData)) {
        return { ok: false, mode: null, reason: 'safe_zone' };
      }
      return { ok: true, mode: 'job' };
    }
    if (inSameParty?.(srcWs, dstWs)) return { ok: false, mode: null, reason: 'team' };
    const c1 = normCape(srcWs.char?.pvpCape);
    const c2 = normCape(dstWs.char?.pvpCape);
    if (c1 !== 'none' && c2 !== 'none') {
      if (c1 === c2) return { ok: false, mode: null, reason: 'team' };
      if (isInsideTownSafeArea(srcWs.zoneId, srcWs.char.x, srcWs.char.z, worldData) ||
          isInsideTownSafeArea(dstWs.zoneId, dstWs.char.x, dstWs.char.z, worldData)) {
        return { ok: false, mode: null, reason: 'safe_zone' };
      }
      return { ok: true, mode: 'cape' };
    }

    // Priority 5: Open-World PK (only if PK enabled and attacking a murderer, self-defending, or PK mode ON)
    if (pkEnabled) {
      const dstMurderer = isMurderer(dstWs);
      const defending = isSelfDefense(srcWs, dstWs);
      const wantPk = Boolean(srcWs.char?.pkMode);
      if (dstMurderer || defending || wantPk) {
        if (isInsideTownSafeArea(srcWs.zoneId, srcWs.char.x, srcWs.char.z, worldData) ||
            isInsideTownSafeArea(dstWs.zoneId, dstWs.char.x, dstWs.char.z, worldData)) {
          return { ok: false, mode: 'pk', reason: 'pk_safe_zone' };
        }
        if (!dstMurderer && !defending) {
          const srcLv = Number(srcWs.char?.level ?? 1);
          const dstLv = Number(dstWs.char?.level ?? 1);
          if (srcLv < pkMinLevel) return { ok: false, mode: 'pk', reason: 'pk_level' };
          if (dstLv < pkMinLevel) return { ok: false, mode: 'pk', reason: 'pk_target_protected' };
        }
        return { ok: true, mode: 'pk', dstMurderer, defending };
      }
    }

    return { ok: false, mode: null, reason: 'cape_missing' };
  }

  function executePvpHit(srcWs, dstWs, skillId = null) {
    const now = nowFn();
    // Spawn protection & busy locks (closes Phase A audit gaps)
    if ((srcWs.char?.safeUntil ?? 0) > now || (dstWs.char?.safeUntil ?? 0) > now) {
      frame(srcWs, 'err', { code: 'ERR_VALIDATION', key: 'err.spawn.protected' });
      return true;
    }
    if (srcWs.tezgahAcik || srcWs.ticaretAktif) {
      frame(srcWs, 'err', { code: 'ERR_BUSY', key: 'err.busy.stall_open' });
      return true;
    }
    const check = canPvpHit(srcWs, dstWs);
    if (!check.ok) {
      if (check.reason === 'safe_zone') frame(srcWs, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.cape_town' });
      else if (check.reason === 'pk_safe_zone') frame(srcWs, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.town' });
      else if (check.reason === 'pk_level') frame(srcWs, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.level' });
      else if (check.reason === 'pk_target_protected') frame(srcWs, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.target_protected', params: { secs: 0 } });
      else if (check.reason === 'countdown') frame(srcWs, 'sys.notice', { text: 'Duel countdown in progress...' });
      else if (check.reason === 'team') frame(srcWs, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.cape_team' });
      else if (check.reason === 'cape_missing') frame(srcWs, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.cape_required' });
      else if (check.reason === 'dead') frame(srcWs, 'err', { code: 'ERR_DEAD', key: 'err.pvp.cape_dead' });
      return true;
    }

    // Validate skillId ownership, definition, range, swing CD, MP & cooldown (never burn MP when out of range!)
    let validatedSkill = null;
    let skillSid = '';
    let skillMpCost = 0;
    let skillReuseMs = 1500;
    if (skillId !== null && skillId !== undefined && String(skillId) !== '') {
      skillSid = String(skillId);
      const known = new Set(Array.isArray(srcWs.char?.knownSkills) ? srcWs.char.knownSkills.map(String) : []);
      if (!known.has(skillSid)) {
        frame(srcWs, 'err', { code: 'ERR_VALIDATION', key: 'err.skill.unknown' });
        return true;
      }
      if (typeof getSkillDef === 'function') {
        validatedSkill = getSkillDef(skillSid) ?? null;
        if (!validatedSkill) {
          frame(srcWs, 'err', { code: 'ERR_VALIDATION', key: 'err.skill.unknown' });
          return true;
        }
        skillMpCost = Math.max(0, Number(validatedSkill.mpCost ?? 0));
        if (Number(srcWs.char?.mp ?? 0) < skillMpCost) {
          frame(srcWs, 'err', { code: 'ERR_NO_MP', key: 'err.skill.no_mp' });
          return true;
        }
        const cdKey = `${srcWs.entityId}:${skillSid}`;
        if ((lastSkillCdMs.get(cdKey) ?? 0) > now) {
          frame(srcWs, 'err', { code: 'ERR_COOLDOWN', key: 'err.ERR_COOLDOWN' });
          return true;
        }
        skillReuseMs = Math.max(450, Number(validatedSkill.cooldownMs ?? validatedSkill.reuseMs ?? 1500));
      } else {
        // Fail closed when skill definition lookup is absent: never grant fake 1.25x bonus or 450ms CD bypass
        validatedSkill = null;
      }
    }

    const prev = lastSwingMs.get(srcWs.entityId) ?? 0;
    const minCd = validatedSkill ? 450 : 750;
    if (now - prev < minCd) return true;

    const dx = (dstWs.char.x ?? 0) - (srcWs.char.x ?? 0);
    const dz = (dstWs.char.z ?? 0) - (srcWs.char.z ?? 0);
    const maxRange = validatedSkill ? Math.min(25, Math.max(6.5, Number(validatedSkill.rangeU ?? 0) > 0 ? Number(validatedSkill.rangeU) : 6.5)) : 6.5;
    if (dx * dx + dz * dz > maxRange * maxRange) return true;

    // Commit cooldown + MP deduction ONLY after swing CD and range checks pass!
    lastSwingMs.set(srcWs.entityId, now);
    if (validatedSkill && skillSid) {
      lastSkillCdMs.set(`${srcWs.entityId}:${skillSid}`, now + skillReuseMs);
      if (skillMpCost > 0) srcWs.char.mp = Math.max(0, Math.round(Number(srcWs.char.mp) - skillMpCost));
    }

    const combat = getCombat?.();
    let dmg, crit, blocked;
    if (combat?.hesaplaPvpHasari) {
      let katsayiPct = undefined;
      let buyusel = undefined;
      if (validatedSkill) {
        if (validatedSkill.coeffPct != null || validatedSkill.coefficientPct != null) {
          katsayiPct = Number(validatedSkill.coeffPct ?? validatedSkill.coefficientPct);
        } else if (Number(validatedSkill.magCoeff ?? 0) > 0) {
          katsayiPct = Math.round(Number(validatedSkill.magCoeff) * 100);
          buyusel = true;
        } else if (Number(validatedSkill.physCoeff ?? 0) > 0) {
          katsayiPct = Math.round(Number(validatedSkill.physCoeff) * 100);
          buyusel = false;
        } else {
          katsayiPct = 120;
        }
        if (buyusel === undefined && validatedSkill.school) {
          buyusel = validatedSkill.school === 'mag';
        }
      }
      const res = combat.hesaplaPvpHasari(srcWs.char, dstWs.char, {
        katsayiPct,
        buyusel,
      });
      dmg = res.hasar;
      crit = res.kritik;
      blocked = res.blok;
    } else {
      const aLv = Math.max(1, Number(srcWs.char.level ?? 1));
      const dLv = Math.max(1, Number(dstWs.char.level ?? 1));
      const aAtk = Math.max(25, Number(srcWs.char.str ?? 20) * 1.4 + Number(srcWs.char.int ?? 20) * 0.9 + aLv * 5);
      const dDef = Math.max(15, Number(dstWs.char.str ?? 20) * 0.45 + Number(dstWs.char.int ?? 20) * 0.45 + dLv * 2.5);
      const skillMult = validatedSkill ? 1.25 : 1.0;
      const variance = 0.88 + Math.random() * 0.24;
      crit = Math.random() < 0.14;
      blocked = !crit && Math.random() < 0.12;
      dmg = Math.max(12, Math.round((aAtk - dDef * 0.38) * skillMult * variance));
      if (crit) dmg = Math.round(dmg * 1.85);
      if (blocked) dmg = Math.round(dmg * 0.45);
    }

    const dstMM = maxHpMp(dstWs.char);
    const srcMM = maxHpMp(srcWs.char);
    let dstHp = Math.max(0, Math.round((dstWs.char.hp ?? dstMM.maxHp) - dmg));
    if (check.mode === 'duel' && dstHp <= 1) {
      dstHp = 1;
      dstWs.char.hp = dstMM.maxHp;
      dstWs.char.mp = dstMM.maxMp;
      srcWs.char.hp = srcMM.maxHp;
      srcWs.char.mp = srcMM.maxMp;
      const ev = { src: srcWs.entityId, dst: dstWs.entityId, dmg, dstHp: 1, crit, blocked, miss: false, skillId: skillId ?? undefined };
      broadcast(srcWs.zoneId, 'combat.event', ev, null);
      frame(dstWs, 'vitals.update', { hp: dstWs.char.hp, mp: dstWs.char.mp, maxHp: dstMM.maxHp, maxMp: dstMM.maxMp });
      frame(srcWs, 'vitals.update', { hp: srcWs.char.hp, mp: srcWs.char.mp, maxHp: srcMM.maxHp, maxMp: srcMM.maxMp });
      activeDuels.delete(srcWs.entityId);
      activeDuels.delete(dstWs.entityId);
      const endPayload = {
        winnerId: srcWs.entityId,
        winnerName: srcWs.char.name,
        loserId: dstWs.entityId,
        loserName: dstWs.char.name,
        reason: 'ko',
      };
      frame(srcWs, 'duel.end', endPayload);
      frame(dstWs, 'duel.end', endPayload);
      broadcast(srcWs.zoneId, 'sys.notice', { text: `[Duel] ${srcWs.char.name} defeated ${dstWs.char.name}!` }, null);
      return true;
    }

    dstWs.char.hp = dstHp;
    srcWs.sonHasar = now;
    dstWs.sonHasar = now;
    lastPvpCombatMs.set(srcWs.entityId, now);
    lastPvpCombatMs.set(dstWs.entityId, now);
    // Flag unprovoked PK hit for victim self-defense window
    if (check.mode === 'pk' && !check.dstMurderer && !check.defending) {
      pkAggressors.set(`${srcWs.entityId}:${dstWs.entityId}`, now + pkSelfDefenseMs);
    }
    const ev = { src: srcWs.entityId, dst: dstWs.entityId, dmg, dstHp, crit, blocked, miss: false, skillId: skillId ?? undefined };
    broadcast(srcWs.zoneId, 'combat.event', ev, null);
    frame(dstWs, 'vitals.update', { hp: dstHp, mp: Math.round(dstWs.char.mp ?? dstMM.maxMp), maxHp: dstMM.maxHp, maxMp: dstMM.maxMp });

    if (check.mode === 'arena' && dstHp <= 0) {
      dstWs.char.dead = true;
      dstWs.char.hp = 0;
      broadcast(srcWs.zoneId, 'combat.death', { id: dstWs.entityId, killerId: srcWs.entityId }, null);
      onPlayerKill?.(srcWs, dstWs);
      return true;
    }
    if ((check.mode === 'cape' || check.mode === 'job') && dstHp <= 0) {
      dstWs.char.dead = true;
      dstWs.char.hp = 0;
      broadcast(srcWs.zoneId, 'combat.death', { id: dstWs.entityId, killerId: srcWs.entityId }, null);
      broadcast(srcWs.zoneId, 'sys.notice', { text: `[${check.mode === 'job' ? 'Job' : 'PvP'}] ${srcWs.char.name} defeated ${dstWs.char.name}!` }, null);
      frame(dstWs, 'pvp.cape.revive', { options: ['here', 'town'] });
    }
    if (check.mode === 'pk' && dstHp <= 0) {
      dstWs.char.dead = true;
      dstWs.char.hp = 0;
      clearAggressorsFor(dstWs.entityId);
      broadcast(srcWs.zoneId, 'combat.death', { id: dstWs.entityId, killerId: srcWs.entityId, kind: 'pk' }, null);
      if (check.dstMurderer) {
        const dRec = ensurePkRecord(dstWs.char, now);
        dRec.penaltyPoint = Math.max(0, dRec.penaltyPoint - pkPlayerDeathRelief);
        dRec.dailyPk = Math.max(0, dRec.dailyPk - 1);
        ensurePkRecord(dstWs.char, now);
        persistPk(dstWs.char, now);
        emitPkState(dstWs);
        broadcastPkUpdate(dstWs);
        broadcast(srcWs.zoneId, 'sys.notice', { text: `[PK] ${srcWs.char.name} defeated murderer ${dstWs.char.name}!` }, null);
      } else if (check.defending) {
        broadcast(srcWs.zoneId, 'sys.notice', { text: `[PK] ${srcWs.char.name} defended against ${dstWs.char.name}!` }, null);
      } else {
        const sRec = ensurePkRecord(srcWs.char, now);
        sRec.dailyPk = Math.min(255, sRec.dailyPk + 1);
        sRec.totalPk = Math.min(32767, sRec.totalPk + 1);
        sRec.penaltyPoint = Math.max(0, sRec.penaltyPoint + pkPenaltyPerKill);
        ensurePkRecord(srcWs.char, now);
        persistPk(srcWs.char, now);
        emitPkState(srcWs);
        broadcastPkUpdate(srcWs);
        broadcast(srcWs.zoneId, 'sys.notice', { text: `[PK] ${srcWs.char.name} murdered ${dstWs.char.name}!` }, null);
      }
      frame(dstWs, 'pvp.cape.revive', { options: ['here', 'town'] });
    }
    return true;
  }

  function zoneCapes(zoneId) {
    const out = [];
    const set = zones.get(zoneId);
    if (!set) return out;
    for (const c of set) {
      if (!c?.isAuthed || !c.char) continue;
      const cape = normCape(c.char.pvpCape);
      if (cape !== 'none') out.push({ id: c.entityId, on: true, colour: cape });
    }
    return out;
  }

  function emitCapeState(ws, removed = null) {
    const cape = normCape(ws.char?.pvpCape);
    const on = cape !== 'none';
    const lock = capeSwitchLockReason(ws, nowFn());
    const payload = {
      on,
      colour: on ? cape : '',
      switchLocked: Boolean(lock),
      channelOk: true,
      colours: GODOT_CAPES,
      bar: null,
    };
    if (removed) payload.removed = removed;
    frame(ws, 'pvp.cape.state', payload);
  }

  function applyCape(ws, rawCape) {
    const now = nowFn();
    const lock = capeSwitchLockReason(ws, now);
    if (normCape(rawCape) !== 'none' && ws.char?.pkMode) {
      frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.pvp.rearm_wait' });
      return;
    }
    if (lock) {
      frame(ws, 'err', lock);
      emitCapeState(ws);
      return;
    }
    if (now - (lastCapeMs.get(ws.entityId) ?? 0) < CAPE_SWITCH_CD_MS) {
      frame(ws, 'err', { code: 'ERR_COOLDOWN', key: 'err.ERR_COOLDOWN' });
      return;
    }
    lastCapeMs.set(ws.entityId, now);
    const cape = normCape(rawCape);
    const on = cape !== 'none';
    ws.char.pvpCape = on ? cape : 'none';
    // Godot client contract (pvp_cape.gd:106)
    broadcast(ws.zoneId, 'pvp.cape', { id: ws.entityId, on, colour: on ? cape : '' }, null);
    // Legacy Unity contract compatibility
    broadcast(ws.zoneId, 'pvp.capeUpdate', { id: ws.entityId, cape: ws.char.pvpCape }, null);
    frame(ws, 'pvp.cape.bar', { state: 'done', action: on ? 'on' : 'off', colour: on ? cape : '' });
    emitCapeState(ws);
    log?.(`pvp cape: ${ws.char.name} -> ${ws.char.pvpCape}`);
  }

  function handleMessage(ws, t, d) {
    if (!ws?.isAuthed || !ws?.char) return false;
    switch (t) {
      case 'pvp.cape': {
        const raw = String(d?.color ?? d?.colour ?? d?.cape ?? 'none').toLowerCase().trim();
        if (raw && raw !== 'none' && !VALID_CAPES.has(raw)) {
          frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.cape_colour' });
          return true;
        }
        applyCape(ws, raw || 'none');
        return true;
      }
      case 'pvp.cape.state': {
        emitCapeState(ws);
        frame(ws, 'pvp.cape.snapshot', { capes: zoneCapes(ws.zoneId) });
        return true;
      }
      case 'pvp.cape.on': {
        if (ws.char.dead) {
          frame(ws, 'err', { code: 'ERR_DEAD', key: 'err.pvp.cape_dead' });
          return true;
        }
        const raw = String(d?.colour ?? d?.color ?? '').toLowerCase().trim();
        const cape = normCape(raw);
        if (cape === 'none') {
          frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.cape_colour' });
          return true;
        }
        applyCape(ws, cape);
        return true;
      }
      case 'pvp.cape.off': {
        applyCape(ws, 'none');
        return true;
      }
      case 'pvp.pk.state': {
        emitPkState(ws);
        frame(ws, 'pvp.pk.snapshot', { pk: zonePkList(ws.zoneId) });
        return true;
      }
      case 'pvp.pk.on': {
        const now = nowFn();
        if (!pkEnabled) { frame(ws, 'err', { code: 'ERR_DISABLED', key: 'err.pvp.disabled' }); return true; }
        if (Number(channelId) !== 1) { frame(ws, 'err', { code: 'ERR_CHANNEL', key: 'err.pvp.cape_channel' }); return true; }
        if (ws.char.dead) { frame(ws, 'err', { code: 'ERR_DEAD', key: 'err.pvp.cape_dead' }); return true; }
        if (activeDuels.has(ws.entityId) || isInArena(ws)) { frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.pvp.cape_event' }); return true; }
        if (normCape(ws.char?.pvpCape) !== 'none') { frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.pvp.cape_switch' }); return true; }
        const lastHit = lastPvpCombatMs.get(ws.entityId) ?? 0;
        if (lastHit > 0 && now - lastHit < CAPE_COMBAT_LOCK_MS) { frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.pvp.in_combat' }); return true; }
        if (Number(ws.char?.level ?? 1) < pkMinLevel) { frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.level' }); return true; }
        if (now - (lastPkSwitchMs.get(ws.entityId) ?? 0) < CAPE_SWITCH_CD_MS) { frame(ws, 'err', { code: 'ERR_COOLDOWN', key: 'err.pvp.rearm_wait' }); return true; }
        lastPkSwitchMs.set(ws.entityId, now);
        ws.char.pkMode = true;
        ensurePkRecord(ws.char, now);
        emitPkState(ws);
        broadcastPkUpdate(ws);
        return true;
      }
      case 'pvp.pk.off': {
        const now = nowFn();
        if (ws.char.dead) { frame(ws, 'err', { code: 'ERR_DEAD', key: 'err.pvp.cape_dead' }); return true; }
        if (activeDuels.has(ws.entityId) || isInArena(ws)) { frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.pvp.cape_event' }); return true; }
        const lastHit = lastPvpCombatMs.get(ws.entityId) ?? 0;
        if (lastHit > 0 && now - lastHit < CAPE_COMBAT_LOCK_MS) { frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.pvp.in_combat' }); return true; }
        if (now - (lastPkSwitchMs.get(ws.entityId) ?? 0) < CAPE_SWITCH_CD_MS) { frame(ws, 'err', { code: 'ERR_COOLDOWN', key: 'err.pvp.rearm_wait' }); return true; }
        lastPkSwitchMs.set(ws.entityId, now);
        ws.char.pkMode = false;
        ensurePkRecord(ws.char, now);
        emitPkState(ws);
        broadcastPkUpdate(ws);
        return true;
      }
      case 'pvp.cape.revive': {
        if (!ws.char.dead) {
          frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.pvp.cape_no_revive' });
          frame(ws, 'revive.result', { id: ws.entityId, ok: false });
          return true;
        }
        if (isInArena(ws)) {
          frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.pvp.cape_event' });
          return true;
        }
        const choice = String(d?.choice ?? 'town').toLowerCase() === 'here' ? 'here' : 'town';
        const now = nowFn();
        if (choice === 'here' && now - (lastReviveMs.get(ws.entityId) ?? 0) < REVIVE_HERE_CD_MS) {
          frame(ws, 'err', { code: 'ERR_COOLDOWN', key: 'err.ERR_COOLDOWN' });
          return true;
        }
        // All guards passed -> commit atomically!
        const mm = maxHpMp(ws.char);
        let newHp, newMp, tele = null;
        if (choice === 'here') {
          lastReviveMs.set(ws.entityId, now);
          newHp = Math.max(1, Math.round(mm.maxHp * 0.3));
          newMp = Math.max(1, Math.round(mm.maxMp * 0.3));
        } else {
          newHp = mm.maxHp;
          newMp = mm.maxMp;
          const rp = worldData?.zones?.[ws.zoneId]?.respawnPoint ?? worldData?.zones?.[ws.zoneId]?.playerSpawn;
          if (rp && Number.isFinite(Number(rp.x)) && Number.isFinite(Number(rp.z))) {
            tele = { x: Number(rp.x), z: Number(rp.z), y: rp.y != null && Number.isFinite(Number(rp.y)) ? Number(rp.y) : (ws.char.y ?? 0) };
          }
        }
        ws.char.dead = false;
        ws.char.hp = newHp;
        ws.char.mp = newMp;
        if (choice === 'town') {
          lastPvpCombatMs.delete(ws.entityId);
        }
        if (tele) {
          ws.char.x = tele.x;
          ws.char.z = tele.z;
          ws.char.y = tele.y;
          broadcast(ws.zoneId, 'entity.teleport', { id: ws.entityId, x: tele.x, z: tele.z, y: tele.y }, null);
        }
        frame(ws, 'vitals.update', { hp: newHp, mp: newMp, maxHp: mm.maxHp, maxMp: mm.maxMp });
        frame(ws, 'revive.result', { id: ws.entityId, ok: true, choice });
        emitCapeState(ws);
        return true;
      }
      case 'duel.request': {
        const now = nowFn();
        if (now - (lastDuelReqMs.get(ws.entityId) ?? 0) < DUEL_REQ_CD_MS) {
          frame(ws, 'err', { code: 'ERR_COOLDOWN', key: 'err.ERR_COOLDOWN' });
          return true;
        }
        lastDuelReqMs.set(ws.entityId, now);
        const tgt = findPlayerWs(ws.zoneId, d?.targetId);
        if (!tgt || tgt === ws) {
          frame(ws, 'sys.notice', { text: 'Player not found nearby.' });
          return true;
        }
        if (activeDuels.has(ws.entityId) || activeDuels.has(tgt.entityId)) {
          frame(ws, 'sys.notice', { text: 'One of the players is already in a Duel.' });
          return true;
        }
        pendingDuels.set(tgt.entityId, { fromWs: ws, exp: now + 30000 });
        frame(tgt, 'duel.incoming', {
          fromId: ws.entityId,
          fromName: ws.char.name ?? 'Player',
          fromLevel: ws.char.level ?? 1,
        });
        frame(ws, 'duel.sent', { targetId: tgt.entityId, targetName: tgt.char.name ?? 'Player' });
        return true;
      }
      case 'duel.respond': {
        const inv = pendingDuels.get(ws.entityId);
        pendingDuels.delete(ws.entityId);
        if (!inv || nowFn() > inv.exp || !inv.fromWs?.isAuthed || inv.fromWs.zoneId !== ws.zoneId) {
          frame(ws, 'sys.notice', { text: 'Duel request expired.' });
          return true;
        }
        if (!d?.accept) {
          frame(inv.fromWs, 'duel.declined', { byName: ws.char.name ?? 'Player' });
          return true;
        }
        const now = nowFn();
        const startAt = now + 3000;
        const endAt = now + 180000;
        activeDuels.set(ws.entityId, { oppWs: inv.fromWs, startAt, endAt });
        activeDuels.set(inv.fromWs.entityId, { oppWs: ws, startAt, endAt });
        const payload = {
          aId: inv.fromWs.entityId,
          bId: ws.entityId,
          aName: inv.fromWs.char.name ?? 'Player',
          bName: ws.char.name ?? 'Player',
          countdownMs: 3000,
        };
        frame(inv.fromWs, 'duel.start', payload);
        frame(ws, 'duel.start', payload);
        log?.(`duel start: ${payload.aName} vs ${payload.bName}`);
        return true;
      }
      case 'duel.cancel': {
        clearDuel(ws, 'cancel');
        return true;
      }
      case 'char.inspect': {
        const tgt = findPlayerWs(ws.zoneId, d?.targetId);
        if (!tgt || !tgt.char) {
          frame(ws, 'sys.notice', { text: 'Target player is no longer nearby.' });
          return true;
        }
        const c = tgt.char;
        frame(ws, 'char.inspectData', {
          id: tgt.entityId,
          name: c.name ?? 'Player',
          level: c.level ?? 1,
          guild: c.guildName ?? c.guild ?? '',
          cape: c.pvpCape ?? 'none',
          style: c.style ?? '',
          gender: c.gender ?? 'male',
          equip: c.equip ?? {},
        });
        return true;
      }
      case 'pvp.attack': {
        const tgt = findPlayerWs(ws.zoneId, d?.targetId ?? d?.id);
        if (!tgt) return true;
        return executePvpHit(ws, tgt, d?.skillId ?? null);
      }
      case 'combat.attack': {
        const tgt = findPlayerWs(ws.zoneId, d?.id ?? d?.targetId);
        if (!tgt) return false; // let normal mob combat handle monsters!
        return executePvpHit(ws, tgt, null);
      }
      case 'skill.cast': {
        const tid = Number(d?.targetId ?? d?.id ?? 0);
        if (tid <= 0) return false;
        const tgt = findPlayerWs(ws.zoneId, tid);
        if (!tgt || tgt === ws) return false; // let normal skill engine handle self/mobs!
        return executePvpHit(ws, tgt, d?.skillId ?? d?.groupId ?? 'skill');
      }
      default:
        return false;
    }
  }

  return {
    handleMessage,
    onDisconnect: (ws) => cleanupEntity(ws, 'disconnect'),
    onZoneChange: (ws) => {
      emitCapeState(ws);
      frame(ws, 'pvp.cape.snapshot', { capes: zoneCapes(ws.zoneId) });
      emitPkState(ws);
      frame(ws, 'pvp.pk.snapshot', { pk: zonePkList(ws.zoneId) });
      if (ws?.char?.pkMode || isMurderer(ws)) broadcastPkUpdate(ws, ws);
    },
    getCape: (ws) => normCape(ws?.char?.pvpCape),
    isSwitchLocked: (ws) => Boolean(capeSwitchLockReason(ws, nowFn())),
    isMurderer,
    loadCharPk,
    onMonsterKillPlayer,
    getPkRecord: (ws) => ensurePkRecord(ws?.char),
  };
}
