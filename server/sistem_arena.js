/**
 * sistem_arena.js — Authoritative Event Scheduler & Three-Arena Engine
 * (CTF, Sook CTF, Survival Colosseum)
 *
 * Clean-room independent Node.js implementation (zero AGPL code) matching the
 * EXACT APK v9 wire contracts verified directly in:
 *   - scripts/ui/event_window.gd (requires state == "registration" to enable Register)
 *   - scripts/event_ctf.gd       (event.list, event.queue {id,state,count,startsAt,key},
 *                                 event.match with teams ARRAY + players ARRAY,
 *                                 event.event, event.end, event.error,
 *                                 _on_zone_init expects zoneId in ["ctf_arena","sook_ctf","survival_colosseum"])
 *   - scripts/ui/arena_window.gd (event.queue state "registered" -> "queued")
 *   - server/bolge.js            (same-socket zone.transfer -> zone.init)
 *
 * TIMEZONE CONTRACT:
 *   All scheduler windows and epoch timestamps (startsAt, nextAt, endsAt) are strictly UTC ms
 *   (Date.now() / epoch math). Server OS local TZ (e.g., CET +0100) NEVER shifts event windows.
 *
 * Coordinates verified verbatim from APK v9 assets/data/zones.json (elsaidy_s6_p25_arenas.pck).
 */

export const VALID_LIST_STATES = Object.freeze(['scheduled', 'registration', 'running', 'closed']);

export const ARENA_DEFS = Object.freeze({
  ctf_jangan: {
    id: 'ctf_jangan',
    type: 'ctf',
    name: 'Capture The Flag',
    zoneId: 'ctf_arena',       // matches event_ctf.gd:481 & zones.json key
    zoneDir: 'ctf',
    minLevel: 20,
    maxLevel: 80,
    minPlayers: 2,
    maxPlayers: 32,
    countdownMs: 10_000,
    matchMs: 1_200_000,        // 20 min
    respawnSec: 5,
    capturesToWin: 5,
    carrySec: 60,
    teamBased: true,
    // UTC schedule: every 60 min, opens at :00 for 10 min registration -> 20 min match
    schedule: { enabled: true, cycleMin: 60, offsetMin: 0, regMin: 10 },
    camps: {
      blue: { x: 23930.25, z: 8574.9, y: 99.0, radius: 10 },
      red: { x: 24201.6, z: 8574.9, y: 99.0, radius: 10 },
    },
    flags: [
      { team: 'blue', homeX: 23930.25, homeZ: 8574.9 },
      { team: 'red', homeX: 24201.6, homeZ: 8574.9 },
    ],
    rewardWin: [{ itemId: 'arena_coin', qty: 20 }],
    rewardLose: [{ itemId: 'arena_coin', qty: 5 }],
  },
  sook_ctf: {
    id: 'sook_ctf',
    type: 'sook_ctf',
    name: 'Sook Capture the Flag',
    zoneId: 'sook_ctf',
    zoneDir: 'sook_ctf',
    regionId: 32777,
    minLevel: 20,
    maxLevel: 80,
    minPlayers: 2,
    maxPlayers: 32,
    countdownMs: 10_000,
    matchMs: 1_200_000,        // 20 min
    respawnSec: 5,
    capturesToWin: 3,
    carrySec: 60,
    teamBased: true,
    // UTC schedule: every 60 min, opens at :30 for 10 min registration -> 20 min match
    schedule: { enabled: true, cycleMin: 60, offsetMin: 30, regMin: 10 },
    camps: {
      blue: { x: -30.57, z: -0.09, y: 0.0, radius: 10 },
      red: { x: 318.46, z: 0.01, y: 0.0, radius: 10 },
    },
    flags: [
      { team: 'neutral', homeX: 143.95, homeZ: 0.0 },
    ],
    rewardWin: [{ itemId: 'sook_ticket', qty: 5 }],
    rewardLose: [{ itemId: 'sook_ticket', qty: 2 }],
  },
  survival_colosseum: {
    id: 'survival_colosseum',
    type: 'survival',
    name: 'Survival Colosseum',
    zoneId: 'survival_colosseum',
    zoneDir: 'survival_colosseum',
    minLevel: 20,
    maxLevel: 80,
    minPlayers: 2,
    maxPlayers: 10,
    countdownMs: 10_000,
    matchMs: 600_000,          // 10 min
    respawnSec: 5,
    capturesToWin: 0,
    carrySec: 0,
    teamBased: false,
    // UTC schedule: every 30 min, opens at :00/:30 for 8 min registration -> 10 min FFA match
    schedule: { enabled: true, cycleMin: 30, offsetMin: 0, regMin: 8 },
    center: { x: 29232.01, z: 2160.01, y: 0 },
    startPads: [
      { x: 29231.99, z: 2055.012, rotY: 0.0 },
      { x: 29158.112, z: 2086.162, rotY: 0.785 },
      { x: 29306.028, z: 2085.985, rotY: -0.785 },
      { x: 29127.018, z: 2159.997, rotY: 1.571 },
      { x: 29157.047, z: 2160.035, rotY: 1.571 },
      { x: 29307.006, z: 2159.928, rotY: -1.571 },
      { x: 29336.973, z: 2159.976, rotY: -1.571 },
      { x: 29158.024, z: 2234.031, rotY: 2.356 },
      { x: 29305.912, z: 2233.954, rotY: -2.356 },
      { x: 29232.028, z: 2265.01, rotY: 3.142 },
    ],
    rewardWin: [{ itemId: 'arena_coin', qty: 25 }],
    rewardLose: [{ itemId: 'arena_coin', qty: 8 }],
  },
});

