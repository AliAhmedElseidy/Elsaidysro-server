/**
 * Phase 16 — Verified Client Compatibility Module (ESM)
 * Strictly additive handlers matching verified JOBSRO v8 APK packet contracts:
 *   - friend.{list,add,remove}     -> WebFriends (additive SQL table)
 *   - block.{list,add,remove}      -> WebBlocks  (additive SQL table)
 *   - party.resync                 -> re-emits party.update via sistem_parti
 *   - party.assist                 -> sends leader targetId via party.assist
 *   - unique.status.{open,close}   -> unique.status from dirilis-unique timers
 *   - rank.list                    -> top 50 read-only leaderboard (player/rich/guild)
 *   - settings.save                -> WebCharSettings (additive SQL table)
 *   - view.players                 -> clamps & echoes player visibility cap
 *   - world.logout.cancel          -> clears ws.cikisIstendi flag
 *   - client.diag / world.ready    -> structured sanitized telemetry sink
 *
 * ZERO changes to existing WebSocialLink / WebCharUi / vSRO tables.
 */

const ISLENEN = new Set([
  'friend.list', 'friend.add', 'friend.remove',
  'block.list', 'block.add', 'block.remove',
  'party.resync', 'party.assist',
  'unique.status.open', 'unique.status.close',
  'rank.list', 'settings.save', 'view.players',
  'world.logout.cancel', 'client.diag', 'world.ready',
]);

function normName(s) {
  return String(s ?? '').trim().slice(0, 16);
}

