import { createArenaEngine } from './sistem_arena.js';
/**
 * sistem_opensro_parity.js — Clean-room OpenSRO 1:1 gameplay parity handlers
 * preserving JOBSRO JSON/WSS PROTO=10 + Godot 4.7.2 client contracts.
 *
 * Implements:
 *   1. Berserk / Hwan gauge & activation (hwan.activate -> hwan.update + entity.hwan)
 *   2. Weapon/Skill Loadout presets (loadout.get / loadout.save -> loadout.cfg)
 *   3. Reward Chest / Mailbox (chest.list / chest.claim -> chest.list / claimed / claimedAll)
 *   4. Server-validated Trace & Autowalk (trace.start/stop, autowalk.start/stop)
 *   5. Event Schedule & Registration Queue (event.list/register/leave/enter/key/revive, unique.goActivity)
 *
 * ZERO AGPL code copied. All persistence uses additive SRO_WEB_GAME tables with
 * full in-memory fallback when SQL is absent.
 */

export const HWAN_MAX = 5;
export const HWAN_DRAIN_MS = 60_000;
export const HWAN_KILLS_PER_PIP = 3;
export const LOADOUT_MAX_BYTES = 16_384;
export const CHEST_MAX_ITEMS = 200;

const ISLENEN = new Set([
  'hwan.activate',
  'loadout.get', 'loadout.save',
  'chest.list', 'chest.claim',
  'trace.start', 'trace.stop',
  'autowalk.start', 'autowalk.stop',
  'event.list', 'event.register', 'event.leave', 'event.enter', 'event.flag', 'event.key', 'event.revive',
  'unique.goActivity', 'guildboss.join',
]);

function defaultEvents(nowMs) {
  const hour = 3_600_000;
  const nextHour = Math.ceil(nowMs / hour) * hour;
  return [
    {
      id: 'ctf_jangan',
      type: 'ctf',
      name: 'Capture The Flag',
      enabled: true,
      state: 'scheduled',
      startsAt: nextHour,
      nextAt: nextHour,
      endsAt: nextHour + 1_200_000,
      minLevel: 20,
      maxLevel: 80,
      maxPlayers: 32,
      matchSec: 1200,
      capturesToWin: 5,
      registered: 0,
      registeredMe: false,
      premiumOnly: false,
      party: false,
    },
    {
      id: 'zealot_hideout',
      type: 'solo_unique',
      name: 'Zealot Hideout',
      enabled: true,
      state: 'scheduled',
      startsAt: nextHour + hour,
      nextAt: nextHour + hour,
      endsAt: nextHour + hour + 1_800_000,
      minLevel: 40,
      maxLevel: 80,
      maxPlayers: 16,
      matchSec: 1800,
      registered: 0,
      registeredMe: false,
      premiumOnly: false,
      party: false,
    },
    {
      id: 'guild_boss',
      type: 'guild_boss',
      name: 'Guild Boss Raid',
      enabled: true,
      state: 'scheduled',
      startsAt: nextHour + 2 * hour,
      nextAt: nextHour + 2 * hour,
      endsAt: nextHour + 2 * hour + 1_800_000,
      minLevel: 30,
      maxLevel: 80,
      maxPlayers: 50,
      matchSec: 1800,
      registered: 0,
      registeredMe: false,
      premiumOnly: false,
      party: false,
    },
  ];
}

