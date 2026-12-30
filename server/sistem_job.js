/**
 * sistem_job.js — Independent clean-room Silkroad Job & Caravan System (ESM)
 *
 * Implements the exact wire contract used by Elsaidysro-android:
 *   scripts/jobs/job_client.gd & scripts/ui/teleport_bar.gd & scripts/name_colours.gd
 *
 * Zero AGPL code copied. Compatible with PROTO=10 & APK v9 (no APK rebuild required).
 *
 * c2s messages:
 *   - job.register    { job: 'trader'|'hunter'|'thief', name: string }
 *   - job.activate    { on: boolean }
 *   - job.cancel      {}
 *   - job.leave       {}
 *   - job.info        {}
 *   - caravan.state   {}
 *   - caravan.deposit { gold: number }
 *
 * s2c frames:
 *   - job.info / job.update, job.schedule, job.cast, entity.job
 *   - caravan.state, caravan.result
 *   - sys.notice (sys.job.registered)
 */

const VALID_JOBS = new Set(['trader', 'hunter', 'thief']);
const LEAVE_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24h (matches job_client.gd:453)
const DEFAULT_CAST_MS = 5000;
const CARAVAN_MAX_DEPOSIT = 50_000_000;
const CARAVAN_CYCLE_MS = 60 * 60 * 1000; // Hourly UTC caravan window
const CARAVAN_OPEN_MS = 20 * 60 * 1000;  // :00–:20 UTC deposit/prep window

function validAlias(raw) {
  const s = String(raw ?? '').trim();
  if (s.length < 3 || s.length > 16) return null;
  if (!/^[A-Za-z0-9_]+$/.test(s)) return null;
  return s;
}

