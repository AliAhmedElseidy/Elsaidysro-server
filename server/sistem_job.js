/**
 * sistem_job.js — Independent Clean-Room Silkroad Job & Caravan Goods Delivery System (ESM)
 *
 * Phase 41: Full SQL-backed Job Goods Delivery lifecycle matching the exact wire contract
 * implemented in Elsaidysro-android:
 *   - scripts/jobs/job_client.gd, scripts/ui/job_window.gd, scripts/ui/caravan_window.gd
 *   - scripts/trade/trade_client.gd, scripts/ui/trade_shop_window.gd,
 *     scripts/ui/trade_cart_window.gd, scripts/ui/trade_deal_window.gd, scripts/ui/trade_hud.gd
 *
 * Strictly separate from sistem_ticaret.js (player-to-player trade). Returns false for all
 * p2p trade.* messages (request/respond/offerItem/retract/setGold/approve/unapprove/confirm/cancel).
 * Zero AGPL code copied. Compatible with PROTO=10 & APK v13.
 *
 * Persistent SQL tables (SRO_WEB_GAME):
 *   dbo.WebCharJob, dbo.WebJobTransport, dbo.WebJobCargo,
 *   dbo.WebJobDrop, dbo.WebJobSettlement, dbo.WebJobCaravanDeposit
 */

import crypto from 'node:crypto';

const VALID_JOBS = new Set(['trader', 'hunter', 'thief']);
const LEAVE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const DEFAULT_CAST_MS = 5000;
const CARAVAN_MAX_DEPOSIT = 50_000_000;
const CARAVAN_CYCLE_MS = 60 * 60 * 1000;
const CARAVAN_OPEN_MS = 20 * 60 * 1000;

const DEFAULT_MAX_GOODS = 5;
const DEFAULT_TRANSPORT_CODE = 'COS_T_WHITEELEPHANT_20';
const DEFAULT_TRANSPORT_NAME = 'White Elephant';
const DEFAULT_TRANSPORT_HP = 5000;
const TRADER_SELL_QUOTE = 2.0;   // data/trade_data.json: 2.0x buy price
const THIEF_SELL_RATE = 0.75;    // data/trade_data.json: 0.75x buy price
const HUNTER_ESCORT_RATE = 0.15; // 15% of trade profit bonus pool
const HUNTER_BOUNTY_RATE = 0.15; // 15% of stolen cargo buy value on thief kill
const DROP_TTL_MS = 30 * 60 * 1000; // 30 minutes (matches trade_client.gd mock)
const HUNTER_RECOVERY_OWNER_MS = 60 * 1000; // 60s original Trader recovery priority after Hunter kills Thief
const NPC_RANGE = 30;
const PICK_RANGE = 18;
const ESCORT_RANGE = 45;
const THIEF_RETURN_MS = 5 * 60 * 1000;

// Authoritative goods catalog matching Elsaidysro-android/data/trade_data.json
export const TRADE_GOODS = Object.freeze({
  trade_ch_01: { id: 'trade_ch_01', name: 'White Silk', town: 'jangan', price: 1_000_000, icon: 'trade_ch_01@2x.png' },
  trade_ch_02: { id: 'trade_ch_02', name: 'Red Silk', town: 'jangan', price: 1_000_000, icon: 'trade_ch_02@2x.png' },
  trade_ch_03: { id: 'trade_ch_03', name: 'Blue Celadon Vase', town: 'jangan', price: 1_000_000, icon: 'trade_ch_03@2x.png' },
  trade_ch_04: { id: 'trade_ch_04', name: 'Wolju Celadon Vase', town: 'jangan', price: 1_000_000, icon: 'trade_ch_04@2x.png' },
  trade_ch_silk: { id: 'trade_ch_silk', name: 'Jangan Silk', town: 'jangan', price: 1_000_000, icon: 'trade_ch_01@2x.png' },
  trade_kt_01: { id: 'trade_kt_01', name: 'Nephrite', town: 'hotan', price: 1_000_000, icon: 'trade_kt_01@2x.png' },
  trade_kt_02: { id: 'trade_kt_02', name: 'Agate', town: 'hotan', price: 1_000_000, icon: 'trade_kt_02@2x.png' },
  trade_kt_03: { id: 'trade_kt_03', name: 'Crystal', town: 'hotan', price: 1_000_000, icon: 'trade_kt_03@2x.png' },
  trade_kt_04: { id: 'trade_kt_04', name: 'Jade', town: 'hotan', price: 1_000_000, icon: 'trade_kt_04@2x.png' },
  trade_wc_01: { id: 'trade_wc_01', name: 'Leather', town: 'donwhang', price: 1_000_000, icon: 'trade_wc_01@2x.png' },
  trade_wc_02: { id: 'trade_wc_02', name: 'Footstall', town: 'donwhang', price: 1_000_000, icon: 'trade_wc_02@2x.png' },
  trade_wc_03: { id: 'trade_wc_03', name: 'Saddle', town: 'donwhang', price: 1_000_000, icon: 'trade_wc_03@2x.png' },
  trade_wc_04: { id: 'trade_wc_04', name: 'Horseshoe', town: 'donwhang', price: 1_000_000, icon: 'trade_wc_04@2x.png' },
});

// Authoritative specialty & thief NPCs matching data/trade_data.json
export const TRADE_NPCS = Object.freeze({
  jangan_special: { id: 'jangan_special', name: 'Specialty Trader Jodaesan', town: 'jangan', kind: 'trader', x: 9768.05, z: 1512.03 },
  npc_ch_special: { id: 'jangan_special', name: 'Specialty Trader Jodaesan', town: 'jangan', kind: 'trader', x: 9768.05, z: 1512.03 },
  hotan_special: { id: 'hotan_special', name: 'Specialty Trader Sanmok', town: 'hotan', kind: 'trader', x: 227.33, z: 135.68 },
  npc_kt_special: { id: 'hotan_special', name: 'Specialty Trader Sanmok', town: 'hotan', kind: 'trader', x: 227.33, z: 135.68 },
  donwhang_special: { id: 'donwhang_special', name: 'Specialty Shop Elder Leegak', town: 'donwhang', kind: 'trader', x: 5242.959, z: 3114.047 },
  npc_wc_special: { id: 'donwhang_special', name: 'Specialty Shop Elder Leegak', town: 'donwhang', kind: 'trader', x: 5242.959, z: 3114.047 },
  thief_buy: { id: 'thief_buy', name: 'Stolen Goods Dealer', town: 'thief_village', kind: 'thief', x: 13679.01, z: 1336.14 },
  npc_td_thief_buy: { id: 'thief_buy', name: 'Stolen Goods Dealer', town: 'thief_village', kind: 'thief', x: 13679.01, z: 1336.14 },
  npc_td_thief_sell: { id: 'thief_buy', name: 'Thief Associate', town: 'thief_village', kind: 'thief', x: 13679.01, z: 1336.14 },
});

function validAlias(raw) {
  const s = String(raw ?? '').trim();
  if (s.length < 3 || s.length > 16) return null;
  if (!/^[A-Za-z0-9_]+$/.test(s)) return null;
  return s;
}

function defaultTownSafe(zoneId) {
  const z = String(zoneId ?? '').toLowerCase();
  return z.includes('town') || z.includes('jangan') || z.includes('donwhang') || z.includes('hotan')
    || z.includes('samarkand') || z.includes('constantinople') || z.includes('europe') || z.includes('thief');
}

function dist2D(ax, az, bx, bz) {
  const dx = Number(ax ?? 0) - Number(bx ?? 0);
  const dz = Number(az ?? 0) - Number(bz ?? 0);
  return Math.hypot(dx, dz);
}

function zoneTownHint(zoneId) {
  const z = String(zoneId ?? '').toLowerCase();
  if (z.includes('hotan')) return 'hotan';
  if (z.includes('donwhang')) return 'donwhang';
  if (z.includes('thief')) return 'thief_village';
  if (z.includes('jangan')) return 'jangan';
  return '';
}

function goodsForTown(town) {
  return Object.values(TRADE_GOODS).filter((g) => g.town === town && g.id !== 'trade_ch_silk');
}

function routeName(fromTown, toTown) {
  if (!fromTown || !toTown || fromTown === toTown) return '';
  if (toTown === 'thief_village') return 'thief';
  return `${fromTown}_${toTown}`;
}

function defaultDestNpc(fromTown) {
  if (fromTown === 'hotan') return 'jangan_special';
  if (fromTown === 'donwhang') return 'hotan_special';
  return 'hotan_special';
}

function makeDropId() {
  return `drop_${Date.now().toString(36)}_${crypto.randomBytes(5).toString('hex')}`;
}

function makeIdemKey(prefix, parts) {
  const raw = `${prefix}:${parts.join(':')}`;
  return raw.length <= 128 ? raw : `${prefix}:${crypto.createHash('sha256').update(raw).digest('hex').slice(0, 48)}`;
}

function addJobXp(rec, amount) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  if (!gain) return false;
  rec.xp = Number(rec.xp ?? 0) + gain;
  let leveled = false;
  while (rec.xp >= rec.level * 100 && rec.level < 10) {
    rec.xp -= rec.level * 100;
    rec.level += 1;
    leveled = true;
  }
  return leveled;
}