export function kur(ctx) {
  let { web, sql } = ctx;
  const {
    frame, broadcast, log, envanterPayload, envanterKaydet,
    yurunebilirNokta, istemciler, now: nowFn = () => Date.now(),
    olumKancasiEkle, bacakKur, bacakDurdur, oyuncuHizi, bolgeTanimi,
    sistemOrnegi,
    arenaZoneTransfer,
  } = ctx;

  // In-memory state (works standalone & in unit tests)
  const hwanState = new Map();       // charId -> { count, kills, on, until, timer }
  const memLoadouts = new Map();     // charId -> cfg object
  const memChest = new Map();        // charId -> Array<{ id, itemId, qty, plus, stack, source, sentAt }>
  let nextChestId = 1;
  const eventRegs = new Map();       // eventId -> Set<charId>
  const arena = createArenaEngine({
    frame,
    log,
    now: nowFn,
    moveToZone: typeof arenaZoneTransfer === 'function' ? arenaZoneTransfer : null,
    autoStartScheduler: ctx.autoStartScheduler !== false,
    scheduleOverrides: ctx.arenaScheduleOverrides ?? {},
    grantReward: async (charId, itemId, qty, source) => {
      if (web && sql && Number.isInteger(Number(charId)) && Number(charId) > 0 && (await semayiKur())) {
        await web.request()
          .input('c', sql.Int, Number(charId))
          .input('i', sql.VarChar(80), String(itemId))
          .input('q', sql.Int, Math.max(1, Number(qty) || 1))
          .input('p', sql.TinyInt, 0)
          .input('sj', sql.NVarChar(sql.MAX), JSON.stringify({ id: itemId, qty, plus: 0 }))
          .input('s', sql.NVarChar(80), String(source || 'arena'))
          .query('INSERT INTO dbo.WebCharChest (CharID, ItemId, Qty, Plus, StackJson, Source) VALUES (@c, @i, @q, @p, @sj, @s)');
        return true;
      }
      const cidNum = Number(charId);
      const arr = memChest.get(cidNum) ?? [];
      arr.push({ id: nextChestId++, itemId, qty, plus: 0, stack: { id: itemId, qty, plus: 0 }, source, sentAt: new Date(nowFn()).toISOString() });
      memChest.set(cidNum, arr);
      return true;
    },
  });
  const activeTraces = new Map();    // entityId -> targetEntityId
  let schemaReady = false;

  function webBagla(w, s) { web = w; sql = s; schemaReady = false; }

  async function semayiKur() {
    if (schemaReady) return true;
    if (!web || !sql) return false;
    try {
      await web.request().query(`
        IF OBJECT_ID('dbo.WebCharLoadout', 'U') IS NULL
          CREATE TABLE dbo.WebCharLoadout (
            CharID INT NOT NULL PRIMARY KEY,
            CfgJson NVARCHAR(MAX) NOT NULL,
            UpdatedAt DATETIME2(3) NOT NULL DEFAULT (SYSUTCDATETIME())
          );
        IF OBJECT_ID('dbo.WebCharChest', 'U') IS NULL
          CREATE TABLE dbo.WebCharChest (
            ChestID BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
            CharID INT NOT NULL,
            ItemId VARCHAR(80) NOT NULL,
            Qty INT NOT NULL DEFAULT (1),
            Plus TINYINT NOT NULL DEFAULT (0),
            StackJson NVARCHAR(MAX) NOT NULL,
            Source NVARCHAR(80) NOT NULL DEFAULT ('reward'),
            SentAt DATETIME2(3) NOT NULL DEFAULT (SYSUTCDATETIME()),
            ClaimedAt DATETIME2(3) NULL
          );
      `);
      schemaReady = true;
      return true;
    } catch (e) {
      log?.('opensro_parity sema hatasi:', String(e?.message ?? e).slice(0, 120));
      return false;
    }
  }

  // ------------------------------------------------------------------ 1. Berserk / Hwan
  function getHwan(charId) {
    const k = String(charId);
    let st = hwanState.get(k);
    if (!st) {
      st = { count: 0, kills: 0, on: false, until: 0, timer: null };
      hwanState.set(k, st);
    }
    if (st.on && st.until > 0 && nowFn() >= st.until) {
      st.on = false;
      st.until = 0;
      if (st.timer) { clearTimeout(st.timer); st.timer = null; }
    }
    return st;
  }

  function emitHwan(ws, st, broadcastChange = false) {
    frame(ws, 'hwan.update', {
      count: st.count,
      max: HWAN_MAX,
      on: st.on,
      until: st.on ? st.until : 0,
    });
    if (broadcastChange && ws.zoneId) {
      broadcast(ws.zoneId, 'entity.hwan', { id: ws.entityId, hwanOn: st.on }, null);
    }
  }

  function handleHwanActivate(ws, q) {
    if (ws.char?.dead) {
      frame(ws, 'err', { code: 'ERR_DEAD', key: 'err.busy.downed', ...(q !== undefined ? { q } : {}) });
      return true;
    }
    const st = getHwan(ws.char.id);
    if (st.on) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.hwan.active', ...(q !== undefined ? { q } : {}) });
      return true;
    }
    if (st.count < HWAN_MAX) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.hwan.not_ready', ...(q !== undefined ? { q } : {}) });
      return true;
    }
    st.count = 0;
    st.kills = 0;
    st.on = true;
    st.until = nowFn() + HWAN_DRAIN_MS;
    if (st.timer) clearTimeout(st.timer);
    st.timer = setTimeout(() => {
      const cur = hwanState.get(String(ws.char?.id));
      if (!cur || !cur.on) return;
      cur.on = false;
      cur.until = 0;
      cur.timer = null;
      if (ws.isAuthed) {
        emitHwan(ws, cur, true);
        try { sistemOrnegi?.('binek-pet')?.hizTazele?.(ws); } catch { /* modul yok */ }
      }
    }, HWAN_DRAIN_MS);
    if (typeof st.timer.unref === 'function') st.timer.unref();
    emitHwan(ws, st, true);
    try { sistemOrnegi?.('binek-pet')?.hizTazele?.(ws); } catch { /* modul yok */ }
    return true;
  }

  function onMonsterKill(ws) {
    if (!ws?.char?.id) return;
    const st = getHwan(ws.char.id);
    if (st.on || st.count >= HWAN_MAX) return;
    st.kills += 1;
    if (st.kills >= HWAN_KILLS_PER_PIP) {
      st.kills = 0;
      st.count = Math.min(HWAN_MAX, st.count + 1);
      emitHwan(ws, st, false);
    }
  }

  if (typeof olumKancasiEkle === 'function') {
    olumKancasiEkle((ws) => onMonsterKill(ws), 'opensro_parity_hwan');
  }

  // ------------------------------------------------------------------ 2. Loadout Presets
  async function handleLoadoutGet(ws) {
    const cid = Number(ws.char.id);
    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      try {
        const r = await web.request().input('c', sql.Int, cid)
          .query('SELECT CfgJson FROM dbo.WebCharLoadout WHERE CharID = @c');
        if (r.recordset?.[0]?.CfgJson) {
          const cfg = JSON.parse(r.recordset[0].CfgJson);
          memLoadouts.set(cid, cfg);
          frame(ws, 'loadout.cfg', { cfg });
          return;
        }
      } catch (e) {
        log?.('opensro_parity loadout.get:', String(e?.message ?? e).slice(0, 100));
      }
    }
    frame(ws, 'loadout.cfg', { cfg: memLoadouts.get(cid) ?? null });
  }

  async function handleLoadoutSave(ws, d) {
    const cid = Number(ws.char.id);
    const cfg = d?.cfg;
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.loadout.invalid' });
      return;
    }
    const json = JSON.stringify(cfg);
    if (json.length > LOADOUT_MAX_BYTES) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.loadout.too_large' });
      return;
    }
    memLoadouts.set(cid, JSON.parse(json));
    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      try {
        await web.request()
          .input('c', sql.Int, cid)
          .input('j', sql.NVarChar(sql.MAX), json)
          .query(`
            MERGE dbo.WebCharLoadout AS t
            USING (SELECT @c AS CharID) AS s ON t.CharID = s.CharID
            WHEN MATCHED THEN UPDATE SET CfgJson = @j, UpdatedAt = SYSUTCDATETIME()
            WHEN NOT MATCHED THEN INSERT (CharID, CfgJson) VALUES (@c, @j);
          `);
      } catch (e) {
        log?.('opensro_parity loadout.save:', String(e?.message ?? e).slice(0, 100));
      }
    }
    frame(ws, 'loadout.cfg', { cfg: memLoadouts.get(cid) });
  }

  // ------------------------------------------------------------------ 3. Reward Chest
  async function listChestRows(cid) {
    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      try {
        const r = await web.request().input('c', sql.Int, cid).query(`
          SELECT TOP ${CHEST_MAX_ITEMS} ChestID, ItemId, Qty, Plus, StackJson, Source, SentAt
          FROM dbo.WebCharChest
          WHERE CharID = @c AND ClaimedAt IS NULL
          ORDER BY SentAt DESC
        `);
        return (r.recordset ?? []).map((row) => ({
          id: Number(row.ChestID),
          itemId: row.ItemId,
          qty: Number(row.Qty ?? 1),
          plus: Number(row.Plus ?? 0),
          source: row.Source ?? 'reward',
          sentAt: row.SentAt ? new Date(row.SentAt).getTime() : nowFn(),
          stack: (() => { try { return JSON.parse(row.StackJson); } catch { return { itemId: row.ItemId, qty: Number(row.Qty ?? 1) }; } })(),
        }));
      } catch (e) {
        log?.('opensro_parity chest.list:', String(e?.message ?? e).slice(0, 100));
      }
    }
    return [...(memChest.get(cid) ?? [])];
  }

  async function addChestItem(charId, stack, source = 'reward') {
    const cid = Number(charId);
    if (!stack?.itemId) return null;
    const qty = Math.max(1, Math.trunc(Number(stack.qty ?? 1)));
    const plus = Math.max(0, Math.trunc(Number(stack.plus ?? 0)));
    const cleanStack = { ...stack, itemId: String(stack.itemId), qty };
    if (plus > 0) cleanStack.plus = plus;

    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      try {
        const r = await web.request()
          .input('c', sql.Int, cid)
          .input('item', sql.VarChar(80), cleanStack.itemId)
          .input('q', sql.Int, qty)
          .input('p', sql.TinyInt, plus)
          .input('j', sql.NVarChar(sql.MAX), JSON.stringify(cleanStack))
          .input('src', sql.NVarChar(80), String(source).slice(0, 80))
          .query(`
            INSERT INTO dbo.WebCharChest (CharID, ItemId, Qty, Plus, StackJson, Source)
            VALUES (@c, @item, @q, @p, @j, @src);
            SELECT SCOPE_IDENTITY() AS id;
          `);
        return Number(r.recordset[0].id);
      } catch (e) {
        log?.('opensro_parity addChestItem:', String(e?.message ?? e).slice(0, 100));
      }
    }
    const list = memChest.get(cid) ?? [];
    const id = nextChestId++;
    list.push({ id, itemId: cleanStack.itemId, qty, plus, stack: cleanStack, source, sentAt: nowFn() });
    memChest.set(cid, list);
    return id;
  }

  function insertIntoBag(ch, stack) {
    if (!Array.isArray(ch.bag)) ch.bag = [];
    const emptyIdx = ch.bag.findIndex((s) => !s);
    if (emptyIdx >= 0) {
      ch.bag[emptyIdx] = { ...stack };
      return true;
    }
    return false;
  }

  async function markChestClaimed(cid, chestId) {
    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      const r = await web.request()
        .input('c', sql.Int, cid)
        .input('id', sql.BigInt, String(chestId))
        .query(`
          UPDATE dbo.WebCharChest
          SET ClaimedAt = SYSUTCDATETIME()
          WHERE CharID = @c AND ChestID = @id AND ClaimedAt IS NULL;
          SELECT @@ROWCOUNT AS affected;
        `);
      return Number(r.recordset?.[0]?.affected ?? 0) === 1;
    }
    const list = memChest.get(cid) ?? [];
    const idx = list.findIndex((x) => Number(x.id) === Number(chestId));
    if (idx < 0) return false;
    list.splice(idx, 1);
    return true;
  }

  async function handleChestList(ws) {
    const cid = Number(ws.char.id);
    const rows = await listChestRows(cid);
    frame(ws, 'chest.list', {
      items: rows.map(({ id, itemId, qty, plus, source, sentAt }) => ({ id, itemId, qty, plus, source, sentAt })),
    });
  }

  async function handleChestClaim(ws, d, q) {
    const cid = Number(ws.char.id);
    if (ws.char?.dead) {
      frame(ws, 'err', { code: 'ERR_DEAD', key: 'err.busy.downed', ...(q !== undefined ? { q } : {}) });
      return;
    }
    if (ws.tezgahAcik || ws.ticaretAktif) {
      frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.busy.stall_open', ...(q !== undefined ? { q } : {}) });
      return;
    }
    const rows = await listChestRows(cid);
    if (d?.all === true) {
      let claimed = 0;
      let left = 0;
      for (const row of rows) {
        if (insertIntoBag(ws.char, row.stack)) {
          const ok = await markChestClaimed(cid, row.id);
          if (ok) claimed++;
          else left++;
        } else {
          left++;
        }
      }
      if (claimed > 0) {
        if (typeof envanterPayload === 'function') frame(ws, 'inv.update', envanterPayload(ws.char));
        envanterKaydet?.(ws.char);
      }
      frame(ws, 'chest.claimedAll', { claimed, left });
      return;
    }

    const reqId = Number(d?.id);
    if (!Number.isInteger(reqId) || reqId <= 0) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.chest.not_found', ...(q !== undefined ? { q } : {}) });
      return;
    }
    const target = rows.find((r) => Number(r.id) === reqId);
    if (!target) {
      frame(ws, 'err', { code: 'ERR_NOT_FOUND', key: 'err.chest.not_found', ...(q !== undefined ? { q } : {}) });
      return;
    }
    if (!insertIntoBag(ws.char, target.stack)) {
      frame(ws, 'err', { code: 'ERR_BAG_FULL', key: 'err.inventory_full', ...(q !== undefined ? { q } : {}) });
      return;
    }
    const ok = await markChestClaimed(cid, reqId);
    if (!ok) {
      frame(ws, 'err', { code: 'ERR_NOT_FOUND', key: 'err.chest.not_found', ...(q !== undefined ? { q } : {}) });
      return;
    }
    if (typeof envanterPayload === 'function') frame(ws, 'inv.update', envanterPayload(ws.char));
    envanterKaydet?.(ws.char);
    frame(ws, 'chest.claimed', { id: reqId });
  }

  // ------------------------------------------------------------------ 4. Trace & Autowalk
  function findPlayerByEntity(zoneId, targetId) {
    const id = Number(targetId);
    if (!Number.isInteger(id) || id <= 0) return null;
    for (const c of (istemciler?.() ?? [])) {
      if (c?.isAuthed && c.zoneId === zoneId && c.entityId === id) return c;
    }
    return null;
  }

  function handleTraceStart(ws, d) {
    if (ws.char?.dead || ws.tezgahAcik) {
      frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.event.locked' });
      return true;
    }
    const targetId = Number(d?.targetId);
    const tgt = findPlayerByEntity(ws.zoneId, targetId);
    if (!tgt || tgt === ws || tgt.char?.dead) {
      frame(ws, 'err', { code: 'ERR_NOT_FOUND', key: 'err.ERR_NOT_FOUND' });
      return true;
    }
    activeTraces.set(ws.entityId, tgt.entityId);
    frame(ws, 'trace.ok', { targetId: tgt.entityId });
    return true;
  }

  function handleTraceStop(ws) {
    activeTraces.delete(ws.entityId);
    frame(ws, 'trace.stop', {});
    return true;
  }

  function handleAutowalkStart(ws, d) {
    if (ws.char?.dead || ws.tezgahAcik) {
      frame(ws, 'autowalk.end', { reason: 'blocked' });
      return true;
    }
    if (ctx.isMurderer?.(ws)) {
      frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.autowalk.murderer' });
      frame(ws, 'autowalk.end', { reason: 'murderer' });
      return true;
    }
    if (sistemOrnegi?.('beceri')?.hareketKilidi?.(ws)) {
      frame(ws, 'autowalk.end', { reason: 'blocked' });
      return true;
    }
    let x = Number(d?.x);
    let z = Number(d?.z);
    const zone = String(d?.zone ?? ws.zoneId ?? '');
    if (!Number.isFinite(x) || !Number.isFinite(z)) {
      frame(ws, 'autowalk.end', { reason: 'invalid' });
      return true;
    }
    if (zone && zone !== ws.zoneId) {
      frame(ws, 'autowalk.end', { reason: 'different_zone' });
      return true;
    }
    const sinir = bolgeTanimi?.(ws.zoneId)?.boundsU;
    if (sinir) {
      x = Math.min(Math.max(x, sinir.minX + 0.5), sinir.maxX - 0.5);
      z = Math.min(Math.max(z, sinir.minZ + 0.5), sinir.maxZ - 0.5);
    }
    if (typeof bacakKur === 'function') {
      const speed = typeof oyuncuHizi === 'function' ? oyuncuHizi(ws) : 7.5;
      const mv = bacakKur(ws.char, ws.zoneId, x, z, speed, yurunebilirNokta);
      if (mv) {
        const kare = { id: ws.entityId, ...mv };
        frame(ws, 'entity.move', kare);
        broadcast(ws.zoneId, 'entity.move', kare, ws);
      }
    }
    frame(ws, 'autowalk.route', { zone: ws.zoneId, x, z });
    return true;
  }

  function handleAutowalkStop(ws) {
    if (typeof bacakDurdur === 'function') bacakDurdur(ws.char);
    frame(ws, 'autowalk.end', { reason: 'cancelled' });
    return true;
  }

  // ------------------------------------------------------------------ 5. Event Schedule & Queue
  function buildEventsFor(ws) {
    const cid = String(ws.char?.id ?? '');
    const liveArenas = arena.listPayloadFor(ws);
    const arenaIds = new Set(liveArenas.map((a) => a.id));
    const others = defaultEvents(nowFn()).filter((e) => !arenaIds.has(e.id)).map((ev) => {
      const set = eventRegs.get(ev.id) ?? new Set();
      return { ...ev, registered: set.size, registeredMe: set.has(cid) };
    });
    return [...liveArenas, ...others];
  }

  function handleEventList(ws) {
    frame(ws, 'event.list', { events: buildEventsFor(ws), offline: false });
    return true;
  }

  function handleEventRegister(ws, d) {
    if (arena.register(ws, d)) return true;
    const evId = String(d?.id ?? d?.eventId ?? '').trim();
    const ev = defaultEvents(nowFn()).find((e) => e.id === evId);
    if (!ev) {
      frame(ws, 'err', { code: 'ERR_NOT_FOUND', key: 'err.event.closed' });
      return true;
    }
    const lv = Number(ws.char?.level ?? 1);
    if (lv < ev.minLevel || lv > ev.maxLevel) {
      frame(ws, 'err', { code: 'ERR_REQ_LEVEL', key: 'err.event.level' });
      return true;
    }
    const set = eventRegs.get(ev.id) ?? new Set();
    const cid = String(ws.char.id);
    if (d?.cancel === true) {
      set.delete(cid);
    } else if (set.size >= ev.maxPlayers && !set.has(cid)) {
      frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.event.full' });
      return true;
    } else {
      set.add(cid);
    }
    eventRegs.set(ev.id, set);
    frame(ws, 'event.queue', {
      id: ev.id,
      eventId: ev.id,
      state: set.has(cid) ? 'registered' : 'unregistered',
      startsAt: ev.startsAt,
      registered: set.size,
      registeredMe: set.has(cid),
      count: set.size,
    });
    return true;
  }

  function mesaj(ws, t, d, q) {
    if (!ISLENEN.has(t)) return false;
    if (!ws?.isAuthed || !ws.char) return false;
    switch (t) {
      case 'hwan.activate':
        return handleHwanActivate(ws, q);
      case 'loadout.get':
        handleLoadoutGet(ws).catch((e) => log?.('loadout.get err:', String(e.message).slice(0, 80)));
        return true;
      case 'loadout.save':
        handleLoadoutSave(ws, d ?? {}).catch((e) => log?.('loadout.save err:', String(e.message).slice(0, 80)));
        return true;
      case 'chest.list':
        handleChestList(ws).catch((e) => log?.('chest.list err:', String(e.message).slice(0, 80)));
        return true;
      case 'chest.claim':
        handleChestClaim(ws, d ?? {}, q).catch((e) => log?.('chest.claim err:', String(e.message).slice(0, 80)));
        return true;
      case 'trace.start':
        return handleTraceStart(ws, d ?? {});
      case 'trace.stop':
        return handleTraceStop(ws);
      case 'autowalk.start':
        return handleAutowalkStart(ws, d ?? {});
      case 'autowalk.stop':
        return handleAutowalkStop(ws);
      case 'event.list':
        return handleEventList(ws);
      case 'event.register':
        return handleEventRegister(ws, d ?? {});
      case 'event.leave':
        if (arena.leave(ws, d ?? {})) return true;
        return handleEventRegister(ws, { ...(d ?? {}), cancel: true });
      case 'event.enter':
        if (arena.enter(ws, d ?? {})) return true;
        frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.event.closed' });
        return true;
      case 'unique.goActivity':
      case 'guildboss.join':
        frame(ws, 'err', { code: 'ERR_NOT_FOUND', key: 'err.event.closed' });
        return true;
      case 'event.flag':
        return arena.handleFlag(ws);
      case 'event.key':
        return arena.handleKey(ws);
      case 'event.revive':
        if (arena.handleRevive(ws)) return true;
        frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.event.closed' });
        return true;
      default:
        return false;
    }
  }

  function selfAlanlari(ch) {
    if (!ch?.id) return {};
    const st = getHwan(ch.id);
    return {
      remainHwanCount: st.count,
      hwanMax: HWAN_MAX,
      hwanOn: st.on,
      hwanUntil: st.on ? st.until : 0,
    };
  }

  function ayril(ws) {
    activeTraces.delete(ws?.entityId);
    const cid = ws?.char?.id;
    if (cid !== undefined) {
      const st = hwanState.get(String(cid));
      if (st?.timer) { clearTimeout(st.timer); st.timer = null; }
      for (const set of eventRegs.values()) set.delete(String(cid));
    }
  }

  return {
    mesaj,
    webBagla,
    selfAlanlari,
    ayril,
    // Public helpers for tests & future modules
    arena,
    arenaKill: (k, v) => arena.recordKill(k, v),
    arenaDisconnect: (ws) => arena.onDisconnect(ws),
    arenaReconnect: (ws) => arena.onReconnect(ws),
    hwanCarpan: (ws) => (ws?.char?.id && getHwan(ws.char.id).on ? 1.5 : 1.0),
    hwanDurum: (ws) => {
      if (!ws?.char?.id) return { on: false, until: 0, remainingMs: 0 };
      const st = getHwan(ws.char.id);
      const rem = st.on && st.until > 0 ? Math.max(0, st.until - nowFn()) : 0;
      return { on: !!st.on, until: st.on ? st.until : 0, remainingMs: rem };
    },
    hwanBitir: (ws) => {
      if (!ws?.char?.id) return false;
      const st = getHwan(ws.char.id);
      if (!st.on) return false;
      st.on = false;
      st.until = 0;
      if (st.timer) { clearTimeout(st.timer); st.timer = null; }
      if (ws.isAuthed) {
        emitHwan(ws, st, true);
        try { sistemOrnegi?.('binek-pet')?.hizTazele?.(ws); } catch { /* modul yok */ }
      }
      return true;
    },
    hwanEkle: (ws, pips = 1) => {
      if (!ws?.char?.id) return;
      const st = getHwan(ws.char.id);
      st.count = Math.max(0, Math.min(HWAN_MAX, st.count + pips));
      emitHwan(ws, st, false);
    },
    addChestItem,
    onMonsterKill,
  };
}

export default { kur };