function defaultTownSafe(zoneId) {
  const z = String(zoneId ?? '').toLowerCase();
  return z.includes('town') || z.includes('jangan') || z.includes('donwhang') || z.includes('hotan') || z.includes('samarkand') || z.includes('constantinople') || z.includes('europe');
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
  } = ctx;

  if (typeof frame !== 'function') throw new Error('sistem_job: ctx.frame gerekli');

  /** @type {Map<string, { charId: number, job: string, alias: string, level: number, xp: number, active: boolean, registeredAt: number, canLeaveAt: number }>} */
  const records = new Map();
  /** @type {Map<string, string>} lowercase alias -> charId string */
  const aliasIndex = new Map();
  /** @type {Map<string, { action: string, ws: any, timer: any, startsAt: number, endsAt: number }>} */
  const activeCasts = new Map();

  let web = null;
  let sql = null;
  let schemaReady = false;

  // Caravan escrow state (UTC hourly schedule)
  const caravanDeposits = new Map(); // charId -> gold
  let caravanEpoch = -1;

  function caravanWindow(ts = nowFn()) {
    const d = new Date(ts);
    const hourStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), 0, 0, 0);
    const elapsed = ts - hourStart;
    if (caravanEpoch !== hourStart) {
      // New hourly cycle resets deposit pool (real payouts only happen when match runner settles)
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
    return {
      phase: w.phase,
      departsAt: w.departsAt,
      nextAt: w.nextAt,
      route: w.route,
      serverTime: ts,
    };
  }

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
      `);
      schemaReady = true;
    } catch (e) {
      log(`sistem_job: schema init warning: ${String(e?.message ?? e).slice(0, 120)}`);
    }
    return schemaReady;
  }

  async function persistRecord(rec) {
    if (!(await ensureSchema())) return;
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
    } catch (e) {
      log(`sistem_job: persist warning: ${String(e?.message ?? e).slice(0, 120)}`);
    }
  }

  async function deleteRecord(charId) {
    if (!(await ensureSchema())) return;
    try {
      await web.request()
        .input('cid', sql.Int, Number(charId))
        .query('DELETE FROM dbo.WebCharJob WHERE CharID = @cid');
    } catch (e) {
      log(`sistem_job: delete warning: ${String(e?.message ?? e).slice(0, 120)}`);
    }
  }

  async function webBagla(w, s) {
    web = w;
    sql = s;
    await ensureSchema();
  }

  async function yukle(ch) {
    if (!ch?.id) return;
    const cid = String(ch.id);
    if (records.has(cid)) return;
    if (!(await ensureSchema())) return;
    try {
      const r = await web.request()
        .input('cid', sql.Int, Number(ch.id))
        .query('SELECT CharID, JobKind, JobAlias, JobLevel, JobXP, RegisteredAt, CanLeaveAt FROM dbo.WebCharJob WHERE CharID = @cid');
      const row = r.recordset?.[0];
      if (!row) return;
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
    } catch (e) {
      log(`sistem_job: load warning: ${String(e?.message ?? e).slice(0, 120)}`);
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
      return true;
    }
    if (on && !isSafeZone(ws.zoneId)) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.safe_zone_only' });
      return true;
    }
    cancelCast(ws, 'cancel');
    const action = on ? 'activate' : 'deactivate';
    const ts = nowFn();
    const endsAt = ts + Math.max(0, Number(castMs));
    if (castMs <= 0) {
      rec.active = on;
      frame(ws, 'job.update', jobPayload(rec, ts));
      broadcast(ws.zoneId, 'entity.job', entityJobPayload(ws, rec), null);
      return true;
    }
    frame(ws, 'job.cast', { action, startsAt: ts, endsAt, durationMs: castMs, cancelled: false });
    const timer = setTimeout(() => {
      activeCasts.delete(cid);
      rec.active = on;
      const doneTs = nowFn();
      frame(ws, 'job.cast', { action, done: true, cancelled: false });
      frame(ws, 'job.update', jobPayload(rec, doneTs));
      broadcast(ws.zoneId, 'entity.job', entityJobPayload(ws, rec), null);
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
    const ts = nowFn();
    if (ts < rec.canLeaveAt) {
      frame(ws, 'err', {
        code: 'ERR_COOLDOWN',
        key: 'err.job.leave_cooldown',
        params: { ms: rec.canLeaveAt - ts },
      });
      return true;
    }
    cancelCast(ws, 'cancel');
    records.delete(cid);
    aliasIndex.delete(rec.alias.toLowerCase());
    deleteRecord(rec.charId);
    frame(ws, 'job.update', jobPayload(null, ts));
    broadcast(ws.zoneId, 'entity.job', entityJobPayload(ws, null), null);
    return true;
  }

  function handleInfo(ws) {
    if (!ws?.char?.id) return true;
    const ts = nowFn();
    const rec = records.get(String(ws.char.id)) ?? null;
    frame(ws, 'job.info', jobPayload(rec, ts));
    frame(ws, 'job.schedule', schedulePayload(ts));
    return true;
  }

  function handleCaravanState(ws) {
    const cid = ws?.char?.id ?? null;
    frame(ws, 'caravan.state', caravanPayload(cid));
    return true;
  }

  function handleCaravanDeposit(ws, d) {
    if (!ws?.char?.id) return true;
    const cid = String(ws.char.id);
    const rec = records.get(cid);
    if (!rec || rec.job !== 'trader' || !rec.active) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.job.trader_required' });
      return true;
    }
    const w = caravanWindow();
    if (w.phase !== 'open') {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.caravan.closed' });
      return true;
    }
    const amount = Number(d?.gold);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.caravan.invalid_gold' });
      return true;
    }
    const existing = caravanDeposits.get(cid) ?? 0;
    if (existing + amount > CARAVAN_MAX_DEPOSIT) {
      frame(ws, 'err', { code: 'ERR_VALIDATION', key: 'err.caravan.max_deposit' });
      return true;
    }
    const curGold = Number(ws.char.gold ?? 0);
    if (!Number.isFinite(curGold) || curGold < amount) {
      frame(ws, 'err', { code: 'ERR_NO_GOLD' });
      return true;
    }
    ws.char.gold = curGold - amount;
    caravanDeposits.set(cid, existing + amount);
    try { saveGold?.(ws); } catch { /* ignore */ }
    if (typeof envanterPayload === 'function') {
      try { frame(ws, 'inv.update', envanterPayload(ws.char)); } catch { /* ignore */ }
    }
    frame(ws, 'caravan.state', caravanPayload(cid));
    return true;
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
      case 'caravan.deposit': return handleCaravanDeposit(ws, d ?? {});
      default: return false;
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
  }

  function ayril(ws) {
    cancelCast(ws, 'cancel');
  }

  return {
    mesaj,
    webBagla,
    yukle,
    selfAlanlari,
    varlikAlanlari,
    bolgeDegisti,
    ayril,
    cancelCast,
    isJobHostile,
    getRecord: (charId) => records.get(String(charId)) ?? null,
  };
}

export default { kur };