const INTERACT_RANGE_U = 18.0;
const RECONNECT_GRACE_MS = 120_000;
const SPAWN_PROTECT_MS = 3_000;
const MIN_MS = 60_000;

function distSq(ax, az, bx, bz) {
  const dx = Number(ax) - Number(bx);
  const dz = Number(az) - Number(bz);
  return dx * dx + dz * dz;
}

/** Compute deterministic UTC window state for an event definition at epoch `nowMs`. */
export function computeScheduleWindow(def, nowMs, override = null) {
  const s = { ...def.schedule, ...(override ?? {}) };
  if (s.enabled === false) {
    return { enabled: false, state: 'closed', regStart: 0, startsAt: 0, endsAt: 0, nextAt: 0, cycleKey: 'disabled' };
  }
  const cycleMs = Math.max(2, Number(s.cycleMin ?? 60)) * MIN_MS;
  const offsetMs = Math.max(0, Number(s.offsetMin ?? 0)) * MIN_MS;
  const regMs = Math.max(1, Number(s.regMin ?? 10)) * MIN_MS;
  const matchMs = Math.max(MIN_MS, Number(s.matchMs ?? def.matchMs));

  const shifted = nowMs - offsetMs;
  const cycleIdx = Math.floor(shifted / cycleMs);
  const regStart = cycleIdx * cycleMs + offsetMs;
  const startsAt = regStart + regMs;     // registration closes & match starts
  const endsAt = startsAt + matchMs;
  const nextRegStart = (cycleIdx + 1) * cycleMs + offsetMs;

  let state;
  if (nowMs >= regStart && nowMs < startsAt) {
    state = 'registration';
  } else if (nowMs >= startsAt && nowMs < endsAt) {
    state = 'running';
  } else {
    state = 'scheduled';
  }
  return {
    enabled: true,
    state,
    regStart,
    startsAt: state === 'registration' ? startsAt : nextRegStart,
    matchStartsAt: startsAt,
    endsAt,
    nextAt: state === 'scheduled' ? nextRegStart : (state === 'running' ? nextRegStart : startsAt),
    cycleKey: `${def.id}:${cycleIdx}`,
  };
}