export function kur(ctx) {
  const { frame, log, web, sql, SHARD, sistemOrnegi, istemciler, now } = ctx;
  const shardDb = SHARD || 'SRO_VT_SHARD';
  let semaHazir = false;
  let semaPromise = null;
  const memFriends = new Map(); // charId -> Map(lc -> displayName)
  const memBlocks = new Map();  // charId -> Map(lc -> displayName)
  const rankCache = new Map();  // type -> { at, payload }
  const uniqueSubs = new Set(); // ws

  async function semayiKur() {
    if (semaHazir || !web || !sql) return semaHazir;
    if (semaPromise) return semaPromise;
    semaPromise = (async () => {
      await web.request().query(`
        IF OBJECT_ID('dbo.WebFriends', 'U') IS NULL
          CREATE TABLE dbo.WebFriends (
            CharID int NOT NULL,
            TargetName nvarchar(32) NOT NULL,
            TargetNameLC nvarchar(32) NOT NULL,
            createdAt datetime NOT NULL DEFAULT GETDATE(),
            CONSTRAINT PK_WebFriends PRIMARY KEY (CharID, TargetNameLC)
          );
        IF OBJECT_ID('dbo.WebBlocks', 'U') IS NULL
          CREATE TABLE dbo.WebBlocks (
            CharID int NOT NULL,
            TargetName nvarchar(32) NOT NULL,
            TargetNameLC nvarchar(32) NOT NULL,
            createdAt datetime NOT NULL DEFAULT GETDATE(),
            CONSTRAINT PK_WebBlocks PRIMARY KEY (CharID, TargetNameLC)
          );
        IF OBJECT_ID('dbo.WebCharSettings', 'U') IS NULL
          CREATE TABLE dbo.WebCharSettings (
            CharID int NOT NULL PRIMARY KEY,
            SettingsJson nvarchar(MAX) NOT NULL,
            updatedAt datetime NOT NULL DEFAULT GETDATE()
          );
      `);
      semaHazir = true;
      return true;
    })().catch((e) => {
      log?.('p16-compat sema hatasi:', String(e?.message ?? e).slice(0, 120));
      semaPromise = null;
      return false;
    });
    return semaPromise;
  }

  function onlineNames() {
    const set = new Set();
    const list = typeof istemciler === 'function' ? istemciler() : [];
    for (const c of list) {
      if (c?.isAuthed && c.char?.name) set.add(String(c.char.name).toLowerCase());
    }
    return set;
  }

  async function getList(charId, kind) {
    const cid = Number(charId);
    const map = kind === 'friend' ? memFriends : memBlocks;
    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      const tbl = kind === 'friend' ? 'dbo.WebFriends' : 'dbo.WebBlocks';
      const r = await web.request().input('c', sql.Int, cid)
        .query(`SELECT TargetName FROM ${tbl} WHERE CharID = @c ORDER BY TargetName`);
      const m = new Map();
      for (const row of r.recordset ?? []) {
        const n = normName(row.TargetName);
        if (n) m.set(n.toLowerCase(), n);
      }
      map.set(cid, m);
      return [...m.values()];
    }
    return [...(map.get(cid)?.values() ?? [])];
  }

  async function addName(charId, kind, targetName) {
    const cid = Number(charId);
    const lc = targetName.toLowerCase();
    const map = kind === 'friend' ? memFriends : memBlocks;
    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      const tbl = kind === 'friend' ? 'dbo.WebFriends' : 'dbo.WebBlocks';
      await web.request()
        .input('c', sql.Int, cid)
        .input('n', sql.NVarChar(32), targetName)
        .input('lc', sql.NVarChar(32), lc)
        .query(`
          MERGE ${tbl} AS t
          USING (SELECT @c AS CharID, @lc AS TargetNameLC) AS s
            ON t.CharID = s.CharID AND t.TargetNameLC = s.TargetNameLC
          WHEN MATCHED THEN UPDATE SET TargetName = @n
          WHEN NOT MATCHED THEN INSERT (CharID, TargetName, TargetNameLC) VALUES (@c, @n, @lc);
        `);
    }
    if (!map.has(cid)) map.set(cid, new Map());
    map.get(cid).set(lc, targetName);
  }

  async function removeName(charId, kind, targetName) {
    const cid = Number(charId);
    const lc = targetName.toLowerCase();
    const map = kind === 'friend' ? memFriends : memBlocks;
    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      const tbl = kind === 'friend' ? 'dbo.WebFriends' : 'dbo.WebBlocks';
      await web.request()
        .input('c', sql.Int, cid)
        .input('lc', sql.NVarChar(32), lc)
        .query(`DELETE FROM ${tbl} WHERE CharID = @c AND TargetNameLC = @lc`);
    }
    map.get(cid)?.delete(lc);
  }

  function errSocial(ws, key) {
    frame(ws, 'err', { code: 'ERR_VALIDATION', key });
  }

  async function handleFriendList(ws) {
    const names = await getList(ws.char.id, 'friend');
    const online = onlineNames();
    frame(ws, 'friend.list', {
      friends: names.map((n) => ({ name: n, online: online.has(n.toLowerCase()) })),
    });
  }

  async function handleFriendAdd(ws, d) {
    const nm = normName(d?.name);
    if (!nm) return errSocial(ws, 'err.friend.invalid');
    if (ws.char.name && nm.toLowerCase() === String(ws.char.name).toLowerCase()) {
      return errSocial(ws, 'err.friend.self');
    }
    await addName(ws.char.id, 'friend', nm);
    const online = onlineNames().has(nm.toLowerCase());
    frame(ws, 'friend.add', { name: nm, online });
  }

  async function handleFriendRemove(ws, d) {
    const nm = normName(d?.name);
    if (!nm) return errSocial(ws, 'err.friend.invalid');
    await removeName(ws.char.id, 'friend', nm);
    frame(ws, 'friend.remove', { name: nm });
  }

  async function handleBlockList(ws) {
    const names = await getList(ws.char.id, 'block');
    frame(ws, 'block.list', { names });
  }

  async function handleBlockAdd(ws, d) {
    const nm = normName(d?.name);
    if (!nm) return errSocial(ws, 'err.block.invalid');
    if (ws.char.name && nm.toLowerCase() === String(ws.char.name).toLowerCase()) {
      return errSocial(ws, 'err.block.self');
    }
    await addName(ws.char.id, 'block', nm);
    frame(ws, 'block.add', { name: nm });
  }

  async function handleBlockRemove(ws, d) {
    const nm = normName(d?.name);
    if (!nm) return errSocial(ws, 'err.block.invalid');
    await removeName(ws.char.id, 'block', nm);
    frame(ws, 'block.remove', { name: nm });
  }

  function handleUniqueStatus(ws) {
    const uMod = sistemOrnegi?.('dirilis-unique');
    const tp = uMod?.timersPayload?.() ?? { serverTime: now?.() ?? Date.now(), uniques: [] };
    frame(ws, 'unique.status', {
      serverNow: tp.serverTime ?? Date.now(),
      uniques: (tp.uniques ?? []).map((u) => ({
        baseId: u.monsterId,
        monsterId: u.monsterId,
        name: u.name ?? u.monsterId,
        zoneId: u.zoneId,
        alive: !!u.live,
        nextSpawnAt: u.live ? null : u.spawnAtMs,
        camps: Array.isArray(u.camps)
          ? u.camps.map((c) => ({ zoneId: c.zoneId ?? u.zoneId, x: c.x, z: c.z }))
          : [],
      })),
    });
  }

  async function handleRankList(ws, d) {
    const ty = String(d?.type ?? 'player').trim().toLowerCase();
    const cached = rankCache.get(ty);
    const ts = Date.now();
    if (cached && ts - cached.at < 30_000) {
      frame(ws, 'rank.list', cached.payload);
      return;
    }
    let rows = [];
    if (web && sql) {
      try {
        if (ty === 'player') {
          const r = await web.request().query(`
            SELECT TOP 50 CharName16 AS name, CurLevel AS level, RefObjID AS refObjId
            FROM ${shardDb}.dbo._Char
            WHERE Deleted = 0 AND CharID > 0 AND CharName16 IS NOT NULL
            ORDER BY CurLevel DESC, ExpOffset DESC, CharID ASC
          `);
          rows = (r.recordset ?? []).map((x, idx) => ({
            rank: idx + 1, name: x.name, level: Number(x.level ?? 1), value: Number(x.level ?? 1),
          }));
        } else if (ty === 'rich') {
          const r = await web.request().query(`
            SELECT TOP 50 CharName16 AS name, CurLevel AS level, RemainGold AS gold
            FROM ${shardDb}.dbo._Char
            WHERE Deleted = 0 AND CharID > 0 AND CharName16 IS NOT NULL
            ORDER BY RemainGold DESC, CharID ASC
          `);
          rows = (r.recordset ?? []).map((x, idx) => ({
            rank: idx + 1, name: x.name, level: Number(x.level ?? 1), value: Number(x.gold ?? 0), gold: Number(x.gold ?? 0),
          }));
        } else if (ty === 'guild') {
          const r = await web.request().query(`
            IF OBJECT_ID('dbo.WebGuild', 'U') IS NOT NULL
              SELECT TOP 50 Name AS name, Lvl AS level, Rating AS rating, Xp AS xp
              FROM dbo.WebGuild
              ORDER BY Lvl DESC, Rating DESC, Xp DESC
            ELSE
              SELECT TOP 0 CAST('' AS nvarchar(32)) AS name, 0 AS level, 0 AS rating, 0 AS xp
          `);
          rows = (r.recordset ?? []).map((x, idx) => ({
            rank: idx + 1, name: x.name, level: Number(x.level ?? 1), value: Number(x.rating ?? x.xp ?? 0),
          }));
        }
      } catch (e) {
        log?.('p16-compat rank.list hatasi:', ty, String(e?.message ?? e).slice(0, 120));
      }
    }
    const payload = { type: ty, rows, updatedAt: ts };
    rankCache.set(ty, { at: ts, payload });
    frame(ws, 'rank.list', payload);
  }

  async function handleSettingsSave(ws, d) {
    const cid = Number(ws.char.id);
    const json = JSON.stringify(d?.data ?? {});
    if (json.length > 65_536) return;
    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      await web.request()
        .input('c', sql.Int, cid)
        .input('j', sql.NVarChar(sql.MAX), json)
        .query(`
          MERGE dbo.WebCharSettings AS t
          USING (SELECT @c AS CharID) AS s ON t.CharID = s.CharID
          WHEN MATCHED THEN UPDATE SET SettingsJson = @j, updatedAt = GETDATE()
          WHEN NOT MATCHED THEN INSERT (CharID, SettingsJson) VALUES (@c, @j);
        `);
    }
  }

  function handlePartyResync(ws) {
    const parti = sistemOrnegi?.('parti');
    if (parti?.girisSonrasi) parti.girisSonrasi(ws);
  }

  function handlePartyAssist(ws) {
    const parti = sistemOrnegi?.('parti');
    const st = parti?.durum?.(ws);
    const leaderId = st?.leaderCharId ?? null;
    let targetId = null;
    if (leaderId && parti?.uyeSoketleri) {
      for (const mws of parti.uyeSoketleri(ws)) {
        if (String(mws?.char?.id) === String(leaderId)) {
          targetId = Number(mws.hedefId) > 0 ? Number(mws.hedefId) : null;
          break;
        }
      }
    }
    frame(ws, 'party.assist', { targetId });
  }

  function mesaj(ws, t, d) {
    if (!ISLENEN.has(t)) return false;
    if (!ws?.isAuthed || !ws.char) return false;
    switch (t) {
      case 'friend.list':
        handleFriendList(ws).catch((e) => log?.('p16 friend.list:', String(e.message).slice(0, 100)));
        return true;
      case 'friend.add':
        handleFriendAdd(ws, d).catch((e) => log?.('p16 friend.add:', String(e.message).slice(0, 100)));
        return true;
      case 'friend.remove':
        handleFriendRemove(ws, d).catch((e) => log?.('p16 friend.remove:', String(e.message).slice(0, 100)));
        return true;
      case 'block.list':
        handleBlockList(ws).catch((e) => log?.('p16 block.list:', String(e.message).slice(0, 100)));
        return true;
      case 'block.add':
        handleBlockAdd(ws, d).catch((e) => log?.('p16 block.add:', String(e.message).slice(0, 100)));
        return true;
      case 'block.remove':
        handleBlockRemove(ws, d).catch((e) => log?.('p16 block.remove:', String(e.message).slice(0, 100)));
        return true;
      case 'party.resync':
        handlePartyResync(ws);
        return true;
      case 'party.assist':
        handlePartyAssist(ws);
        return true;
      case 'unique.status.open':
        uniqueSubs.add(ws);
        handleUniqueStatus(ws);
        return true;
      case 'unique.status.close':
        uniqueSubs.delete(ws);
        return true;
      case 'rank.list':
        handleRankList(ws, d).catch((e) => log?.('p16 rank.list:', String(e.message).slice(0, 100)));
        return true;
      case 'settings.save':
        handleSettingsSave(ws, d).catch((e) => log?.('p16 settings.save:', String(e.message).slice(0, 100)));
        return true;
      case 'view.players': {
        const n = Math.max(0, Math.min(100, Number.isFinite(Number(d?.n)) ? Math.round(Number(d.n)) : 50));
        ws.viewPlayersCap = n;
        frame(ws, 'view.players', { n });
        return true;
      }
      case 'world.logout.cancel':
        ws.cikisIstendi = false;
        return true;
      case 'client.diag':
        log?.(`client.diag char=${ws.char.id} close=${Number(d?.closeCode ?? 0)} sinceRxMs=${Number(d?.sinceRxMs ?? 0)} maxFrameMs=${Number(d?.maxFrameMs ?? 0)}`);
        return true;
      case 'world.ready':
        log?.(`world.ready char=${ws.char.id} zone=${String(d?.zone ?? ws.zoneId ?? '')} loadMs=${Number(d?.loadMs ?? 0)}`);
        return true;
      default:
        return false;
    }
  }

  return {
    mesaj,
    ayril(ws) { uniqueSubs.delete(ws); },
    _ic: { semayiKur, getList, addName, removeName },
  };
}

export default { kur };