export function kur(ctx = {}) {
  const {
    frame,
    broadcast = () => {},
    log = () => {},
    now: nowFn = () => Date.now(),
    castMs = DEFAULT_CAST_MS,
    leaveCooldownMs = LEAVE_COOLDOWN_MS,
    isSafeZone = defaultTownSafe,
    envanterPayload = null,
    saveGold = null,
    istemciler = () => [],
    enforceNpcRange = true,
    requireSameTownZone = false,
  } = ctx;

  if (typeof frame !== 'function') throw new Error('sistem_job: ctx.frame gerekli');

  /** @type {Map<string, { charId: number, job: string, alias: string, level: number, xp: number, active: boolean, registeredAt: number, canLeaveAt: number }>} */
  const records = new Map();
  const aliasIndex = new Map(); // lowercase alias -> cid
  const activeCasts = new Map(); // cid -> { action, ws, timer, startsAt, endsAt }
  const transports = new Map(); // cid -> { charId, transportId, code, name, maxSlots, hp, maxHp, summoned, mounted, route, destNpc, walkPhase, walkProgress, updatedAt }
  const cargos = new Map(); // cid -> Array<{ cargoId, charId, ownerCharId, ownerName, originTown, goodId, qty, unitBuyPrice, isStolen, status, dropId, createdAt, updatedAt }>
  const drops = new Map(); // dropId -> { dropId, ownerCharId, ownerName, zoneId, x, z, ownerOnlyUntil, expiresAt, status, pickedByCharId, goods: [] }
  const thiefReturns = new Map(); // cid -> { startsAt, endsAt, timer }
  const lastShopNpc = new Map(); // cid -> npcId
  const caravanDeposits = new Map(); // cid -> gold
  let caravanEpoch = -1;

  // Per-character & per-drop async mutexes to prevent concurrent race/double-spend exploits
  const charLocks = new Map();
  const dropLocks = new Map();
  const localSettlementKeys = new Set(); // mirrors UNIQUE constraint when SQL is offline in unit tests

  let web = null;
  let sql = null;
  let schemaReady = false;
  let localCargoSeq = 1;
  let localTransportSeq = 900_000_001;

  async function withLock(map, key, fn) {
    const k = String(key);
    const prev = map.get(k) ?? Promise.resolve();
    let release;
    const next = new Promise((r) => { release = r; });
    const tail = prev.then(() => next);
    map.set(k, tail);
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (map.get(k) === tail) map.delete(k);
    }
  }

  const withCharLock = (cid, fn) => withLock(charLocks, cid, fn);
  const withDropLock = (did, fn) => withLock(dropLocks, did, fn);

  // ------------------------------------------------------------------ Schema
  async function ensureSchema() {
    if (schemaReady || !web || !sql) return schemaReady;
    try {
      await web.request().query(`
        IF OBJECT_ID('dbo.WebCharJob', 'U') IS NULL
        CREATE TABLE dbo.WebCharJob (
          CharID INT NOT NULL PRIMARY KEY,
          JobKind VARCHAR(16) NOT NULL,
          JobAlias VARCHAR(32) NOT NULL,
          JobLevel INT NOT NULL DEFAULT 1,
          JobXP BIGINT NOT NULL DEFAULT 0,
          RegisteredAt BIGINT NOT NULL,
          CanLeaveAt BIGINT NOT NULL
        );
        IF OBJECT_ID('dbo.WebJobTransport', 'U') IS NULL
        CREATE TABLE dbo.WebJobTransport (
          CharID INT NOT NULL PRIMARY KEY,
          TransportId BIGINT NOT NULL,
          Code VARCHAR(64) NOT NULL DEFAULT 'COS_T_WHITEELEPHANT_20',
          Name VARCHAR(64) NOT NULL DEFAULT 'White Elephant',
          MaxSlots INT NOT NULL DEFAULT 5,
          HP INT NOT NULL DEFAULT 5000,
          MaxHP INT NOT NULL DEFAULT 5000,
          Summoned BIT NOT NULL DEFAULT 0,
          Mounted BIT NOT NULL DEFAULT 0,
          Route VARCHAR(32) NULL,
          DestNpc VARCHAR(48) NULL,
          WalkPhase VARCHAR(16) NOT NULL DEFAULT '',
          WalkProgress FLOAT NOT NULL DEFAULT 0,
          UpdatedAt BIGINT NOT NULL
        );
        IF OBJECT_ID('dbo.WebJobCargo', 'U') IS NULL
        CREATE TABLE dbo.WebJobCargo (
          CargoID BIGINT IDENTITY(1,1) PRIMARY KEY,
          CharID INT NOT NULL,
          OwnerCharID INT NOT NULL,
          OwnerName VARCHAR(64) NULL,
          OriginTown VARCHAR(24) NOT NULL,
          GoodID VARCHAR(48) NOT NULL,
          Qty INT NOT NULL CHECK (Qty > 0),
          UnitBuyPrice BIGINT NOT NULL CHECK (UnitBuyPrice >= 0),
          IsStolen BIT NOT NULL DEFAULT 0,
          Status VARCHAR(16) NOT NULL DEFAULT 'CARRIED',
          DropID VARCHAR(48) NULL,
          CreatedAt BIGINT NOT NULL,
          UpdatedAt BIGINT NOT NULL
        );
        IF OBJECT_ID('dbo.WebJobDrop', 'U') IS NULL
        CREATE TABLE dbo.WebJobDrop (
          DropID VARCHAR(48) PRIMARY KEY,
          OwnerCharID INT NOT NULL,
          OwnerName VARCHAR(64) NULL,
          ZoneID VARCHAR(64) NOT NULL,
          PosX FLOAT NOT NULL,
          PosZ FLOAT NOT NULL,
          OwnerOnlyUntil BIGINT NOT NULL DEFAULT 0,
          ExpiresAt BIGINT NOT NULL,
          Status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
          PickedByCharID INT NULL,
          CreatedAt BIGINT NOT NULL,
          UpdatedAt BIGINT NOT NULL
        );
        IF OBJECT_ID('dbo.WebJobSettlement', 'U') IS NULL
        CREATE TABLE dbo.WebJobSettlement (
          SettlementID BIGINT IDENTITY(1,1) PRIMARY KEY,
          IdempotencyKey VARCHAR(128) NOT NULL,
          Kind VARCHAR(24) NOT NULL,
          CharID INT NOT NULL,
          CounterpartyCharID INT NULL,
          CargoRef VARCHAR(256) NULL,
          GoldDelta BIGINT NOT NULL,
          Profit BIGINT NOT NULL DEFAULT 0,
          JobXP BIGINT NOT NULL DEFAULT 0,
          CreatedAt BIGINT NOT NULL,
          CONSTRAINT UQ_WebJobSettlement_IdemKey UNIQUE (IdempotencyKey)
        );
        IF OBJECT_ID('dbo.WebJobCaravanDeposit', 'U') IS NULL
        CREATE TABLE dbo.WebJobCaravanDeposit (
          Epoch BIGINT NOT NULL,
          CharID INT NOT NULL,
          Gold BIGINT NOT NULL CHECK (Gold > 0),
          UpdatedAt BIGINT NOT NULL,
          CONSTRAINT PK_WebJobCaravanDeposit PRIMARY KEY (Epoch, CharID)
        );
      `);
      schemaReady = true;
    } catch (e) {
      log(`sistem_job: schema init warning: ${String(e?.message ?? e).slice(0, 140)}`);
    }
    return schemaReady;
  }

  // ------------------------------------------------------------------ SQL helpers
  async function persistRecord(rec) {
    if (!(await ensureSchema())) return true;
    try {
      const req = web.request();
      req.input('cid', sql.Int, Number(rec.charId));
      req.input('kind', sql.VarChar(16), rec.job);
      req.input('alias', sql.VarChar(32), rec.alias);
      req.input('lvl', sql.Int, rec.level);
      req.input('xp', sql.BigInt, rec.xp);
      req.input('regAt', sql.BigInt, rec.registeredAt);
      req.input('leaveAt', sql.BigInt, rec.canLeaveAt);
      await req.query(`
        MERGE dbo.WebCharJob AS t
        USING (SELECT @cid AS CharID) AS s ON (t.CharID = s.CharID)
        WHEN MATCHED THEN UPDATE SET JobKind=@kind, JobAlias=@alias, JobLevel=@lvl, JobXP=@xp, RegisteredAt=@regAt, CanLeaveAt=@leaveAt
        WHEN NOT MATCHED THEN INSERT (CharID, JobKind, JobAlias, JobLevel, JobXP, RegisteredAt, CanLeaveAt)
          VALUES (@cid, @kind, @alias, @lvl, @xp, @regAt, @leaveAt);
      `);
      return true;
    } catch (e) {
      log(`sistem_job: persistRecord warning: ${String(e?.message ?? e).slice(0, 140)}`);
      return false;
    }
  }

  async function deleteRecord(charId) {
    if (!(await ensureSchema())) return true;
    try {
      await web.request()
        .input('cid', sql.Int, Number(charId))
        .query('DELETE FROM dbo.WebCharJob WHERE CharID = @cid');
      return true;
    } catch (e) {
      log(`sistem_job: deleteRecord warning: ${String(e?.message ?? e).slice(0, 140)}`);
      return false;
    }
  }

  async function persistTransport(tp) {
    if (!(await ensureSchema())) return true;
    try {
      const req = web.request();
      req.input('cid', sql.Int, Number(tp.charId));
      req.input('tid', sql.BigInt, Number(tp.transportId));
      req.input('code', sql.VarChar(64), tp.code);
      req.input('name', sql.VarChar(64), tp.name);
      req.input('maxSlots', sql.Int, tp.maxSlots);
      req.input('hp', sql.Int, tp.hp);
      req.input('maxHp', sql.Int, tp.maxHp);
      req.input('summoned', sql.Bit, tp.summoned ? 1 : 0);
      req.input('mounted', sql.Bit, tp.mounted ? 1 : 0);
      req.input('route', sql.VarChar(32), tp.route || null);
      req.input('destNpc', sql.VarChar(48), tp.destNpc || null);
      req.input('walkPhase', sql.VarChar(16), tp.walkPhase || '');
      req.input('walkProgress', sql.Float, Number(tp.walkProgress || 0));
      req.input('updatedAt', sql.BigInt, Number(tp.updatedAt || nowFn()));
      await req.query(`
        MERGE dbo.WebJobTransport AS t
        USING (SELECT @cid AS CharID) AS s ON (t.CharID = s.CharID)
        WHEN MATCHED THEN UPDATE SET
          TransportId=@tid, Code=@code, Name=@name, MaxSlots=@maxSlots, HP=@hp, MaxHP=@maxHp,
          Summoned=@summoned, Mounted=@mounted, Route=@route, DestNpc=@destNpc,
          WalkPhase=@walkPhase, WalkProgress=@walkProgress, UpdatedAt=@updatedAt
        WHEN NOT MATCHED THEN INSERT (CharID, TransportId, Code, Name, MaxSlots, HP, MaxHP, Summoned, Mounted, Route, DestNpc, WalkPhase, WalkProgress, UpdatedAt)
          VALUES (@cid, @tid, @code, @name, @maxSlots, @hp, @maxHp, @summoned, @mounted, @route, @destNpc, @walkPhase, @walkProgress, @updatedAt);
      `);
      return true;
    } catch (e) {
      log(`sistem_job: persistTransport warning: ${String(e?.message ?? e).slice(0, 140)}`);
      return false;
    }
  }

  async function recordSettlement({ key, kind, charId, counterpartyCharId = null, cargoRef = '', goldDelta = 0, profit = 0, jobXp = 0, ts = nowFn() }) {
    if (localSettlementKeys.has(key)) return false;
    if (await ensureSchema()) {
      try {
        const req = web.request();
        req.input('key', sql.VarChar(128), key);
        req.input('kind', sql.VarChar(24), kind);
        req.input('cid', sql.Int, Number(charId));
        req.input('cp', sql.Int, counterpartyCharId !== null ? Number(counterpartyCharId) : null);
        req.input('ref', sql.VarChar(256), String(cargoRef).slice(0, 256));
        req.input('gd', sql.BigInt, Math.trunc(goldDelta));
        req.input('pr', sql.BigInt, Math.trunc(profit));
        req.input('xp', sql.BigInt, Math.trunc(jobXp));
        req.input('ts', sql.BigInt, ts);
        await req.query(`
          INSERT INTO dbo.WebJobSettlement (IdempotencyKey, Kind, CharID, CounterpartyCharID, CargoRef, GoldDelta, Profit, JobXP, CreatedAt)
          VALUES (@key, @kind, @cid, @cp, @ref, @gd, @pr, @xp, @ts);
        `);
      } catch (e) {
        const num = Number(e?.number ?? e?.originalError?.info?.number ?? 0);
        if (num === 2627 || num === 2601 || String(e?.message ?? '').includes('UNIQUE')) {
          localSettlementKeys.add(key);
          return false;
        }
        throw e;
      }
    }
    localSettlementKeys.add(key);
    return true;
  }

  async function loadCaravanDepositsForEpoch(epoch) {
    if (!(await ensureSchema())) return;
    try {
      const r = await web.request()
        .input('ep', sql.BigInt, epoch)
        .query('SELECT CharID, Gold FROM dbo.WebJobCaravanDeposit WHERE Epoch = @ep');
      caravanDeposits.clear();
      for (const row of r.recordset ?? []) {
        caravanDeposits.set(String(row.CharID), Number(row.Gold));
      }
    } catch (e) {
      log(`sistem_job: loadCaravanDeposits warning: ${String(e?.message ?? e).slice(0, 120)}`);
    }
  }

  async function loadActiveDrops() {
    if (!(await ensureSchema())) return;
    const ts = nowFn();
    try {
      await web.request()
        .input('ts', sql.BigInt, ts)
        .query(`
          UPDATE dbo.WebJobDrop SET Status='EXPIRED', UpdatedAt=@ts WHERE Status='ACTIVE' AND ExpiresAt<=@ts;
          UPDATE dbo.WebJobCargo SET Status='EXPIRED', UpdatedAt=@ts
            WHERE Status='DROPPED' AND DropID IN (SELECT DropID FROM dbo.WebJobDrop WHERE Status='EXPIRED');
        `);
      const dr = await web.request()
        .input('ts', sql.BigInt, ts)
        .query('SELECT DropID, OwnerCharID, OwnerName, ZoneID, PosX, PosZ, OwnerOnlyUntil, ExpiresAt, Status FROM dbo.WebJobDrop WHERE Status=\'ACTIVE\' AND ExpiresAt>@ts');
      const cr = await web.request()
        .query('SELECT CargoID, CharID, OwnerCharID, OwnerName, OriginTown, GoodID, Qty, UnitBuyPrice, IsStolen, Status, DropID, CreatedAt, UpdatedAt FROM dbo.WebJobCargo WHERE Status=\'DROPPED\' AND DropID IS NOT NULL');
      const byDrop = new Map();
      for (const c of cr.recordset ?? []) {
        const list = byDrop.get(c.DropID) ?? [];
        list.push(rowToCargo(c));
        byDrop.set(c.DropID, list);
      }
      drops.clear();
      for (const d of dr.recordset ?? []) {
        const goods = byDrop.get(d.DropID) ?? [];
        if (!goods.length) continue;
        drops.set(d.DropID, {
          dropId: d.DropID,
          ownerCharId: Number(d.OwnerCharID),
          ownerName: String(d.OwnerName ?? ''),
          zoneId: String(d.ZoneID),
          x: Number(d.PosX),
          z: Number(d.PosZ),
          ownerOnlyUntil: Number(d.OwnerOnlyUntil ?? 0),
          expiresAt: Number(d.ExpiresAt),
          status: 'ACTIVE',
          pickedByCharId: null,
          goods,
        });
      }
    } catch (e) {
      log(`sistem_job: loadActiveDrops warning: ${String(e?.message ?? e).slice(0, 140)}`);
    }
  }

  function rowToCargo(row) {
    return {
      cargoId: Number(row.CargoID),
      charId: Number(row.CharID),
      ownerCharId: Number(row.OwnerCharID),
      ownerName: String(row.OwnerName ?? ''),
      originTown: String(row.OriginTown),
      goodId: String(row.GoodID),
      qty: Number(row.Qty),
      unitBuyPrice: Number(row.UnitBuyPrice),
      isStolen: Boolean(row.IsStolen),
      status: String(row.Status),
      dropId: row.DropID ? String(row.DropID) : null,
      createdAt: Number(row.CreatedAt ?? 0),
      updatedAt: Number(row.UpdatedAt ?? 0),
    };
  }

  // ------------------------------------------------------------------ Payloads
  function caravanWindow(ts = nowFn()) {
    const d = new Date(ts);
    const hourStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), 0, 0, 0);
    const elapsed = ts - hourStart;
    if (caravanEpoch !== hourStart) {
      caravanEpoch = hourStart;
      caravanDeposits.clear();
    }
    const open = elapsed < CARAVAN_OPEN_MS;
    const departsAt = open ? hourStart + CARAVAN_OPEN_MS : hourStart + CARAVAN_CYCLE_MS;
    let totalGold = 0;
    for (const g of caravanDeposits.values()) totalGold += g;
    return {
      epoch: hourStart,
      phase: open ? 'open' : 'idle',
      route: 'jangan -> hotan',
      departsAt,
      nextAt: open ? departsAt : hourStart + CARAVAN_CYCLE_MS,
      totalGold,
      participants: caravanDeposits.size,
      maxDeposit: CARAVAN_MAX_DEPOSIT,
      serverTime: ts,
    };
  }

  function caravanPayload(charId = null, ts = nowFn()) {
    const w = caravanWindow(ts);
    const myDeposit = charId !== null ? (caravanDeposits.get(String(charId)) ?? 0) : 0;
    return { ...w, myDeposit };
  }

  function jobPayload(rec, ts = nowFn()) {
    if (!rec) {
      return {
        job: '',
        name: '',
        level: 0,
        xp: 0,
        active: false,
        registeredAt: 0,
        canLeaveAt: 0,
        canLeaveInMs: 0,
        switchLocked: false,
        botAllowed: true,
        channelOk: true,
        bonus: {},
        serverTime: ts,
      };
    }
    const waitMs = Math.max(0, Number(rec.canLeaveAt ?? 0) - ts);
    return {
      job: rec.job,
      type: rec.job,
      name: rec.alias,
      alias: rec.alias,
      level: rec.level,
      xp: rec.xp,
      active: Boolean(rec.active),
      registeredAt: rec.registeredAt,
      canLeaveAt: rec.canLeaveAt,
      canLeaveInMs: waitMs,
      switchLocked: Boolean(rec.active),
      botAllowed: !rec.active,
      channelOk: true,
      bonus: { levelPct: Math.min(20, (rec.level - 1) * 2) },
      serverTime: ts,
    };
  }

  function entityJobPayload(ws, rec) {
    return {
      id: ws.entityId,
      kind: rec?.active ? rec.job : '',
      job: rec?.active ? rec.job : '',
      name: rec?.active ? rec.alias : '',
      active: Boolean(rec?.active),
      on: Boolean(rec?.active),
    };
  }

  function schedulePayload(ts = nowFn()) {
    const w = caravanWindow(ts);
    return { phase: w.phase, departsAt: w.departsAt, nextAt: w.nextAt, route: w.route, serverTime: ts };
  }

  function getCargoList(cid) {
    return (cargos.get(String(cid)) ?? []).filter((c) => c.status === 'CARRIED');
  }

  function cargoTotals(cid) {
    const list = getCargoList(cid);
    let count = 0;
    let value = 0;
    let stolenCount = 0;
    let stolenValue = 0;
    for (const c of list) {
      count += c.qty;
      value += c.qty * c.unitBuyPrice;
      if (c.isStolen) {
        stolenCount += c.qty;
        stolenValue += c.qty * c.unitBuyPrice;
      }
    }
    return { list, count, value, stolenCount, stolenValue };
  }

  function cargoPayload(cid) {
    const tp = transports.get(String(cid)) ?? null;
    const { list, count, value } = cargoTotals(cid);
    const activeTp = tp && tp.summoned
      ? {
          id: tp.transportId,
          code: tp.code,
          name: tp.name,
          hp: tp.hp,
          maxHp: tp.maxHp,
          mounted: Boolean(tp.mounted),
        }
      : {};
    const slots = list.map((c, idx) => ({
      slot: idx,
      cargoId: c.cargoId,
      id: c.goodId,
      qty: c.qty,
      owner: String(c.ownerCharId),
      ownerName: c.ownerName || '',
      originTown: c.originTown,
      unitPrice: c.unitBuyPrice,
      stolen: Boolean(c.isStolen),
    }));
    return {
      transport: activeTp,
      slots,
      cells: slots,
      count,
      size: tp?.maxSlots ?? DEFAULT_MAX_GOODS,
      value,
    };
  }

  function transportBtnPayload(cid) {
    const rec = records.get(String(cid));
    const tp = transports.get(String(cid));
    const { count } = cargoTotals(cid);
    const show = Boolean(rec?.active && (rec.job === 'trader' || rec.job === 'thief'));
    const summoned = Boolean(tp?.summoned);
    const dismiss = summoned && count === 0 && !tp.mounted;
    return { show, summoned, dismiss };
  }

  function thiefBtnPayload(cid) {
    const rec = records.get(String(cid));
    const { stolenCount } = cargoTotals(cid);
    const returning = thiefReturns.has(String(cid));
    return { show: Boolean(rec?.active && rec.job === 'thief' && stolenCount > 0), returning };
  }

  function thiefDeliverPayload(cid) {
    const { stolenCount, stolenValue } = cargoTotals(cid);
    if (stolenCount <= 0) return null;
    const np = TRADE_NPCS.thief_buy;
    return {
      npc: np.id,
      zone: 'Thief Village',
      x: np.x,
      z: np.z,
      qty: stolenCount,
      value: Math.floor(stolenValue * THIEF_SELL_RATE),
    };
  }

  function walkPayload(tp) {
    if (!tp || !tp.walkPhase) return { phase: '', route: '', progress: 0, dest: '' };
    const npc = tp.destNpc ? TRADE_NPCS[tp.destNpc] : null;
    return {
      phase: tp.walkPhase,
      route: tp.route || '',
      progress: Math.max(0, Math.min(1, Number(tp.walkProgress || 0))),
      dest: npc ? { npc: npc.id, name: npc.name, town: npc.town, x: npc.x, z: npc.z } : (tp.destNpc || ''),
    };
  }

  function dropPayload(d, ts = nowFn()) {
    return {
      id: d.dropId,
      zoneId: d.zoneId,
      x: d.x,
      z: d.z,
      ownerOnly: Number(d.ownerOnlyUntil ?? 0) > ts,
      ownerOnlyUntil: Number(d.ownerOnlyUntil ?? 0),
      expiresAt: d.expiresAt,
      goods: d.goods.map((g) => ({
        id: g.goodId,
        name: TRADE_GOODS[g.goodId]?.name ?? g.goodId,
        qty: g.qty,
        owner: String(g.ownerCharId),
        ownerName: g.ownerName || '',
        label: `${TRADE_GOODS[g.goodId]?.name ?? g.goodId} x${g.qty}${g.ownerName ? ` (${g.ownerName})` : ''}`,
      })),
    };
  }

  function pushCargoState(ws) {
    if (!ws?.char?.id) return;
    const cid = String(ws.char.id);
    frame(ws, 'cos.cargo', cargoPayload(cid));
    frame(ws, 'trade.transport_button', transportBtnPayload(cid));
    const rec = records.get(cid);
    if (rec?.job === 'thief') {
      frame(ws, 'trade.thief_button', thiefBtnPayload(cid));
      const td = thiefDeliverPayload(cid);
      if (td) frame(ws, 'thief.deliver', td);
    }
    const tp = transports.get(cid);
    if (tp && tp.walkPhase) frame(ws, 'trade.walk.state', walkPayload(tp));
  }

  function pushGold(ws) {
    try { saveGold?.(ws); } catch { /* ignore */ }
    if (typeof envanterPayload === 'function') {
      try { frame(ws, 'inv.update', envanterPayload(ws.char)); } catch { /* ignore */ }
    }
  }

  function refuse(ws, why, key = null, code = 'ERR_VALIDATION') {
    frame(ws, 'trade.result', { outcome: 'refused', why });
    if (key) frame(ws, 'err', { code, key, msg: why });
    return true;
  }

  function checkNpcProximity(ws, npc) {
    if (!enforceNpcRange || !npc) return true;
    if (requireSameTownZone) {
      const zt = zoneTownHint(ws.zoneId);
      if (zt && zt !== npc.town) return false;
    }
    const d = dist2D(ws.char?.x, ws.char?.z, npc.x, npc.z);
    return d <= NPC_RANGE;
  }

  function ensureTransportObj(cid, ts = nowFn()) {
    let tp = transports.get(String(cid));
    if (!tp) {
      tp = {
        charId: Number(cid),
        transportId: localTransportSeq++,
        code: DEFAULT_TRANSPORT_CODE,
        name: DEFAULT_TRANSPORT_NAME,
        maxSlots: DEFAULT_MAX_GOODS,
        hp: DEFAULT_TRANSPORT_HP,
        maxHp: DEFAULT_TRANSPORT_HP,
        summoned: false,
        mounted: false,
        route: '',
        destNpc: '',
        walkPhase: '',
        walkProgress: 0,
        updatedAt: ts,
      };
      transports.set(String(cid), tp);
    }
    return tp;
  }

  // ------------------------------------------------------------------ Lifecycle
  async function webBagla(w, s) {
    web = w;
    sql = s;
    await ensureSchema();
    const cw = caravanWindow();
    await loadCaravanDepositsForEpoch(cw.epoch);
    await loadActiveDrops();
  }

  async function yukle(ch) {
    if (!ch?.id) return;
    const cid = String(ch.id);
    if (!(await ensureSchema())) return;
    try {
      const r = await web.request()
        .input('cid', sql.Int, Number(ch.id))
        .query('SELECT CharID, JobKind, JobAlias, JobLevel, JobXP, RegisteredAt, CanLeaveAt FROM dbo.WebCharJob WHERE CharID = @cid');
      const row = r.recordset?.[0];
      if (row) {
        const rec = {
          charId: Number(row.CharID),
          job: String(row.JobKind).toLowerCase(),
          alias: String(row.JobAlias),
          level: Number(row.JobLevel ?? 1),
          xp: Number(row.JobXP ?? 0),
          active: false,
          registeredAt: Number(row.RegisteredAt ?? 0),
          canLeaveAt: Number(row.CanLeaveAt ?? 0),
        };
        records.set(cid, rec);
        aliasIndex.set(rec.alias.toLowerCase(), cid);
      }

      const tr = await web.request()
        .input('cid', sql.Int, Number(ch.id))
        .query('SELECT CharID, TransportId, Code, Name, MaxSlots, HP, MaxHP, Summoned, Mounted, Route, DestNpc, WalkPhase, WalkProgress, UpdatedAt FROM dbo.WebJobTransport WHERE CharID = @cid');
      const trow = tr.recordset?.[0];
      if (trow) {
        transports.set(cid, {
          charId: Number(trow.CharID),
          transportId: Number(trow.TransportId),
          code: String(trow.Code),
          name: String(trow.Name),
          maxSlots: Number(trow.MaxSlots || DEFAULT_MAX_GOODS),
          hp: Number(trow.HP || DEFAULT_TRANSPORT_HP),
          maxHp: Number(trow.MaxHP || DEFAULT_TRANSPORT_HP),
          summoned: Boolean(trow.Summoned),
          mounted: Boolean(trow.Mounted),
          route: trow.Route ? String(trow.Route) : '',
          destNpc: trow.DestNpc ? String(trow.DestNpc) : '',
          walkPhase: trow.WalkPhase ? String(trow.WalkPhase) : '',
          walkProgress: Number(trow.WalkProgress || 0),
          updatedAt: Number(trow.UpdatedAt || 0),
        });
      }

      const cr = await web.request()
        .input('cid', sql.Int, Number(ch.id))
        .query('SELECT CargoID, CharID, OwnerCharID, OwnerName, OriginTown, GoodID, Qty, UnitBuyPrice, IsStolen, Status, DropID, CreatedAt, UpdatedAt FROM dbo.WebJobCargo WHERE CharID = @cid AND Status = \'CARRIED\' ORDER BY CargoID ASC');
      const list = (cr.recordset ?? []).map(rowToCargo);
      if (list.length) {
        cargos.set(cid, list);
        // If cargo survived restart, ensure transport stays summoned for consistency
        const tp = ensureTransportObj(cid);
        tp.summoned = true;
      } else {
        cargos.delete(cid);
      }
    } catch (e) {
      log(`sistem_job: yukle warning: ${String(e?.message ?? e).slice(0, 140)}`);
    }
  }

  function girisYolla(ws) {
    if (!ws?.char?.id) return;
    const cid = String(ws.char.id);
    const rec = records.get(cid) ?? null;
    const ts = nowFn();
    frame(ws, 'job.info', jobPayload(rec, ts));
    frame(ws, 'job.schedule', schedulePayload(ts));
    pushCargoState(ws);
    // Push active ground cargo drops in the same zone
    for (const d of drops.values()) {
      if (d.status === 'ACTIVE' && d.zoneId === ws.zoneId && d.expiresAt > ts) {
        frame(ws, 'trade.drop', dropPayload(d, ts));
      }
    }
  }

  function cancelCast(ws, reason = 'cancel') {
    const cid = ws?.char?.id !== undefined ? String(ws.char.id) : null;
    if (!cid) return false;
    const c = activeCasts.get(cid);
    if (!c) return false;
    clearTimeout(c.timer);
    activeCasts.delete(cid);
    frame(ws, 'job.cast', { action: c.action, cancelled: true, reason });
    return true;
  }

  function cancelThiefReturn(ws, reason = 'cancel') {
    const cid = ws?.char?.id !== undefined ? String(ws.char.id) : null;
    if (!cid) return false;
    const r = thiefReturns.get(cid);
    if (!r) return false;
    clearTimeout(r.timer);
    thiefReturns.delete(cid);
    frame(ws, 'trade.thief_return', { phase: 'cancelled', reason });
    frame(ws, 'trade.thief_button', thiefBtnPayload(cid));
    return true;
  }

  // ------------------------------------------------------------------ Job handlers
  function handleRegister(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    if (records.has(cid)) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.already_registered' });
      return true;
    }
    const kind = String(d?.job ?? d?.type ?? '').trim().toLowerCase();
    if (!VALID_JOBS.has(kind)) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.invalid_type' });
      return true;
    }
    const alias = validAlias(d?.name ?? d?.alias);
    if (!alias) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.invalid_name' });
      return true;
    }
    const low = alias.toLowerCase();
    if (aliasIndex.has(low) && aliasIndex.get(low) !== cid) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.name_taken' });
      return true;
    }
    const ts = nowFn();
    const rec = {
      charId: Number(ws.char.id),
      job: kind,
      alias,
      level: 1,
      xp: 0,
      active: false,
      registeredAt: ts,
      canLeaveAt: ts + leaveCooldownMs,
    };
    records.set(cid, rec);
    aliasIndex.set(low, cid);
    persistRecord(rec);
    frame(ws, 'job.update', jobPayload(rec, ts));
    frame(ws, 'sys.notice', { key: 'sys.job.registered', params: { job: kind, name: alias } });
    return true;
  }

  function handleActivate(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    const rec = records.get(cid);
    if (!rec) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.not_registered' });
      return true;
    }
    const on = Boolean(d?.on);
    if (on === rec.active) {
      frame(ws, 'job.update', jobPayload(rec));
      frame(ws, 'trade.transport_button', transportBtnPayload(cid));
      return true;
    }
    if (!on && cargoTotals(cid).count > 0) {
      frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.job.cargo_loaded' });
      return true;
    }
    if (on && !isSafeZone(ws.zoneId, ws.char?.x, ws.char?.z)) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.safe_zone_only' });
      return true;
    }
    cancelCast(ws, 'cancel');
    const action = on ? 'activate' : 'deactivate';
    const ts = nowFn();
    const endsAt = ts + Math.max(0, Number(castMs));
    const finish = () => {
      activeCasts.delete(cid);
      rec.active = on;
      const doneTs = nowFn();
      frame(ws, 'job.update', jobPayload(rec, doneTs));
      frame(ws, 'trade.transport_button', transportBtnPayload(cid));
      if (rec.job === 'thief') frame(ws, 'trade.thief_button', thiefBtnPayload(cid));
      broadcast(ws.zoneId, 'entity.job', entityJobPayload(ws, rec), null);
    };
    if (castMs <= 0) {
      finish();
      return true;
    }
    frame(ws, 'job.cast', { action, startsAt: ts, endsAt, durationMs: castMs, cancelled: false });
    const timer = setTimeout(() => {
      frame(ws, 'job.cast', { action, done: true, cancelled: false });
      finish();
    }, castMs);
    if (typeof timer.unref === 'function') timer.unref();
    activeCasts.set(cid, { action, ws, timer, startsAt: ts, endsAt });
    return true;
  }

  function handleLeave(ws) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    const rec = records.get(cid);
    if (!rec) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.not_registered' });
      return true;
    }
    if (rec.active) {
      frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.job.active' });
      return true;
    }
    if (cargoTotals(cid).count > 0) {
      frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.job.cargo_loaded' });
      return true;
    }
    const ts = nowFn();
    if (ts < rec.canLeaveAt) {
      frame(ws, 'err', { code: 'ERR_COOLDOWN', key: 'err.job.leave_cooldown', params: { ms: rec.canLeaveAt - ts } });
      return true;
    }
    cancelCast(ws, 'cancel');
    records.delete(cid);
    aliasIndex.delete(rec.alias.toLowerCase());
    deleteRecord(rec.charId);
    frame(ws, 'job.update', jobPayload(null, ts));
    frame(ws, 'trade.transport_button', { show: false, summoned: false, dismiss: false });
    broadcast(ws.zoneId, 'entity.job', entityJobPayload(ws, null), null);
    return true;
  }

  function handleInfo(ws) {
    if (!ws?.char?.id) return true;
    girisYolla(ws);
    return true;
  }

  // ------------------------------------------------------------------ Caravan escrow (SQL-persistent)
  function handleCaravanState(ws) {
    frame(ws, 'caravan.state', caravanPayload(ws?.char?.id ?? null));
    return true;
  }

  function handleCaravanDeposit(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    const validate = () => {
      const rec = records.get(cid);
      if (!rec || rec.job !== 'trader' || !rec.active) {
        frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.trader_required' });
        return null;
      }
      const ts = nowFn();
      const w = caravanWindow(ts);
      if (w.phase !== 'open') {
        frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.caravan.closed' });
        return null;
      }
      const amount = Number(d?.gold);
      if (!Number.isSafeInteger(amount) || amount <= 0) {
        frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.caravan.invalid_gold' });
        return null;
      }
      const existing = caravanDeposits.get(cid) ?? 0;
      if (existing + amount > CARAVAN_MAX_DEPOSIT) {
        frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.caravan.max_deposit' });
        return null;
      }
      const curGold = Number(ws.char.gold ?? 0);
      if (!Number.isFinite(curGold) || curGold < amount) {
        frame(ws, 'err', { code: 'ERR_NO_GOLD' });
        return null;
      }
      return { ts, w, amount, existing, curGold, nextTotal: existing + amount };
    };

    // Fast-path synchronous execution when SQL is not attached (keeps legacy unit tests exact)
    if (!web || !sql) {
      const v = validate();
      if (!v) return true;
      ws.char.gold = v.curGold - v.amount;
      caravanDeposits.set(cid, v.nextTotal);
      pushGold(ws);
      frame(ws, 'caravan.state', caravanPayload(cid, v.ts));
      return true;
    }

    // Immediate validation check so callers see errors promptly, re-checked under char lock for concurrency safety
    if (!validate()) return true;
    withCharLock(cid, async () => {
      const v = validate();
      if (!v) return;
      ws.char.gold = v.curGold - v.amount;
      if (await ensureSchema()) {
        try {
          await web.request()
            .input('ep', sql.BigInt, v.w.epoch)
            .input('cid', sql.Int, Number(cid))
            .input('g', sql.BigInt, v.nextTotal)
            .input('ts', sql.BigInt, v.ts)
            .query(`
              MERGE dbo.WebJobCaravanDeposit AS t
              USING (SELECT @ep AS Epoch, @cid AS CharID) AS s ON (t.Epoch = s.Epoch AND t.CharID = s.CharID)
              WHEN MATCHED THEN UPDATE SET Gold=@g, UpdatedAt=@ts
              WHEN NOT MATCHED THEN INSERT (Epoch, CharID, Gold, UpdatedAt) VALUES (@ep, @cid, @g, @ts);
            `);
        } catch (e) {
          ws.char.gold = v.curGold; // rollback in-memory gold
          log(`sistem_job: caravan deposit SQL error: ${String(e?.message ?? e).slice(0, 140)}`);
          frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.caravan.db_failed' });
          return;
        }
      }
      caravanDeposits.set(cid, v.nextTotal);
      pushGold(ws);
      frame(ws, 'caravan.state', caravanPayload(cid, v.ts));
    });
    return true;
  }

  // ------------------------------------------------------------------ Job Goods Delivery
  async function handleTransport(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    await withCharLock(cid, async () => {
      const rec = records.get(cid);
      if (!rec || !rec.active || (rec.job !== 'trader' && rec.job !== 'thief')) {
        frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.trader_required' });
        return;
      }
      const op = String(d?.op ?? '').trim().toLowerCase();
      const ts = nowFn();
      const tp = ensureTransportObj(cid, ts);
      const { count } = cargoTotals(cid);

      if (op === 'summon') {
        tp.summoned = true;
        tp.hp = Math.max(1, tp.hp || tp.maxHp);
        tp.updatedAt = ts;
        await persistTransport(tp);
      } else if (op === 'mount') {
        if (!tp.summoned) {
          frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.trade.no_transport' });
          return;
        }
        tp.mounted = true;
        tp.updatedAt = ts;
        await persistTransport(tp);
        broadcast(ws.zoneId, 'trade.mount', { transport: tp.transportId, rider: ws.entityId }, null);
      } else if (op === 'dismount') {
        tp.mounted = false;
        tp.updatedAt = ts;
        await persistTransport(tp);
        broadcast(ws.zoneId, 'trade.mount', { transport: tp.transportId, rider: null }, null);
      } else if (op === 'dismiss') {
        if (count > 0) {
          frame(ws, 'err', { code: 'ERR_BUSY', key: 'err.trade.cargo_not_empty' });
          return;
        }
        if (tp.mounted) {
          tp.mounted = false;
          broadcast(ws.zoneId, 'trade.mount', { transport: tp.transportId, rider: null }, null);
        }
        tp.summoned = false;
        tp.route = '';
        tp.destNpc = '';
        tp.walkPhase = '';
        tp.walkProgress = 0;
        tp.updatedAt = ts;
        await persistTransport(tp);
      } else {
        frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.trade.bad_transport_op' });
        return;
      }

      frame(ws, 'cos.cargo', cargoPayload(cid));
      frame(ws, 'trade.transport_button', transportBtnPayload(cid));
      frame(ws, 'trade.walk.state', walkPayload(tp));
    });
    return true;
  }

  function handleShop(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    const npcKey = String(d?.npc ?? '').trim();
    const npc = TRADE_NPCS[npcKey];
    if (!npc) {
      frame(ws, 'err', { code: 'ERR_NOT_FOUND', key: 'err.trade.npc_not_found' });
      return true;
    }
    if (!checkNpcProximity(ws, npc)) {
      frame(ws, 'err', { code: 'ERR_RANGE', key: 'err.trade.npc_range' });
      return true;
    }
    lastShopNpc.set(cid, npc.id);
    const { list, stolenCount } = cargoTotals(cid);

    // Thief village fence: show sell button when carrying stolen goods
    if (npc.kind === 'thief') {
      const td = stolenCount > 0 ? thiefDeliverPayload(cid) : null;
      if (td) frame(ws, 'thief.deliver', td);
      frame(ws, 'trade.shop', { npc: npc.id, npcName: npc.name, town: npc.town, goods: [] });
      return true;
    }

    // Trader specialty shop: if player carries goods from a DIFFERENT town, return goods: []
    // so trade_shop_window.gd::can_sell() lights up "Sell goods (N)" automatically.
    const hasForeignGoods = list.some((c) => !c.isStolen && c.originTown !== npc.town);
    if (hasForeignGoods) {
      frame(ws, 'trade.shop', { npc: npc.id, npcName: npc.name, town: npc.town, goods: [], sellMode: true });
      return true;
    }

    const goods = goodsForTown(npc.town).map((g) => ({
      id: g.id,
      name: g.name,
      price: g.price,
      sellPrice: Math.floor(g.price * TRADER_SELL_QUOTE),
      max: transports.get(cid)?.maxSlots ?? DEFAULT_MAX_GOODS,
      icon: g.icon,
    }));
    frame(ws, 'trade.shop', { npc: npc.id, npcName: npc.name, town: npc.town, goods });
    return true;
  }

  async function handleBuy(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    await withCharLock(cid, async () => {
      const rec = records.get(cid);
      if (!rec || rec.job !== 'trader' || !rec.active) {
        return refuse(ws, 'trader_required', 'err.job.trader_required');
      }
      const tp = transports.get(cid);
      if (!tp || !tp.summoned) {
        return refuse(ws, 'no_transport', 'err.trade.no_transport');
      }
      const gid = String(d?.id ?? '').trim();
      const good = TRADE_GOODS[gid];
      if (!good) {
        return refuse(ws, 'unknown_good', 'err.trade.unknown_good');
      }
      const npcKey = String(d?.npc ?? lastShopNpc.get(cid) ?? '').trim();
      const npc = TRADE_NPCS[npcKey];
      if (npc && npc.kind === 'trader') {
        if (!checkNpcProximity(ws, npc)) {
          return refuse(ws, 'npc_range', 'err.trade.npc_range', 'ERR_RANGE');
        }
        if (npc.town !== good.town) {
          return refuse(ws, 'wrong_town', 'err.trade.wrong_town');
        }
      }
      const qty = Number(d?.qty);
      if (!Number.isSafeInteger(qty) || qty <= 0 || qty > tp.maxSlots) {
        return refuse(ws, 'invalid_qty', 'err.trade.invalid_qty');
      }
      const { count } = cargoTotals(cid);
      if (count + qty > tp.maxSlots) {
        return refuse(ws, 'full', 'err.trade.cargo_full');
      }
      const cost = good.price * qty; // Server-authoritative price!
      const curGold = Number(ws.char.gold ?? 0);
      if (!Number.isFinite(curGold) || curGold < cost) {
        return refuse(ws, 'gold', 'err.no_gold', 'ERR_NO_GOLD');
      }

      const ts = nowFn();
      const idemKey = makeIdemKey('buy', [cid, gid, qty, d?.nonce || `${ts}_${crypto.randomBytes(4).toString('hex')}`]);
      let cargoId = localCargoSeq++;

      ws.char.gold = curGold - cost;
      if (await ensureSchema()) {
        try {
          const tx = new sql.Transaction(web);
          await tx.begin();
          try {
            const req = new sql.Request(tx);
            req.input('cid', sql.Int, Number(cid));
            req.input('ocid', sql.Int, Number(cid));
            req.input('oname', sql.VarChar(64), String(ws.char.name ?? rec.alias).slice(0, 64));
            req.input('town', sql.VarChar(24), good.town);
            req.input('gid', sql.VarChar(48), good.id);
            req.input('qty', sql.Int, qty);
            req.input('price', sql.BigInt, good.price);
            req.input('ts', sql.BigInt, ts);
            const ins = await req.query(`
              INSERT INTO dbo.WebJobCargo (CharID, OwnerCharID, OwnerName, OriginTown, GoodID, Qty, UnitBuyPrice, IsStolen, Status, CreatedAt, UpdatedAt)
              OUTPUT INSERTED.CargoID
              VALUES (@cid, @ocid, @oname, @town, @gid, @qty, @price, 0, 'CARRIED', @ts, @ts);
            `);
            cargoId = Number(ins.recordset[0].CargoID);

            const sreq = new sql.Request(tx);
            sreq.input('key', sql.VarChar(128), idemKey);
            sreq.input('cid', sql.Int, Number(cid));
            sreq.input('ref', sql.VarChar(256), `cargo:${cargoId}:${good.id}x${qty}`);
            sreq.input('gd', sql.BigInt, -cost);
            sreq.input('ts', sql.BigInt, ts);
            await sreq.query(`
              INSERT INTO dbo.WebJobSettlement (IdempotencyKey, Kind, CharID, CargoRef, GoldDelta, Profit, JobXP, CreatedAt)
              VALUES (@key, 'BUY', @cid, @ref, @gd, 0, 0, @ts);
            `);
            await tx.commit();
            localSettlementKeys.add(idemKey);
          } catch (inner) {
            await tx.rollback();
            throw inner;
          }
        } catch (e) {
          ws.char.gold = curGold; // rollback in-memory gold
          log(`sistem_job: trade.buy SQL failed: ${String(e?.message ?? e).slice(0, 140)}`);
          return refuse(ws, 'db_error', 'err.trade.db_error');
        }
      } else {
        await recordSettlement({ key: idemKey, kind: 'BUY', charId: cid, cargoRef: `cargo:${cargoId}:${good.id}x${qty}`, goldDelta: -cost, ts });
      }

      const list = cargos.get(cid) ?? [];
      list.push({
        cargoId,
        charId: Number(cid),
        ownerCharId: Number(cid),
        ownerName: String(ws.char.name ?? rec.alias),
        originTown: good.town,
        goodId: good.id,
        qty,
        unitBuyPrice: good.price,
        isStolen: false,
        status: 'CARRIED',
        dropId: null,
        createdAt: ts,
        updatedAt: ts,
      });
      cargos.set(cid, list);

      const destNpcId = defaultDestNpc(good.town);
      tp.destNpc = destNpcId;
      tp.route = routeName(good.town, TRADE_NPCS[destNpcId]?.town ?? 'hotan');
      tp.updatedAt = ts;
      await persistTransport(tp);

      pushGold(ws);
      frame(ws, 'cos.cargo', cargoPayload(cid));
      frame(ws, 'trade.transport_button', transportBtnPayload(cid));
      frame(ws, 'trade.result', { outcome: 'bought', id: good.id, qty, cost, cargoId });
    });
    return true;
  }

  async function handleUnload(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    await withCharLock(cid, async () => {
      const list = getCargoList(cid);
      const idx = Number(d?.slot ?? d?.cell ?? -1);
      if (!Number.isInteger(idx) || idx < 0 || idx >= list.length) {
        frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.trade.bad_slot' });
        return;
      }
      const target = list[idx];
      const ts = nowFn();
      if (await ensureSchema()) {
        const r = await web.request()
          .input('id', sql.BigInt, target.cargoId)
          .input('cid', sql.Int, Number(cid))
          .input('ts', sql.BigInt, ts)
          .query('UPDATE dbo.WebJobCargo SET Status=\'UNLOADED\', UpdatedAt=@ts WHERE CargoID=@id AND CharID=@cid AND Status=\'CARRIED\'');
        if (!r.rowsAffected?.[0]) {
          frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.trade.cargo_changed' });
          return;
        }
      }
      target.status = 'UNLOADED';
      cargos.set(cid, list.filter((c) => c.status === 'CARRIED'));
      frame(ws, 'cos.cargo', cargoPayload(cid));
      frame(ws, 'trade.transport_button', transportBtnPayload(cid));
      const rec = records.get(cid);
      if (rec?.job === 'thief') frame(ws, 'trade.thief_button', thiefBtnPayload(cid));
    });
    return true;
  }

  async function handleWalk(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    await withCharLock(cid, async () => {
      const tp = ensureTransportObj(cid);
      const op = String(d?.op ?? '').trim().toLowerCase();
      const ts = nowFn();
      const rec = records.get(cid);
      if (op === 'start' || op === 'resume') {
        const isThief = rec?.job === 'thief';
        if (isThief) {
          tp.route = 'thief';
          tp.destNpc = 'thief_buy';
        } else if (!tp.route) {
          const first = getCargoList(cid)[0];
          tp.destNpc = first ? defaultDestNpc(first.originTown) : 'hotan_special';
          tp.route = first ? routeName(first.originTown, TRADE_NPCS[tp.destNpc]?.town ?? 'hotan') : 'jangan_hotan';
        }
        tp.walkPhase = 'walking';
        tp.updatedAt = ts;
      } else if (op === 'stop') {
        tp.walkPhase = 'paused';
        tp.updatedAt = ts;
      } else if (op === 'arrive') {
        tp.walkPhase = 'arrived';
        tp.walkProgress = 1.0;
        tp.updatedAt = ts;
      }
      await persistTransport(tp);
      frame(ws, 'trade.walk.state', walkPayload(tp));
    });
    return true;
  }

  async function settleHunterEscort(traderWs, traderRec, profit, qty, cargoHash, ts) {
    if (profit <= 0) return [];
    const poolGold = Math.floor(profit * HUNTER_ESCORT_RATE);
    if (poolGold <= 0) return [];
    const eligible = [];
    for (const other of istemciler()) {
      if (!other?.isAuthed || !other.char?.id || other === traderWs) continue;
      if (other.zoneId !== traderWs.zoneId) continue;
      const hr = records.get(String(other.char.id));
      if (!hr || hr.job !== 'hunter' || !hr.active) continue;
      if (!enforceNpcRange || dist2D(other.char.x, other.char.z, traderWs.char.x, traderWs.char.z) <= ESCORT_RANGE) {
        eligible.push({ ws: other, rec: hr });
      }
    }
    if (!eligible.length) return [];
    const share = Math.floor(poolGold / eligible.length);
    const xpGain = Math.max(10, Math.floor(15 * qty / eligible.length));
    if (share <= 0) return [];
    const rewarded = [];
    for (const { ws: hws, rec: hr } of eligible) {
      const hcid = String(hws.char.id);
      const idemKey = makeIdemKey('hunter_escort', [hcid, traderRec.charId, cargoHash]);
      try {
        const inserted = await recordSettlement({
          key: idemKey,
          kind: 'HUNTER_REWARD',
          charId: hcid,
          counterpartyCharId: traderRec.charId,
          cargoRef: `escort:${cargoHash}`,
          goldDelta: share,
          profit: share,
          jobXp: xpGain,
          ts,
        });
        if (!inserted) continue;
        hws.char.gold = Number(hws.char.gold ?? 0) + share;
        addJobXp(hr, xpGain);
        await persistRecord(hr);
        pushGold(hws);
        frame(hws, 'job.update', jobPayload(hr, ts));
        frame(hws, 'trade.share', { amount: share, fromName: traderRec.alias, qty, xp: xpGain });
        rewarded.push({ charId: Number(hcid), share, xp: xpGain });
      } catch (e) {
        log(`sistem_job: hunter escort error: ${String(e?.message ?? e).slice(0, 120)}`);
      }
    }
    return rewarded;
  }

  async function executeDelivery(ws, d, isSellAll = true) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    await withCharLock(cid, async () => {
      const rec = records.get(cid);
      if (!rec || !rec.active) {
        return refuse(ws, 'job_required', 'err.job.not_registered');
      }
      const npcKey = String(d?.npc ?? lastShopNpc.get(cid) ?? (rec.job === 'thief' ? 'thief_buy' : '')).trim();
      const npc = TRADE_NPCS[npcKey];
      if (!npc) {
        return refuse(ws, 'npc_not_found', 'err.trade.npc_not_found');
      }
      if (!checkNpcProximity(ws, npc)) {
        return refuse(ws, 'npc_range', 'err.trade.npc_range', 'ERR_RANGE');
      }

      const list = getCargoList(cid);
      if (!list.length) {
        return refuse(ws, 'nothing', 'err.trade.no_cargo');
      }

      const ts = nowFn();

      // ---- THIEF stolen goods delivery ----
      if (rec.job === 'thief') {
        if (npc.kind !== 'thief') {
          return refuse(ws, 'wrong_npc', 'err.trade.thief_npc_required');
        }
        const stolen = list.filter((c) => c.isStolen);
        if (!stolen.length) {
          return refuse(ws, 'nothing', 'err.trade.no_stolen_cargo');
        }
        const ids = stolen.map((c) => c.cargoId);
        const cargoHash = ids.sort((a, b) => a - b).join(',');
        const idemKey = makeIdemKey('thief_sell', [cid, cargoHash]);
        let payout = 0;
        let qtyTotal = 0;
        for (const c of stolen) {
          qtyTotal += c.qty;
          payout += Math.floor(c.qty * c.unitBuyPrice * THIEF_SELL_RATE);
        }
        const xpGain = 30 * qtyTotal;

        if (await ensureSchema()) {
          const tx = new sql.Transaction(web);
          await tx.begin();
          try {
            const idList = ids.map((n) => Math.trunc(Number(n))).join(',');
            const ur = await new sql.Request(tx)
              .input('cid', sql.Int, Number(cid))
              .input('ts', sql.BigInt, ts)
              .query(`UPDATE dbo.WebJobCargo SET Status='STOLEN_SOLD', UpdatedAt=@ts WHERE CharID=@cid AND Status='CARRIED' AND IsStolen=1 AND CargoID IN (${idList})`);
            if (Number(ur.rowsAffected?.[0] ?? 0) !== ids.length) {
              await tx.rollback();
              return refuse(ws, 'already_settled', 'err.trade.already_settled');
            }
            const sreq = new sql.Request(tx);
            sreq.input('key', sql.VarChar(128), idemKey);
            sreq.input('cid', sql.Int, Number(cid));
            sreq.input('ref', sql.VarChar(256), `stolen:${cargoHash}`);
            sreq.input('gd', sql.BigInt, payout);
            sreq.input('pr', sql.BigInt, payout);
            sreq.input('xp', sql.BigInt, xpGain);
            sreq.input('ts', sql.BigInt, ts);
            await sreq.query(`
              INSERT INTO dbo.WebJobSettlement (IdempotencyKey, Kind, CharID, CargoRef, GoldDelta, Profit, JobXP, CreatedAt)
              VALUES (@key, 'THIEF_SELL', @cid, @ref, @gd, @pr, @xp, @ts);
            `);
            await tx.commit();
            localSettlementKeys.add(idemKey);
          } catch (e) {
            try { await tx.rollback(); } catch { /* ignore */ }
            log(`sistem_job: thief sell SQL failed: ${String(e?.message ?? e).slice(0, 140)}`);
            return refuse(ws, 'already_settled', 'err.trade.already_settled');
          }
        } else {
          const ok = await recordSettlement({ key: idemKey, kind: 'THIEF_SELL', charId: cid, cargoRef: `stolen:${cargoHash}`, goldDelta: payout, profit: payout, jobXp: xpGain, ts });
          if (!ok) return refuse(ws, 'already_settled', 'err.trade.already_settled');
        }

        for (const c of stolen) c.status = 'STOLEN_SOLD';
        cargos.set(cid, list.filter((c) => c.status === 'CARRIED'));
        ws.char.gold = Number(ws.char.gold ?? 0) + payout;
        addJobXp(rec, xpGain);
        await persistRecord(rec);
        const tp = ensureTransportObj(cid, ts);
        tp.route = ''; tp.destNpc = ''; tp.walkPhase = ''; tp.walkProgress = 0; tp.updatedAt = ts;
        await persistTransport(tp);
        cancelThiefReturn(ws, 'done');
        pushGold(ws);
        frame(ws, 'job.update', jobPayload(rec, ts));
        frame(ws, 'cos.cargo', cargoPayload(cid));
        frame(ws, 'trade.thief_button', thiefBtnPayload(cid));
        frame(ws, 'trade.walk.state', walkPayload(tp));
        frame(ws, 'trade.result', { outcome: 'stolen_sold', payout, profit: payout, thief: true, qty: qtyTotal, xp: xpGain });
        return;
      }

      // ---- TRADER legal goods delivery ----
      if (rec.job !== 'trader' || npc.kind !== 'trader') {
        return refuse(ws, 'wrong_npc', 'err.job.trader_required');
      }
      const filterId = !isSellAll && d?.id ? String(d.id) : null;
      const eligible = list.filter((c) => !c.isStolen && c.originTown !== npc.town && (!filterId || c.goodId === filterId));
      if (!eligible.length) {
        const sameTownOnly = list.some((c) => !c.isStolen && c.originTown === npc.town);
        return refuse(ws, sameTownOnly ? 'same_town' : 'nothing', sameTownOnly ? 'err.trade.same_town' : 'err.trade.no_cargo');
      }

      const ids = eligible.map((c) => c.cargoId);
      const cargoHash = ids.sort((a, b) => a - b).join(',');
      const idemKey = makeIdemKey('trader_deliver', [cid, npc.town, cargoHash]);
      let cost = 0;
      let payout = 0;
      let qtyTotal = 0;
      for (const c of eligible) {
        qtyTotal += c.qty;
        const cCost = c.qty * c.unitBuyPrice;
        cost += cCost;
        payout += Math.floor(cCost * TRADER_SELL_QUOTE);
      }
      const profit = payout - cost;
      const xpGain = 25 * qtyTotal;

      if (await ensureSchema()) {
        const tx = new sql.Transaction(web);
        await tx.begin();
        try {
          const idList = ids.map((n) => Math.trunc(Number(n))).join(',');
          const ur = await new sql.Request(tx)
            .input('cid', sql.Int, Number(cid))
            .input('ts', sql.BigInt, ts)
            .query(`UPDATE dbo.WebJobCargo SET Status='SOLD', UpdatedAt=@ts WHERE CharID=@cid AND Status='CARRIED' AND IsStolen=0 AND CargoID IN (${idList})`);
          if (Number(ur.rowsAffected?.[0] ?? 0) !== ids.length) {
            await tx.rollback();
            return refuse(ws, 'already_settled', 'err.trade.already_settled');
          }
          const sreq = new sql.Request(tx);
          sreq.input('key', sql.VarChar(128), idemKey);
          sreq.input('cid', sql.Int, Number(cid));
          sreq.input('ref', sql.VarChar(256), `deliver:${npc.town}:${cargoHash}`);
          sreq.input('gd', sql.BigInt, payout);
          sreq.input('pr', sql.BigInt, profit);
          sreq.input('xp', sql.BigInt, xpGain);
          sreq.input('ts', sql.BigInt, ts);
          await sreq.query(`
            INSERT INTO dbo.WebJobSettlement (IdempotencyKey, Kind, CharID, CargoRef, GoldDelta, Profit, JobXP, CreatedAt)
            VALUES (@key, 'TRADER_DELIVER', @cid, @ref, @gd, @pr, @xp, @ts);
          `);
          await tx.commit();
          localSettlementKeys.add(idemKey);
        } catch (e) {
          try { await tx.rollback(); } catch { /* ignore */ }
          log(`sistem_job: trader deliver SQL failed: ${String(e?.message ?? e).slice(0, 140)}`);
          return refuse(ws, 'already_settled', 'err.trade.already_settled');
        }
      } else {
        const ok = await recordSettlement({ key: idemKey, kind: 'TRADER_DELIVER', charId: cid, cargoRef: `deliver:${npc.town}:${cargoHash}`, goldDelta: payout, profit, jobXp: xpGain, ts });
        if (!ok) return refuse(ws, 'already_settled', 'err.trade.already_settled');
      }

      for (const c of eligible) c.status = 'SOLD';
      const remaining = list.filter((c) => c.status === 'CARRIED');
      cargos.set(cid, remaining);
      ws.char.gold = Number(ws.char.gold ?? 0) + payout;
      addJobXp(rec, xpGain);
      await persistRecord(rec);

      const tp = ensureTransportObj(cid, ts);
      if (!remaining.length) {
        tp.route = ''; tp.destNpc = ''; tp.walkPhase = ''; tp.walkProgress = 0; tp.updatedAt = ts;
        await persistTransport(tp);
      }

      const hunterShares = await settleHunterEscort(ws, rec, profit, qtyTotal, cargoHash, ts);
      pushGold(ws);
      frame(ws, 'job.update', jobPayload(rec, ts));
      frame(ws, 'cos.cargo', cargoPayload(cid));
      frame(ws, 'trade.transport_button', transportBtnPayload(cid));
      frame(ws, 'trade.walk.state', walkPayload(tp));
      frame(ws, 'trade.result', {
        outcome: 'sold',
        payout,
        cost,
        profit,
        qty: qtyTotal,
        xp: xpGain,
        hunterShares,
      });
    });
    return true;
  }

  async function handlePick(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    const dropId = String(d?.id ?? '').trim();
    if (!dropId) {
      return refuse(ws, 'not_found', 'err.trade.drop_not_found');
    }
    await withDropLock(dropId, async () => {
      await withCharLock(cid, async () => {
        const rec = records.get(cid);
        if (!rec || !rec.active || (rec.job !== 'thief' && rec.job !== 'trader')) {
          return refuse(ws, 'job_required', 'err.job.thief_required');
        }
        const drop = drops.get(dropId);
        const ts = nowFn();
        if (!drop || drop.status !== 'ACTIVE') {
          return refuse(ws, 'gone', 'err.trade.drop_not_found');
        }
        if (drop.expiresAt <= ts) {
          drop.status = 'EXPIRED';
          drops.delete(dropId);
          frame(ws, 'trade.result', { outcome: 'expired', dropId });
          broadcast(drop.zoneId, 'trade.drop', { id: dropId, goods: [], expiresAt: 0 }, null);
          return;
        }
        if (drop.zoneId !== ws.zoneId) {
          return refuse(ws, 'range', 'err.trade.drop_range', 'ERR_RANGE');
        }
        if (enforceNpcRange && dist2D(ws.char?.x, ws.char?.z, drop.x, drop.z) > PICK_RANGE) {
          return refuse(ws, 'range', 'err.trade.drop_range', 'ERR_RANGE');
        }
        const isOwner = drop.ownerCharId === Number(cid);
        if (rec.job === 'thief' && isOwner) {
          return refuse(ws, 'own_goods', 'err.trade.own_goods');
        }
        if (rec.job === 'thief' && drop.ownerOnlyUntil > ts) {
          return refuse(ws, 'owner_only', 'err.trade.owner_only');
        }
        if (rec.job === 'trader' && !isOwner) {
          return refuse(ws, 'not_owner', 'err.trade.not_owner');
        }

        const asStolen = rec.job === 'thief';
        const dropQty = drop.goods.reduce((s, g) => s + g.qty, 0);
        const tp = ensureTransportObj(cid, ts);
        const { count } = cargoTotals(cid);
        if (count + dropQty > tp.maxSlots) {
          return refuse(ws, 'full', 'err.trade.cargo_full');
        }

        if (await ensureSchema()) {
          const tx = new sql.Transaction(web);
          await tx.begin();
          try {
            const dr = await new sql.Request(tx)
              .input('did', sql.VarChar(48), dropId)
              .input('cid', sql.Int, Number(cid))
              .input('ts', sql.BigInt, ts)
              .query('UPDATE dbo.WebJobDrop SET Status=\'PICKED\', PickedByCharID=@cid, UpdatedAt=@ts WHERE DropID=@did AND Status=\'ACTIVE\' AND ExpiresAt>@ts');
            if (!dr.rowsAffected?.[0]) {
              await tx.rollback();
              return refuse(ws, 'already_picked', 'err.trade.already_picked');
            }
            await new sql.Request(tx)
              .input('did', sql.VarChar(48), dropId)
              .input('cid', sql.Int, Number(cid))
              .input('stolen', sql.Bit, asStolen ? 1 : 0)
              .input('ts', sql.BigInt, ts)
              .query('UPDATE dbo.WebJobCargo SET CharID=@cid, IsStolen=@stolen, Status=\'CARRIED\', DropID=NULL, UpdatedAt=@ts WHERE DropID=@did AND Status=\'DROPPED\'');
            await tx.commit();
          } catch (e) {
            try { await tx.rollback(); } catch { /* ignore */ }
            log(`sistem_job: trade.pick SQL failed: ${String(e?.message ?? e).slice(0, 140)}`);
            return refuse(ws, 'already_picked', 'err.trade.already_picked');
          }
        }

        // Atomic in-memory state transfer
        drop.status = 'PICKED';
        drop.pickedByCharId = Number(cid);
        drops.delete(dropId);

        const curList = getCargoList(cid);
        for (const g of drop.goods) {
          g.charId = Number(cid);
          g.isStolen = asStolen;
          g.status = 'CARRIED';
          g.dropId = null;
          g.updatedAt = ts;
          curList.push(g);
        }
        cargos.set(cid, curList);
        tp.summoned = true;
        tp.updatedAt = ts;
        await persistTransport(tp);

        await recordSettlement({
          key: makeIdemKey(asStolen ? 'thief_steal' : 'trader_recover', [cid, dropId]),
          kind: asStolen ? 'THIEF_STEAL' : 'BUY',
          charId: cid,
          counterpartyCharId: drop.ownerCharId,
          cargoRef: `drop:${dropId}`,
          goldDelta: 0,
          ts,
        });

        broadcast(drop.zoneId, 'trade.drop', { id: dropId, goods: [], expiresAt: 0 }, null);
        frame(ws, 'cos.cargo', cargoPayload(cid));
        frame(ws, 'trade.transport_button', transportBtnPayload(cid));
        if (asStolen) {
          frame(ws, 'trade.thief_button', thiefBtnPayload(cid));
          frame(ws, 'thief.deliver', thiefDeliverPayload(cid));
        }
        frame(ws, 'trade.result', { outcome: asStolen ? 'stolen' : 'recovered', dropId, qty: dropQty });
      });
    });
    return true;
  }

  function handleThiefReturn(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    const op = String(d?.op ?? 'start').toLowerCase();
    if (op === 'cancel') {
      cancelThiefReturn(ws, 'cancelled');
      return true;
    }
    const rec = records.get(cid);
    if (!rec || rec.job !== 'thief' || !rec.active || cargoTotals(cid).stolenCount <= 0) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.trade.no_stolen_cargo' });
      return true;
    }
    cancelThiefReturn(ws, 'restart');
    const ts = nowFn();
    const endsAt = ts + THIEF_RETURN_MS;
    const timer = setTimeout(() => {
      thiefReturns.delete(cid);
      const np = TRADE_NPCS.thief_buy;
      ws.char.x = np.x;
      ws.char.z = np.z;
      frame(ws, 'trade.thief_return', { phase: 'done' });
      frame(ws, 'trade.thief_button', thiefBtnPayload(cid));
    }, THIEF_RETURN_MS);
    if (typeof timer.unref === 'function') timer.unref();
    thiefReturns.set(cid, { startsAt: ts, endsAt, timer });
    frame(ws, 'trade.thief_return', { phase: 'active', startAt: ts, endsAt, totalMs: THIEF_RETURN_MS });
    frame(ws, 'trade.thief_button', thiefBtnPayload(cid));
    return true;
  }

  // ------------------------------------------------------------------ Combat kill hook (steal & hunter bounty)
  async function onPlayerKill(killerWs, victimWs) {
    if (!killerWs?.char?.id || !victimWs?.char?.id) return false;
    if (killerWs.char.id === victimWs.char.id) return false;
    const kCid = String(killerWs.char.id);
    const vCid = String(victimWs.char.id);
    const kr = records.get(kCid);
    const vr = records.get(vCid);
    if (!kr?.active || !vr?.active) return false;
    if (isSafeZone(victimWs.zoneId, victimWs.char?.x, victimWs.char?.z)) return false;

    const vList = getCargoList(vCid);
    if (!vList.length) return false;

    const ts = nowFn();
    // Case A: Thief kills Trader -> Trader drops cargo for Thief to steal
    if (kr.job === 'thief' && vr.job === 'trader') {
      return dropCargoForVictim(victimWs, vCid, vr, vList, 0, 'killed_by_thief', ts);
    }
    // Case B: Hunter kills Thief carrying stolen cargo -> drops cargo with owner recovery priority + awards bounty
    if (kr.job === 'hunter' && vr.job === 'thief') {
      const stolen = vList.filter((c) => c.isStolen);
      if (!stolen.length) return false;
      const drop = await dropCargoForVictim(victimWs, vCid, vr, stolen, ts + HUNTER_RECOVERY_OWNER_MS, 'killed_by_hunter', ts);
      if (!drop) return false;
      let stolenValue = 0;
      let qtyTotal = 0;
      for (const c of stolen) { stolenValue += c.qty * c.unitBuyPrice; qtyTotal += c.qty; }
      const bounty = Math.floor(stolenValue * HUNTER_BOUNTY_RATE);
      const xpGain = 30 * qtyTotal;
      const idemKey = makeIdemKey('hunter_bounty', [kCid, vCid, drop.dropId]);
      const ok = await recordSettlement({
        key: idemKey,
        kind: 'HUNTER_REWARD',
        charId: kCid,
        counterpartyCharId: Number(vCid),
        cargoRef: `bounty:${drop.dropId}`,
        goldDelta: bounty,
        profit: bounty,
        jobXp: xpGain,
        ts,
      });
      if (ok && bounty > 0) {
        killerWs.char.gold = Number(killerWs.char.gold ?? 0) + bounty;
        addJobXp(kr, xpGain);
        await persistRecord(kr);
        pushGold(killerWs);
        frame(killerWs, 'job.update', jobPayload(kr, ts));
        frame(killerWs, 'trade.share', { amount: bounty, fromName: vr.alias, qty: qtyTotal, xp: xpGain, bounty: true });
      }
      return true;
    }
    return false;
  }

  async function dropCargoForVictim(victimWs, vCid, vr, list, ownerOnlyUntil, reason, ts) {
    return await withCharLock(vCid, async () => {
      const carried = list.filter((c) => c.status === 'CARRIED');
      if (!carried.length) return null;
      const dropId = makeDropId();
      const first = carried[0];
      const expiresAt = ts + DROP_TTL_MS;
      const zoneId = String(victimWs.zoneId ?? 'jangan');
      const x = Number(victimWs.char?.x ?? 0);
      const z = Number(victimWs.char?.z ?? 0);

      if (await ensureSchema()) {
        const tx = new sql.Transaction(web);
        await tx.begin();
        try {
          await new sql.Request(tx)
            .input('did', sql.VarChar(48), dropId)
            .input('ocid', sql.Int, first.ownerCharId)
            .input('oname', sql.VarChar(64), first.ownerName || vr.alias)
            .input('zid', sql.VarChar(64), zoneId)
            .input('x', sql.Float, x)
            .input('z', sql.Float, z)
            .input('oo', sql.BigInt, ownerOnlyUntil)
            .input('exp', sql.BigInt, expiresAt)
            .input('ts', sql.BigInt, ts)
            .query(`
              INSERT INTO dbo.WebJobDrop (DropID, OwnerCharID, OwnerName, ZoneID, PosX, PosZ, OwnerOnlyUntil, ExpiresAt, Status, CreatedAt, UpdatedAt)
              VALUES (@did, @ocid, @oname, @zid, @x, @z, @oo, @exp, 'ACTIVE', @ts, @ts);
            `);
          const idList = carried.map((c) => Math.trunc(Number(c.cargoId))).join(',');
          const ur = await new sql.Request(tx)
            .input('cid', sql.Int, Number(vCid))
            .input('did', sql.VarChar(48), dropId)
            .input('ts', sql.BigInt, ts)
            .query(`UPDATE dbo.WebJobCargo SET Status='DROPPED', DropID=@did, UpdatedAt=@ts WHERE CharID=@cid AND Status='CARRIED' AND CargoID IN (${idList})`);
          if (Number(ur.rowsAffected?.[0] ?? 0) !== carried.length) {
            await tx.rollback();
            return null;
          }
          await tx.commit();
        } catch (e) {
          try { await tx.rollback(); } catch { /* ignore */ }
          log(`sistem_job: dropCargo SQL failed: ${String(e?.message ?? e).slice(0, 140)}`);
          return null;
        }
      }

      for (const c of carried) { c.status = 'DROPPED'; c.dropId = dropId; c.updatedAt = ts; }
      cargos.set(vCid, (cargos.get(vCid) ?? []).filter((c) => c.status === 'CARRIED'));
      const drop = {
        dropId,
        ownerCharId: first.ownerCharId,
        ownerName: first.ownerName || vr.alias,
        zoneId,
        x,
        z,
        ownerOnlyUntil,
        expiresAt,
        status: 'ACTIVE',
        pickedByCharId: null,
        goods: carried,
      };
      drops.set(dropId, drop);

      const tp = ensureTransportObj(vCid, ts);
      tp.walkPhase = ''; tp.route = ''; tp.destNpc = ''; tp.walkProgress = 0; tp.mounted = false; tp.updatedAt = ts;
      await persistTransport(tp);
      if (vr.job === 'thief') cancelThiefReturn(victimWs, 'died');

      const dp = dropPayload(drop, ts);
      broadcast(zoneId, 'trade.drop', dp, null);
      frame(victimWs, 'cos.cargo', cargoPayload(vCid));
      frame(victimWs, 'trade.transport_button', transportBtnPayload(vCid));
      if (vr.job === 'thief') frame(victimWs, 'trade.thief_button', thiefBtnPayload(vCid));
      frame(victimWs, 'trade.walk.state', walkPayload(tp));
      frame(victimWs, 'trade.result', { outcome: 'transport_lost', reason, dropId });
      return drop;
    });
  }

  function isJobHostile(wsA, wsB) {
    const ca = wsA?.char?.id !== undefined ? String(wsA.char.id) : null;
    const cb = wsB?.char?.id !== undefined ? String(wsB.char.id) : null;
    if (!ca || !cb || ca === cb) return false;
    const ra = records.get(ca);
    const rb = records.get(cb);
    if (!ra?.active || !rb?.active) return false;
    return (ra.job === 'thief' && (rb.job === 'trader' || rb.job === 'hunter'))
      || (rb.job === 'thief' && (ra.job === 'trader' || ra.job === 'hunter'));
  }

  // ------------------------------------------------------------------ Router
  function mesaj(ws, t, d) {
    if (!ws?.isAuthed) return false;
    switch (t) {
      case 'job.register': return handleRegister(ws, d ?? {});
      case 'job.activate': return handleActivate(ws, d ?? {});
      case 'job.cancel':
        cancelCast(ws, 'cancel');
        return true;
      case 'job.leave': return handleLeave(ws);
      case 'job.info': return handleInfo(ws);
      case 'caravan.state': return handleCaravanState(ws);
      case 'caravan.deposit':
        handleCaravanDeposit(ws, d ?? {});
        return true;
      case 'trade.transport':
        handleTransport(ws, d ?? {});
        return true;
      case 'trade.shop': return handleShop(ws, d ?? {});
      case 'trade.buy':
        handleBuy(ws, d ?? {});
        return true;
      case 'cargo.unload':
        handleUnload(ws, d ?? {});
        return true;
      case 'trade.walk':
        handleWalk(ws, d ?? {});
        return true;
      case 'trade.deliver':
        executeDelivery(ws, d ?? {}, true);
        return true;
      case 'trade.sell':
        executeDelivery(ws, d ?? {}, Boolean(d?.all));
        return true;
      case 'trade.pick':
        handlePick(ws, d ?? {});
        return true;
      case 'trade.thief_return': return handleThiefReturn(ws, d ?? {});
      default: return false; // Player trade (trade.request/respond/...) stays untouched in sistem_ticaret.js
    }
  }

  function selfAlanlari(ch) {
    if (!ch?.id) return {};
    const rec = records.get(String(ch.id)) ?? null;
    return { job: jobPayload(rec) };
  }

  function varlikAlanlari(ch) {
    if (!ch?.id) return {};
    const rec = records.get(String(ch.id)) ?? null;
    if (!rec?.active) return {};
    return { job: { kind: rec.job, active: true, name: rec.alias } };
  }

  function bolgeDegisti(ws) {
    cancelCast(ws, 'zone');
    cancelThiefReturn(ws, 'zone');
    if (ws?.zoneId) {
      const ts = nowFn();
      for (const d of drops.values()) {
        if (d.status === 'ACTIVE' && d.zoneId === ws.zoneId && d.expiresAt > ts) {
          frame(ws, 'trade.drop', dropPayload(d, ts));
        }
      }
    }
  }

  function ayril(ws) {
    cancelCast(ws, 'cancel');
    cancelThiefReturn(ws, 'cancel');
  }

  return {
    mesaj,
    webBagla,
    yukle,
    girisYolla,
    selfAlanlari,
    varlikAlanlari,
    bolgeDegisti,
    ayril,
    cancelCast,
    isJobHostile,
    onPlayerKill,
    getRecord: (charId) => records.get(String(charId)) ?? null,
    getCargo: (charId) => getCargoList(charId),
    getTransport: (charId) => transports.get(String(charId)) ?? null,
    getDrop: (dropId) => drops.get(dropId) ?? null,
    _reloadDrops: loadActiveDrops,
    _TRADE_GOODS: TRADE_GOODS,
    _TRADE_NPCS: TRADE_NPCS,
  };
}

export default { kur };