export function createArenaEngine(opts = {}) {
  const frame = opts.frame ?? (() => {});
  const log = opts.log ?? (() => {});
  const nowFn = opts.now ?? (() => Date.now());
  const grantReward = opts.grantReward ?? (async () => true);
  // Real same-socket zone transition hook (wired in server.js to arenaZoneTransfer / bolgeGecisi)
  const moveToZone = opts.moveToZone ?? null;
  const scheduleOverrides = opts.scheduleOverrides ?? {};
  const autoStartScheduler = opts.autoStartScheduler !== false;
  const schedule = opts.schedule ?? ((fn, ms) => {
    const t = setTimeout(fn, ms);
    if (typeof t.unref === 'function') t.unref();
    return t;
  });
  const cancelTimer = opts.cancelTimer ?? ((t) => { if (t) clearTimeout(t); });

  const queues = new Map();         // eventId -> Map<charIdStr, ws>
  const rooms = new Map();          // eventId -> active room
  const charToRoom = new Map();     // charIdStr -> eventId
  const lastClosedCycle = new Map();// eventId -> cycleKey already finalized
  let nextRoomId = 1;
  let tickTimer = null;

  function getWindow(def, nowMs = nowFn()) {
    return computeScheduleWindow(def, nowMs, scheduleOverrides[def.id]);
  }

  function activeRoomForChar(charId) {
    const eid = charToRoom.get(String(charId));
    return eid ? rooms.get(eid) ?? null : null;
  }

  function emitRefused(ws, evId, key, code = 'ERR_VALIDATION', startsAt = 0, count = 0) {
    frame(ws, 'event.queue', {
      id: evId,
      eventId: evId,
      state: 'refused',
      key,
      count,
      registered: count,
      registeredMe: false,
      startsAt,
    });
    frame(ws, 'event.error', { id: evId, key, code });
  }

  function listPayloadFor(ws) {
    const cid = String(ws.char?.id ?? '');
    const now = nowFn();
    return Object.values(ARENA_DEFS).map((def) => {
      const ov = scheduleOverrides[def.id];
      const w = getWindow(def, now);
      const q = queues.get(def.id) ?? new Map();
      const rm = rooms.get(def.id);
      let state = w.state;
      if (rm) state = rm.state === 'ended' ? 'scheduled' : 'running';
      else if (w.state === 'running' && lastClosedCycle.get(def.id) === w.cycleKey) {
        // Registration window closed without enough players — show closed/scheduled cleanly
        state = 'scheduled';
      }
      const minLv = Number(ov?.minLevel ?? def.minLevel);
      const maxLv = Number(ov?.maxLevel ?? def.maxLevel);
      const maxPl = Number(ov?.maxPlayers ?? def.maxPlayers);
      return {
        id: def.id,
        type: def.type,
        name: def.name,
        enabled: w.enabled,
        state,
        startsAt: rm ? rm.startsAt : w.startsAt,
        nextAt: rm ? w.nextAt : w.nextAt,
        endsAt: rm ? rm.endsAt : w.endsAt,
        minLevel: minLv,
        maxLevel: maxLv,
        maxPlayers: maxPl,
        entry: { minLevel: minLv, maxLevel: maxLv, maxPlayers: maxPl },
        matchSec: Math.round(def.matchMs / 1000),
        capturesToWin: def.capturesToWin,
        registered: q.size + (rm ? rm.players.size : 0),
        registeredMe: q.has(cid) || (rm ? rm.players.has(cid) : false),
        premiumOnly: false,
        party: false,
      };
    });
  }

  function sendRoom(rm, t, dFn) {
    for (const p of rm.players.values()) {
      if (p.ws && p.connected && p.ws.isAuthed) {
        const payload = typeof dFn === 'function' ? dFn(p) : dFn;
        frame(p.ws, t, payload);
      }
    }
  }

  /**
   * Matches scripts/event_ctf.gd:_on_match EXACTLY:
   *   - teams MUST be an ARRAY of { team, name, score, hasKey, helmet, members: [...] }
   *   - players ARRAY provides Survival Colosseum rankings/lives/eliminated
   */
  function buildMatchPayload(rm, viewer) {
    const def = rm.def;
    const now = nowFn();
    const timerTarget = rm.state === 'countdown' ? rm.startsAt : rm.endsAt;
    const timerMs = Math.max(0, timerTarget - now);

    const teamGroups = def.teamBased
      ? {
          blue: { team: 'blue', name: 'Blue Team', score: rm.scores.blue, hasKey: false, helmet: {}, members: [] },
          red: { team: 'red', name: 'Red Team', score: rm.scores.red, hasKey: false, helmet: {}, members: [] },
        }
      : {};
    const playersArr = [];
    let alive = 0;

    for (const p of rm.players.values()) {
      if (!p.eliminated && !p.dead) alive += 1;
      const member = {
        charId: p.charId,
        name: p.name,
        level: p.level,
        kills: p.kills,
        deaths: p.deaths,
        captures: p.captures,
        left: !p.connected,
        score: p.score,
      };
      if (def.teamBased && teamGroups[p.team]) {
        teamGroups[p.team].members.push(member);
        if (p.hasKey) teamGroups[p.team].hasKey = true;
      }
      playersArr.push({
        charId: p.charId,
        name: p.name,
        kills: p.kills,
        lives: p.eliminated ? 0 : 1,
        eliminated: p.eliminated,
        rank: null,
        gate: '',
      });
    }

    const teamsArr = def.teamBased ? [teamGroups.blue, teamGroups.red] : [];
    const carrying = rm.flags.some((f) => f.carrierCharId === viewer.charId);

    return {
      room: rm.roomId,
      eventId: def.id,
      type: def.type,
      arena: def.zoneId,
      state: rm.state,
      timerMs,
      startsAt: rm.startsAt,
      endsAt: rm.endsAt,
      capturesToWin: def.capturesToWin,
      respawnSec: def.respawnSec,
      alive,
      total: rm.players.size,
      you: {
        charId: viewer.charId,
        team: viewer.team,
        carrying,
        lives: viewer.eliminated ? 0 : 1,
        eliminated: viewer.eliminated,
        respawnInMs: viewer.dead && !viewer.eliminated ? def.respawnSec * 1000 : 0,
      },
      scores: def.teamBased ? { blue: rm.scores.blue, red: rm.scores.red } : { ffa: viewer.score },
      teams: teamsArr,       // ARRAY required by event_ctf.gd:525!
      players: playersArr,   // ARRAY required by event_ctf.gd:577!
      flags: rm.flags.map((f) => ({
        team: f.team,
        state: f.state,
        pole: f.pole,
        carrier: f.carrierCharId || '',
        x: f.x,
        z: f.z,
      })),
      gates: rm.gates.map((g) => ({ team: g.team, id: g.team, open: g.open })),
      keyHolder: [...rm.players.values()].filter((p) => p.hasKey).map((p) => p.charId),
    };
  }

  function broadcastMatch(rm) {
    sendRoom(rm, 'event.match', (p) => buildMatchPayload(rm, p));
  }

  function spawnPlayerAt(rm, p) {
    const def = rm.def;
    const pt = def.teamBased ? def.camps[p.team] : def.startPads[p.padIdx % def.startPads.length];
    p.dead = false;
    p.protectedUntil = nowFn() + SPAWN_PROTECT_MS;
    if (p.ws?.char) {
      p.ws.char.dead = false;
      p.ws.char.hp = Math.max(1, Number(p.ws.char.maxHp ?? p.ws.char.hp ?? 1000));
      p.ws.char.mp = Math.max(1, Number(p.ws.char.maxMp ?? p.ws.char.mp ?? 500));
    }
    if (p.ws && p.connected) {
      if (typeof moveToZone === 'function') {
        moveToZone(p.ws, def.zoneId, { x: pt.x, z: pt.z, y: pt.y ?? 0 }, { name: def.name, kind: 'field', isArena: true });
      } else if (p.ws.char) {
        p.ws.zoneId = def.zoneId;
        p.ws.char.x = pt.x;
        p.ws.char.z = pt.z;
        frame(p.ws, 'zone.transfer', { zoneId: def.zoneId });
      }
    }
  }

  function restorePlayerHome(p) {
    if (!p.ws?.char || !p.returnPos) return;
    p.ws.char.dead = false;
    p.ws.char.hp = Math.max(1, Number(p.ws.char.maxHp ?? p.ws.char.hp ?? 1000));
    if (p.connected && p.ws.isAuthed) {
      if (typeof moveToZone === 'function') {
        moveToZone(p.ws, p.returnPos.zoneId, { x: p.returnPos.x, z: p.returnPos.z, y: p.returnPos.y ?? 0 }, { isArena: false });
      } else {
        p.ws.zoneId = p.returnPos.zoneId;
        p.ws.char.x = p.returnPos.x;
        p.ws.char.z = p.returnPos.z;
        frame(p.ws, 'zone.transfer', { zoneId: p.returnPos.zoneId });
      }
    } else {
      p.ws.zoneId = p.returnPos.zoneId;
      p.ws.char.x = p.returnPos.x;
      p.ws.char.z = p.returnPos.z;
    }
  }

  function clearRoomTimers(rm) {
    cancelTimer(rm.countdownTimer);
    cancelTimer(rm.endTimer);
    rm.countdownTimer = null;
    rm.endTimer = null;
    for (const p of rm.players.values()) {
      cancelTimer(p.respawnTimer);
      p.respawnTimer = null;
    }
  }

  async function finishMatch(rm, optsEnd = {}) {
    if (rm.state === 'ended') return;
    rm.state = 'ended';
    clearRoomTimers(rm);
    const def = rm.def;
    const cancelled = Boolean(optsEnd.cancelled);
    let winner = optsEnd.winner ?? '';
    const reason = optsEnd.reason ?? (cancelled ? 'cancelled' : 'time_up');

    if (!cancelled && !winner) {
      if (def.teamBased) {
        if (rm.scores.blue > rm.scores.red) winner = 'blue';
        else if (rm.scores.red > rm.scores.blue) winner = 'red';
        else winner = 'draw';
      } else {
        const ranked = [...rm.players.values()].sort((a, b) => {
          if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
          if (b.score !== a.score) return b.score - a.score;
          return b.kills - a.kills;
        });
        winner = ranked[0]?.charId ?? 'draw';
      }
    }

    const ranking = [...rm.players.values()].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.kills - a.kills;
    });

    for (const p of rm.players.values()) {
      const rank = ranking.findIndex((x) => x.charId === p.charId) + 1;
      const isWin = !cancelled && ((def.teamBased && winner === p.team) || (!def.teamBased && winner === p.charId));
      const isDraw = !cancelled && winner === 'draw';
      const youOutcome = cancelled ? 'cancelled' : isWin ? 'win' : isDraw ? 'draw' : 'loss';
      const items = cancelled ? [] : isWin ? def.rewardWin : def.rewardLose;

      if (items.length > 0 && p.ws?.char) {
        for (const it of items) {
          try {
            await grantReward(p.ws.char.id, it.itemId, it.qty, `arena:${def.id}:${youOutcome}`);
          } catch (e) {
            log?.(`arena reward err (${def.id}/${p.charId}):`, String(e?.message ?? e).slice(0, 80));
          }
        }
      }

      if (p.connected && p.ws?.isAuthed) {
        frame(p.ws, 'event.end', {
          room: rm.roomId,
          eventId: def.id,
          result: {
            winner: winner || '',
            reason,
            cancelled,
            scores: def.teamBased ? { blue: rm.scores.blue, red: rm.scores.red } : { ffa: p.score },
            you: youOutcome,
            flagHeldBy: rm.flags.find((f) => f.state === 'pole')?.pole ?? '',
            rank,
          },
          stats: {
            kills: p.kills,
            deaths: p.deaths,
            captures: p.captures,
            returns: p.returns,
          },
          reward: { items, gold: 0, silk: 0, why: [youOutcome] },
          refund: null,
        });
      }
      charToRoom.delete(p.charId);
      restorePlayerHome(p);
    }
    rooms.delete(def.id);
    log?.(`arena ended: ${def.id} winner=${winner} reason=${reason}`);
  }

  function startMatchNow(rm) {
    if (rm.state !== 'countdown') return;
    rm.state = 'running';
    rm.startsAt = nowFn();
    rm.endsAt = rm.startsAt + rm.def.matchMs;
    broadcastMatch(rm);
    sendRoom(rm, 'event.event', { type: 'start', endsAt: rm.endsAt });
    rm.endTimer = schedule(() => {
      finishMatch(rm, { reason: 'time_up' }).catch(() => {});
    }, rm.def.matchMs);
  }

  function createRoomFromQueue(def, participants) {
    const now = nowFn();
    const flags = (def.flags ?? []).map((f) => ({
      team: f.team,
      homeX: f.homeX,
      homeZ: f.homeZ,
      x: f.homeX,
      z: f.homeZ,
      state: def.type === 'sook_ctf' ? 'white' : 'home',
      pole: '',
      carrierCharId: '',
    }));
    const gates = def.type === 'sook_ctf'
      ? [{ team: 'blue', open: false }, { team: 'red', open: false }]
      : [];
    const rm = {
      roomId: nextRoomId++,
      def,
      state: 'countdown',
      startsAt: now + def.countdownMs,
      endsAt: now + def.countdownMs + def.matchMs,
      scores: { blue: 0, red: 0 },
      players: new Map(),
      flags,
      gates,
      countdownTimer: null,
      endTimer: null,
    };

    let blueCount = 0;
    let redCount = 0;
    participants.forEach((pws, idx) => {
      const cid = String(pws.char.id);
      let team = 'ffa';
      if (def.teamBased) {
        if (blueCount <= redCount) { team = 'blue'; blueCount += 1; }
        else { team = 'red'; redCount += 1; }
      }
      const p = {
        charId: cid,
        name: String(pws.char.name ?? `P${cid}`),
        level: Number(pws.char.level ?? 1),
        ws: pws,
        connected: true,
        disconnectedAt: 0,
        team,
        padIdx: idx,
        kills: 0,
        deaths: 0,
        captures: 0,
        returns: 0,
        score: 0,
        dead: false,
        eliminated: false,
        hasKey: false,
        protectedUntil: 0,
        respawnTimer: null,
        returnPos: {
          zoneId: pws.zoneId || 'jangan_province',
          x: Number(pws.char.x ?? 9649),
          z: Number(pws.char.z ?? 1580),
          y: Number(pws.char.y ?? 0),
        },
      };
      rm.players.set(cid, p);
      charToRoom.set(cid, def.id);
      spawnPlayerAt(rm, p);
    });

    rooms.set(def.id, rm);
    broadcastMatch(rm);
    rm.countdownTimer = schedule(() => startMatchNow(rm), def.countdownMs);
    log?.(`arena created: ${def.id} room=${rm.roomId} players=${rm.players.size}`);
    return rm;
  }

  /**
   * Called every 1s by scheduler (and deterministically in tests!).
   * Closes registration windows, starts rooms if >= minPlayers, or cancels cleanly if < minPlayers.
   */
  function tickScheduler(nowMs = nowFn()) {
    for (const def of Object.values(ARENA_DEFS)) {
      const w = getWindow(def, nowMs);
      if (!w.enabled || w.state !== 'running') continue;
      if (rooms.has(def.id)) continue;
      if (lastClosedCycle.get(def.id) === w.cycleKey) continue;

      lastClosedCycle.set(def.id, w.cycleKey);
      const q = queues.get(def.id);
      if (!q || q.size === 0) continue;

      // Filter connected, authed, alive players still eligible
      const eligible = [];
      for (const [cid, pws] of q.entries()) {
        if (!pws?.isAuthed || !pws.char || pws.char.dead || activeRoomForChar(cid)) continue;
        eligible.push(pws);
      }
      q.clear();

      if (eligible.length < def.minPlayers) {
        log?.(`arena window skipped (${def.id}): ${eligible.length}/${def.minPlayers} players`);
        for (const pws of eligible) {
          // Reset e.me = false in APK v9 (event_ctf.gd:461) AND display exact refusal reason!
          frame(pws, 'event.queue', { id: def.id, eventId: def.id, state: 'unregistered', count: 0, startsAt: w.nextAt });
          frame(pws, 'event.error', { id: def.id, key: 'err.event.min_players', code: 'ERR_VALIDATION' });
        }
        continue;
      }

      const maxPl = Number(scheduleOverrides[def.id]?.maxPlayers ?? def.maxPlayers);
      const participants = eligible.slice(0, maxPl);
      const overflow = eligible.slice(maxPl);
      for (const pws of overflow) {
        emitRefused(pws, def.id, 'err.event.full', 'ERR_BUSY', w.nextAt, participants.length);
      }
      createRoomFromQueue(def, participants);
    }
  }

  function register(ws, d = {}) {
    const evId = String(d?.id ?? d?.eventId ?? '').trim();
    const def = ARENA_DEFS[evId];
    if (!def) return false;
    const cid = String(ws.char.id);
    const q = queues.get(evId) ?? new Map();
    queues.set(evId, q);
    const ov = scheduleOverrides[def.id];
    const w = getWindow(def);

    if (d?.cancel === true) {
      q.delete(cid);
      frame(ws, 'event.queue', {
        id: evId,
        eventId: evId,
        state: 'unregistered',
        count: q.size,
        registered: q.size,
        registeredMe: false,
        startsAt: w.startsAt,
      });
      return true;
    }

    if (!w.enabled || w.state !== 'registration' || rooms.has(evId)) {
      emitRefused(ws, evId, 'err.event.closed', 'ERR_VALIDATION', w.nextAt, q.size);
      return true;
    }
    if (activeRoomForChar(cid)) {
      emitRefused(ws, evId, 'err.event.already_in_match', 'ERR_BUSY', w.startsAt, q.size);
      return true;
    }
    if (ws.char?.dead) {
      emitRefused(ws, evId, 'err.busy.downed', 'ERR_DEAD', w.startsAt, q.size);
      return true;
    }
    if (ws.tezgahAcik || ws.ticaretAktif) {
      emitRefused(ws, evId, 'err.busy.stall_open', 'ERR_BUSY', w.startsAt, q.size);
      return true;
    }
    const minLv = Number(ov?.minLevel ?? def.minLevel);
    const maxLv = Number(ov?.maxLevel ?? def.maxLevel);
    const lv = Number(ws.char?.level ?? 1);
    if (lv < minLv || lv > maxLv) {
      emitRefused(ws, evId, 'err.event.level', 'ERR_REQ_LEVEL', w.startsAt, q.size);
      return true;
    }
    const maxPl = Number(ov?.maxPlayers ?? def.maxPlayers);
    if (q.size >= maxPl && !q.has(cid)) {
      emitRefused(ws, evId, 'err.event.full', 'ERR_BUSY', w.startsAt, q.size);
      return true;
    }
    q.set(cid, ws);
    frame(ws, 'event.queue', {
      id: evId,
      eventId: evId,
      state: 'registered',
      count: q.size,
      registered: q.size,
      registeredMe: true,
      startsAt: w.startsAt,
    });
    return true;
  }

  function leave(ws, d = {}) {
    const cid = String(ws.char.id);
    const rm = activeRoomForChar(cid);
    if (rm) {
      const p = rm.players.get(cid);
      if (p) {
        for (const f of rm.flags) {
          if (f.carrierCharId === cid) {
            f.state = 'dropped';
            f.carrierCharId = '';
            f.x = ws.char.x;
            f.z = ws.char.z;
            sendRoom(rm, 'event.event', { type: 'flag_dropped', team: f.team, charId: cid, reason: 'left' });
          }
        }
        cancelTimer(p.respawnTimer);
        rm.players.delete(cid);
        charToRoom.delete(cid);
        restorePlayerHome(p);
      }
      if (rm.players.size < rm.def.minPlayers && rm.state === 'running') {
        finishMatch(rm, { reason: 'forfeit', cancelled: rm.players.size === 0 }).catch(() => {});
      } else {
        broadcastMatch(rm);
      }
      return true;
    }
    return register(ws, { ...(d ?? {}), cancel: true });
  }

  function enter(ws, d = {}) {
    const evId = String(d?.id ?? d?.eventId ?? '').trim();
    const def = ARENA_DEFS[evId];
    if (!def) return false;
    const cid = String(ws.char.id);
    const existingForChar = activeRoomForChar(cid);
    if (existingForChar) {
      broadcastMatch(existingForChar);
      return true;
    }
    const w = getWindow(def);
    const q = queues.get(evId) ?? new Map();
    if (!w.enabled || w.state !== 'registration') {
      emitRefused(ws, evId, 'err.event.closed', 'ERR_VALIDATION', w.nextAt, q.size);
      return true;
    }
    if (rooms.has(evId)) {
      emitRefused(ws, evId, 'err.event.in_progress', 'ERR_BUSY', w.nextAt, q.size);
      return true;
    }
    if (!q.has(cid)) {
      register(ws, { id: evId });
    }
    if (q.size < def.minPlayers) {
      frame(ws, 'event.queue', {
        id: evId,
        eventId: evId,
        state: 'registered',
        count: q.size,
        need: def.minPlayers,
        startsAt: w.startsAt,
      });
      return true;
    }
    const maxPl = Number(scheduleOverrides[def.id]?.maxPlayers ?? def.maxPlayers);
    const participants = [...q.values()].slice(0, maxPl);
    for (const pws of participants) q.delete(String(pws.char.id));
    lastClosedCycle.set(def.id, w.cycleKey);
    createRoomFromQueue(def, participants);
    return true;
  }

  function handleFlag(ws) {
    const cid = String(ws.char.id);
    const rm = activeRoomForChar(cid);
    if (!rm || rm.state !== 'running' || !rm.def.teamBased) {
      frame(ws, 'event.error', { key: 'err.event.no_match', code: 'ERR_VALIDATION' });
      return true;
    }
    const p = rm.players.get(cid);
    if (!p || p.dead) {
      frame(ws, 'event.error', { key: 'err.busy.downed', code: 'ERR_DEAD' });
      return true;
    }
    const def = rm.def;
    const px = Number(ws.char.x ?? 0);
    const pz = Number(ws.char.z ?? 0);
    const ownCamp = def.camps[p.team];

    const carried = rm.flags.find((f) => f.carrierCharId === cid);
    if (carried) {
      if (distSq(px, pz, ownCamp.x, ownCamp.z) <= INTERACT_RANGE_U * INTERACT_RANGE_U) {
        carried.carrierCharId = '';
        carried.x = ownCamp.x;
        carried.z = ownCamp.z;
        if (def.type === 'sook_ctf') {
          carried.state = 'pole';
          carried.pole = p.team;
        } else {
          carried.state = 'home';
          carried.x = carried.homeX;
          carried.z = carried.homeZ;
        }
        p.captures += 1;
        p.score += 10;
        rm.scores[p.team] += 1;
        sendRoom(rm, 'event.event', { type: 'capture', team: p.team, charId: cid, name: p.name });
        broadcastMatch(rm);
        if (def.capturesToWin > 0 && rm.scores[p.team] >= def.capturesToWin) {
          finishMatch(rm, { winner: p.team, reason: 'capture_limit' }).catch(() => {});
        }
        return true;
      }
      frame(ws, 'event.error', { key: 'err.event.too_far_camp', code: 'ERR_RANGE' });
      return true;
    }

    for (const f of rm.flags) {
      if (f.carrierCharId) continue;
      if (distSq(px, pz, f.x, f.z) > INTERACT_RANGE_U * INTERACT_RANGE_U) continue;
      if (f.team === p.team && f.state === 'dropped') {
        f.state = 'home';
        f.x = f.homeX;
        f.z = f.homeZ;
        p.returns += 1;
        p.score += 3;
        sendRoom(rm, 'event.event', { type: 'flag_returned', team: f.team, charId: cid, reason: 'returned' });
        broadcastMatch(rm);
        return true;
      }
      if (f.team !== p.team) {
        if (def.type === 'sook_ctf' && f.state === 'pole' && f.pole === p.team) continue;
        f.state = 'carried';
        f.carrierCharId = cid;
        f.pole = '';
        sendRoom(rm, 'event.event', { type: 'flag_taken', team: f.team, charId: cid, name: p.name, carrySec: def.carrySec });
        broadcastMatch(rm);
        return true;
      }
    }
    frame(ws, 'event.error', { key: 'err.event.too_far_flag', code: 'ERR_RANGE' });
    return true;
  }

  function handleKey(ws) {
    const cid = String(ws.char.id);
    const rm = activeRoomForChar(cid);
    if (!rm || rm.state !== 'running' || rm.def.type !== 'sook_ctf') {
      frame(ws, 'event.error', { key: 'err.event.gate_locked', code: 'ERR_VALIDATION' });
      return true;
    }
    const p = rm.players.get(cid);
    if (!p || p.dead) return true;
    const gate = rm.gates.find((g) => g.team === p.team);
    if (gate && !gate.open) {
      gate.open = true;
      p.hasKey = true;
      sendRoom(rm, 'event.event', { type: 'gate_open', gate: p.team, team: p.team, charId: cid, name: p.name });
      broadcastMatch(rm);
    }
    return true;
  }

  function handleRevive(ws) {
    const cid = String(ws.char.id);
    const rm = activeRoomForChar(cid);
    if (!rm || rm.state !== 'running') return false;
    const p = rm.players.get(cid);
    if (!p || !p.dead) return true;
    if (!rm.def.teamBased && p.eliminated) {
      frame(ws, 'event.error', { key: 'err.event.eliminated', code: 'ERR_BUSY' });
      return true;
    }
    cancelTimer(p.respawnTimer);
    p.respawnTimer = null;
    spawnPlayerAt(rm, p);
    broadcastMatch(rm);
    return true;
  }

  function recordKill(killerWs, victimWs) {
    if (!killerWs?.char || !victimWs?.char) return false;
    const kId = String(killerWs.char.id);
    const vId = String(victimWs.char.id);
    const rm = activeRoomForChar(vId);
    if (!rm || rm.state !== 'running' || activeRoomForChar(kId) !== rm) return false;
    const kp = rm.players.get(kId);
    const vp = rm.players.get(vId);
    if (!kp || !vp || vp.dead) return false;
    if (nowFn() < vp.protectedUntil) return false;

    kp.kills += 1;
    kp.score += 2;
    vp.deaths += 1;
    vp.dead = true;
    if (vp.ws?.char) {
      vp.ws.char.dead = true;
      vp.ws.char.hp = 0;
    }

    for (const f of rm.flags) {
      if (f.carrierCharId === vId) {
        f.state = 'dropped';
        f.carrierCharId = '';
        f.x = Number(vp.ws?.char?.x ?? f.homeX);
        f.z = Number(vp.ws?.char?.z ?? f.homeZ);
        sendRoom(rm, 'event.event', { type: 'flag_dropped', team: f.team, charId: vId, reason: 'carrier_killed' });
      }
    }

    sendRoom(rm, 'event.event', {
      type: 'kill',
      killer: kId,
      killerName: kp.name,
      victim: vId,
      victimName: vp.name,
      team: kp.team,
    });

    if (!rm.def.teamBased) {
      vp.eliminated = true;
      const alive = [...rm.players.values()].filter((x) => !x.eliminated);
      broadcastMatch(rm);
      if (alive.length <= 1) {
        finishMatch(rm, { winner: alive[0]?.charId ?? kId, reason: 'last_standing' }).catch(() => {});
      }
      return true;
    }

    vp.respawnTimer = schedule(() => {
      if (rm.state === 'running' && vp.dead) {
        spawnPlayerAt(rm, vp);
        broadcastMatch(rm);
      }
    }, rm.def.respawnSec * 1000);
    broadcastMatch(rm);
    return true;
  }

  function onDisconnect(ws) {
    const cid = String(ws?.char?.id ?? '');
    if (!cid) return;
    for (const q of queues.values()) q.delete(cid);
    const rm = activeRoomForChar(cid);
    if (!rm) return;
    const p = rm.players.get(cid);
    if (!p) return;
    p.connected = false;
    p.disconnectedAt = nowFn();
    for (const f of rm.flags) {
      if (f.carrierCharId === cid) {
        f.state = 'dropped';
        f.carrierCharId = '';
        f.x = Number(ws.char?.x ?? f.homeX);
        f.z = Number(ws.char?.z ?? f.homeZ);
        sendRoom(rm, 'event.event', { type: 'flag_dropped', team: f.team, charId: cid, reason: 'disconnect' });
      }
    }
    broadcastMatch(rm);
  }

  function onReconnect(ws) {
    const cid = String(ws?.char?.id ?? '');
    if (!cid) return false;
    const rm = activeRoomForChar(cid);
    if (!rm) return false;
    const p = rm.players.get(cid);
    if (!p) return false;
    if (nowFn() - p.disconnectedAt > RECONNECT_GRACE_MS && p.disconnectedAt > 0) {
      leave(ws);
      return false;
    }
    p.ws = ws;
    p.connected = true;
    p.disconnectedAt = 0;
    const pt = rm.def.teamBased ? rm.def.camps[p.team] : rm.def.startPads[p.padIdx % rm.def.startPads.length];
    if (typeof moveToZone === 'function') {
      moveToZone(ws, rm.def.zoneId, { x: Number(ws.char?.x ?? pt.x), z: Number(ws.char?.z ?? pt.z), y: pt.y ?? 0 }, { name: rm.def.name, kind: 'field', isArena: true });
    }
    frame(ws, 'event.match', buildMatchPayload(rm, p));
    return true;
  }

  if (autoStartScheduler) {
    tickTimer = setInterval(() => {
      try { tickScheduler(nowFn()); } catch (e) { log?.('arena scheduler err:', String(e?.message ?? e).slice(0, 80)); }
    }, 1000);
    if (typeof tickTimer.unref === 'function') tickTimer.unref();
  }

  return {
    ARENA_DEFS,
    VALID_LIST_STATES,
    computeScheduleWindow: (evId, nowMs) => {
      const def = ARENA_DEFS[evId];
      return def ? getWindow(def, nowMs) : null;
    },
    tickScheduler,
    listPayloadFor,
    register,
    leave,
    enter,
    handleFlag,
    handleKey,
    handleRevive,
    recordKill,
    onDisconnect,
    onReconnect,
    startMatchNow: (evId) => { const rm = rooms.get(evId); if (rm) startMatchNow(rm); },
    finishMatch: (evId, optsEnd) => { const rm = rooms.get(evId); return rm ? finishMatch(rm, optsEnd) : Promise.resolve(); },
    activeRoomForChar,
    getRoom: (evId) => rooms.get(evId) ?? null,
    cleanup: () => {
      if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
      for (const rm of rooms.values()) clearRoomTimers(rm);
      rooms.clear();
      queues.clear();
      charToRoom.clear();
      lastClosedCycle.clear();
    },
  };
}
