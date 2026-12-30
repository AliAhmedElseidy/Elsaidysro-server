/**
 * sistem_arena.js — Authoritative Three-Arena Match Engine (CTF, Survival Colosseum, Sook CTF)
 *
 * Clean-room independent Node.js implementation matching the EXACT existing APK v9 wire contract
 * verified in scripts/event_ctf.gd (zero APK rebuild, zero AGPL code):
 *   c2s: event.list, event.register, event.leave, event.enter, event.flag, event.key, event.revive
 *   s2c: event.list, event.queue, event.transfer, event.match, event.event, event.end, event.error
 *
 * Coordinates come VERBATIM from APK v9 assets/data/zones.json (elsaidy_s6_p25_arenas.pck):
 *   - ctf_jangan        (zone: ctf)                Path Of Thunder Bird S camps (23930.25,8574.9 / 24201.6,8574.9)
 *   - survival_colosseum(zone: survival_colosseum) 10 verified startPads around (29232.01,2160.01)
 *   - sook_ctf          (zone: sook_ctf)           Blue (-30.57,-0.09) / Red (318.46,0.01), regionId 32777
 */

export const ARENA_DEFS = Object.freeze({
  ctf_jangan: {
    id: 'ctf_jangan',
    type: 'ctf',
    name: 'Capture The Flag',
    zone: 'ctf',
    minLevel: 20,
    maxLevel: 80,
    minPlayers: 2,
    maxPlayers: 32,
    countdownMs: 10_000,
    matchMs: 1_200_000,
    respawnSec: 5,
    capturesToWin: 5,
    carrySec: 60,
    teamBased: true,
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
  survival_colosseum: {
    id: 'survival_colosseum',
    type: 'survival',
    name: 'Survival Colosseum',
    zone: 'survival_colosseum',
    minLevel: 20,
    maxLevel: 80,
    minPlayers: 2,
    maxPlayers: 10,
    countdownMs: 10_000,
    matchMs: 600_000,
    respawnSec: 5,
    capturesToWin: 0,
    carrySec: 0,
    teamBased: false,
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
  sook_ctf: {
    id: 'sook_ctf',
    type: 'sook_ctf',
    name: 'Sook Capture the Flag',
    zone: 'sook_ctf',
    regionId: 32777,
    minLevel: 20,
    maxLevel: 80,
    minPlayers: 2,
    maxPlayers: 32,
    countdownMs: 10_000,
    matchMs: 1_200_000,
    respawnSec: 5,
    capturesToWin: 3,
    carrySec: 60,
    teamBased: true,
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
});

const INTERACT_RANGE_U = 18.0;
const RECONNECT_GRACE_MS = 120_000;
const SPAWN_PROTECT_MS = 3_000;

function distSq(ax, az, bx, bz) {
  const dx = Number(ax) - Number(bx);
  const dz = Number(az) - Number(bz);
  return dx * dx + dz * dz;
}

export function createArenaEngine(opts = {}) {
  const frame = opts.frame ?? (() => {});
  const log = opts.log ?? (() => {});
  const nowFn = opts.now ?? (() => Date.now());
  const grantReward = opts.grantReward ?? (async () => true); // wired to WebCharChest in opensro_parity
  const schedule = opts.schedule ?? ((fn, ms) => {
    const t = setTimeout(fn, ms);
    if (typeof t.unref === 'function') t.unref();
    return t;
  });
  const cancelTimer = opts.cancelTimer ?? ((t) => { if (t) clearTimeout(t); });

  const queues = new Map();       // eventId -> Map<charIdStr, ws>
  const rooms = new Map();        // eventId -> room state
  const charToRoom = new Map();   // charIdStr -> eventId
  let nextRoomId = 1;

  function activeRoomForChar(charId) {
    const eid = charToRoom.get(String(charId));
    return eid ? rooms.get(eid) ?? null : null;
  }

  function listPayloadFor(ws) {
    const cid = String(ws.char?.id ?? '');
    const now = nowFn();
    const hour = 3_600_000;
    const nextHour = Math.ceil(now / hour) * hour;
    return Object.values(ARENA_DEFS).map((def) => {
      const q = queues.get(def.id) ?? new Map();
      const rm = rooms.get(def.id);
      return {
        id: def.id,
        type: def.type,
        name: def.name,
        enabled: true,
        state: rm ? rm.state : (q.size > 0 ? 'registering' : 'scheduled'),
        startsAt: rm?.startsAt ?? nextHour,
        nextAt: nextHour,
        endsAt: rm?.endsAt ?? nextHour + def.matchMs,
        minLevel: def.minLevel,
        maxLevel: def.maxLevel,
        maxPlayers: def.maxPlayers,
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

  function buildMatchPayload(rm, viewer) {
    const def = rm.def;
    const now = nowFn();
    const timerTarget = rm.state === 'countdown' ? rm.startsAt : rm.endsAt;
    const timerMs = Math.max(0, timerTarget - now);

    const teams = def.teamBased
      ? {
          blue: { score: rm.scores.blue, members: [] },
          red: { score: rm.scores.red, members: [] },
        }
      : {
          ffa: { score: 0, members: [] },
        };

    let alive = 0;
    for (const p of rm.players.values()) {
      if (!p.eliminated && !p.dead) alive += 1;
      const m = {
        charId: p.charId,
        name: p.name,
        team: p.team,
        kills: p.kills,
        deaths: p.deaths,
        captures: p.captures,
        returns: p.returns,
        score: p.score,
        alive: !p.eliminated && !p.dead,
        hasKey: p.hasKey,
      };
      if (def.teamBased) {
        teams[p.team]?.members.push(m);
      } else {
        teams.ffa.members.push(m);
      }
    }

    return {
      room: rm.roomId,
      eventId: def.id,
      type: def.type,
      arena: def.zone,
      state: rm.state,
      timerMs,
      startsAt: rm.startsAt,
      endsAt: rm.endsAt,
      capturesToWin: def.capturesToWin,
      respawnSec: def.respawnSec,
      alive,
      total: rm.players.size,
      you: { charId: viewer.charId, team: viewer.team, score: viewer.score },
      scores: def.teamBased ? { blue: rm.scores.blue, red: rm.scores.red } : { ffa: viewer.score },
      teams,
      flags: rm.flags.map((f) => ({
        team: f.team,
        state: f.state,
        pole: f.pole,
        carrier: f.carrierCharId || '',
        x: f.x,
        z: f.z,
      })),
      gates: rm.gates.map((g) => ({ team: g.team, open: g.open })),
    };
  }

  function broadcastMatch(rm) {
    sendRoom(rm, 'event.match', (p) => buildMatchPayload(rm, p));
  }

  function spawnPlayerAt(rm, p) {
    const def = rm.def;
    let pt;
    if (def.teamBased) {
      pt = def.camps[p.team];
    } else {
      pt = def.startPads[p.padIdx % def.startPads.length];
    }
    if (p.ws?.char) {
      p.ws.zoneId = def.zone;
      p.ws.char.x = pt.x;
      p.ws.char.z = pt.z;
      p.ws.char.dead = false;
      p.ws.char.hp = Math.max(1, Number(p.ws.char.maxHp ?? p.ws.char.hp ?? 1000));
      p.ws.char.mp = Math.max(1, Number(p.ws.char.maxMp ?? p.ws.char.mp ?? 500));
    }
    p.dead = false;
    p.protectedUntil = nowFn() + SPAWN_PROTECT_MS;
    if (p.ws && p.connected) {
      frame(p.ws, 'event.transfer', {
        eventId: def.id,
        type: def.type,
        zone: def.zone,
        x: pt.x,
        z: pt.z,
        y: pt.y ?? 0,
        team: p.team,
        channel: 1,
        forced: true,
      });
    }
  }

  function restorePlayerHome(p) {
    if (!p.ws?.char || !p.returnPos) return;
    p.ws.zoneId = p.returnPos.zoneId;
    p.ws.char.x = p.returnPos.x;
    p.ws.char.z = p.returnPos.z;
    p.ws.char.dead = false;
    p.ws.char.hp = Math.max(1, Number(p.ws.char.maxHp ?? p.ws.char.hp ?? 1000));
    if (p.connected && p.ws.isAuthed) {
      frame(p.ws, 'event.transfer', {
        eventId: '',
        type: 'return',
        zone: p.returnPos.zoneId,
        x: p.returnPos.x,
        z: p.returnPos.z,
        y: p.returnPos.y ?? 0,
        forced: true,
      });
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
        // FFA Survival: last alive or highest score/kills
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

  function register(ws, d = {}) {
    const evId = String(d?.id ?? d?.eventId ?? '').trim();
    const def = ARENA_DEFS[evId];
    if (!def) return false;
    const cid = String(ws.char.id);
    const q = queues.get(evId) ?? new Map();
    queues.set(evId, q);

    if (d?.cancel === true) {
      q.delete(cid);
      frame(ws, 'event.queue', { eventId: evId, registered: q.size, registeredMe: false, count: q.size });
      return true;
    }

    if (activeRoomForChar(cid)) {
      frame(ws, 'event.error', { key: 'err.event.already_in_match', code: 'ERR_BUSY' });
      return true;
    }
    const lv = Number(ws.char?.level ?? 1);
    if (lv < def.minLevel || lv > def.maxLevel) {
      frame(ws, 'err', { code: 'ERR_REQ_LEVEL', key: 'err.event.level' });
      return true;
    }
    if (q.size >= def.maxPlayers && !q.has(cid)) {
      frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.event.full' });
      return true;
    }
    q.set(cid, ws);
    frame(ws, 'event.queue', { eventId: evId, registered: q.size, registeredMe: true, count: q.size });
    return true;
  }

  function leave(ws, d = {}) {
    const cid = String(ws.char.id);
    const rm = activeRoomForChar(cid);
    if (rm) {
      const p = rm.players.get(cid);
      if (p) {
        // Drop flag if carrying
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

  function enter(ws, d = {}) {
    const evId = String(d?.id ?? d?.eventId ?? '').trim();
    const def = ARENA_DEFS[evId];
    if (!def) return false;
    const cid = String(ws.char.id);
    if (activeRoomForChar(cid)) {
      const rm = activeRoomForChar(cid);
      broadcastMatch(rm);
      return true;
    }
    const existing = rooms.get(evId);
    if (existing) {
      frame(ws, 'event.error', { key: 'err.event.in_progress', code: 'ERR_BUSY' });
      return true;
    }
    const q = queues.get(evId) ?? new Map();
    if (!q.has(cid)) {
      register(ws, { eventId: evId });
    }
    if (q.size < def.minPlayers) {
      frame(ws, 'event.queue', {
        eventId: evId,
        registered: q.size,
        registeredMe: true,
        need: def.minPlayers,
        count: q.size,
      });
      return true;
    }
    const participants = [...q.values()].slice(0, def.maxPlayers);
    for (const pws of participants) q.delete(String(pws.char.id));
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

    // 1. If carrying a flag -> try capture at own camp!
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

    // 2. Try pickup enemy/neutral flag or return dropped own flag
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
        // Anti-exploit: in Sook CTF, a team cannot re-pick the neutral flag already mounted on its OWN pole!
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

    // Drop any carried flag at victim coordinates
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

    // Team CTF: schedule auto camp respawn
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
    frame(ws, 'event.match', buildMatchPayload(rm, p));
    return true;
  }

  return {
    ARENA_DEFS,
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
    cleanup: () => { for (const rm of rooms.values()) clearRoomTimers(rm); rooms.clear(); queues.clear(); charToRoom.clear(); },
  };
}
