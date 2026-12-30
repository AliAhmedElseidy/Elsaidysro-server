/**
 * ELSAIDY GUARD — SecurityEventLogger (Phase B)
 *
 * Structured, redacted, bounded security event & sanction logger.
 * - Always keeps a bounded in-memory ring buffer for AdminSecurityAPI.
 * - Optionally writes append-only JSONL with 0600 permissions & rotation (10 MB x 4).
 * - Optionally persists to additive SRO_WEB_GAME tables (dbo.WebSecurityEvent,
 *   dbo.WebSecuritySanction) with automatic fallback to JSONL/memory if SQL is
 *   unavailable.
 *
 * Reuses redactSensitiveText() from client_endpoints.js so tokens, passwords,
 * emails, and cookies never land in logs or Admin API responses.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { redactSensitiveText } from '../client_endpoints.js';

export const SEVERITIES = Object.freeze({
  INFO: 'INFO',
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
});

export const SEVERITY_RANK = Object.freeze({
  INFO: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
});

const SENSITIVE_KEY_RE = /^(?:password|passwd|pwd|pass|token|sessiontoken|accesstoken|refreshtoken|resumetoken|authorization|cookie|set-cookie|secret|answer|securityanswer|apikey|api_key|email|credential|credentials|privatekey|private_key)$/i;

export const DEFAULT_LOG_MAX_BYTES = 10 * 1024 * 1024;
export const DEFAULT_LOG_ROTATIONS = 3;

export function hashIdentifier(value, salt = '') {
  const s = String(value ?? '').trim();
  if (!s) return null;
  return crypto.createHash('sha256').update(`${salt}|${s}`).digest('hex').slice(0, 16);
}

function sanitizeDetail(value, depth = 0) {
  if (depth > 3) return null;
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return redactSensitiveText(value, 240);
  if (Array.isArray(value)) {
    return value.slice(0, 12).map((item) => sanitizeDetail(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    let n = 0;
    for (const [k, v] of Object.entries(value)) {
      if (n >= 24) break;
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        const sk = redactSensitiveText(k, 48);
        if (!sk) continue;
        out[sk] = sanitizeDetail(v, depth + 1);
      }
      n++;
    }
    return out;
  }
  return null;
}

function normalizeSeverity(raw) {
  const s = String(raw ?? 'INFO').toUpperCase();
  return Object.prototype.hasOwnProperty.call(SEVERITIES, s) ? s : SEVERITIES.INFO;
}

function safeFileChmod(filePath) {
  try { fs.chmodSync(filePath, 0o600); } catch { /* ignore on unsupported fs */ }
}

export function createSecurityEventLogger({
  logFilePath = null,
  maxBytes = DEFAULT_LOG_MAX_BYTES,
  rotations = DEFAULT_LOG_ROTATIONS,
  maxMemoryEvents = 2000,
  maxMemorySanctions = 500,
  getWebPool = null,
  getSql = null,
  ipHashSalt = 'elsaidy-guard-v1',
  nowFn = () => Date.now(),
  consoleLog = null,
} = {}) {
  const events = [];
  const sanctions = [];
  let seq = 0;
  let totalEmitted = 0;
  let jsonlWriteErrors = 0;
  let sqlWriteErrors = 0;
  let sqlWritesOk = 0;
  let writeChain = Promise.resolve();
  const countsBySeverity = { INFO: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  const countsByCategory = new Map();

  function rotateIfNeeded(targetPath) {
    try {
      const st = fs.statSync(targetPath);
      if (st.size < maxBytes) return;
      for (let i = rotations; i >= 1; i--) {
        const src = i === 1 ? targetPath : `${targetPath}.${i - 1}`;
        const dst = `${targetPath}.${i}`;
        if (fs.existsSync(src)) {
          fs.renameSync(src, dst);
          safeFileChmod(dst);
        }
      }
    } catch (e) {
      if (e?.code !== 'ENOENT') jsonlWriteErrors++;
    }
  }

  function appendJsonl(record) {
    if (!logFilePath) return;
    const line = `${JSON.stringify(record)}\n`;
    writeChain = writeChain.then(async () => {
      try {
        fs.mkdirSync(path.dirname(logFilePath), { recursive: true, mode: 0o700 });
        rotateIfNeeded(logFilePath);
        fs.appendFileSync(logFilePath, line, { encoding: 'utf8', mode: 0o600 });
        safeFileChmod(logFilePath);
      } catch {
        jsonlWriteErrors++;
      }
    });
  }

  function persistEventSql(evt) {
    const pool = typeof getWebPool === 'function' ? getWebPool() : null;
    const sql = typeof getSql === 'function' ? getSql() : null;
    if (!pool || !sql) return;
    Promise.resolve().then(() =>
      pool.request()
        .input('CorrelationId', sql.VarChar(32), evt.correlationId)
        .input('Severity', sql.VarChar(16), evt.severity)
        .input('Category', sql.VarChar(48), evt.category)
        .input('Module', sql.VarChar(48), evt.module)
        .input('Mode', sql.VarChar(16), evt.mode)
        .input('Action', sql.VarChar(24), evt.action)
        .input('WouldAction', sql.VarChar(24), evt.wouldAction)
        .input('AccountJID', sql.Int, Number.isInteger(evt.accountJID) ? evt.accountJID : null)
        .input('CharID', sql.Int, Number.isInteger(evt.charId) ? evt.charId : null)
        .input('SessionId', sql.VarChar(64), evt.sessionId ? evt.sessionId.slice(0, 64) : null)
        .input('IpHash', sql.VarChar(32), evt.ipHash)
        .input('MessageType', sql.VarChar(64), evt.messageType)
        .input('RiskScore', sql.Float, Number.isFinite(evt.riskScore) ? evt.riskScore : 0)
        .input('DetailJson', sql.NVarChar(sql.MAX), JSON.stringify(evt.detail ?? {}).slice(0, 4000))
        .input('FalsePositive', sql.Bit, evt.falsePositive ? 1 : 0)
        .query(`
          IF OBJECT_ID('dbo.WebSecurityEvent', 'U') IS NOT NULL
          INSERT INTO dbo.WebSecurityEvent (
            CorrelationId, Severity, Category, Module, Mode, Action, WouldAction,
            AccountJID, CharID, SessionId, IpHash, MessageType, RiskScore,
            DetailJson, FalsePositive
          ) VALUES (
            @CorrelationId, @Severity, @Category, @Module, @Mode, @Action, @WouldAction,
            @AccountJID, @CharID, @SessionId, @IpHash, @MessageType, @RiskScore,
            @DetailJson, @FalsePositive
          );
        `)
    ).then(() => { sqlWritesOk++; }).catch(() => { sqlWriteErrors++; });
  }

  function persistSanctionSql(s) {
    const pool = typeof getWebPool === 'function' ? getWebPool() : null;
    const sql = typeof getSql === 'function' ? getSql() : null;
    if (!pool || !sql) return;
    Promise.resolve().then(() =>
      pool.request()
        .input('SanctionId', sql.VarChar(32), s.id)
        .input('AccountJID', sql.Int, Number.isInteger(s.accountJID) ? s.accountJID : null)
        .input('CharID', sql.Int, Number.isInteger(s.charId) ? s.charId : null)
        .input('Status', sql.VarChar(24), s.status)
        .input('Kind', sql.VarChar(32), s.kind)
        .input('Severity', sql.VarChar(16), s.severity)
        .input('RiskScore', sql.Float, Number.isFinite(s.riskScore) ? s.riskScore : 0)
        .input('EvidenceJson', sql.NVarChar(sql.MAX), JSON.stringify(s.evidence ?? []).slice(0, 4000))
        .input('Reason', sql.NVarChar(400), redactSensitiveText(String(s.reason ?? ''), 400))
        .input('CreatedBy', sql.VarChar(64), s.createdBy)
        .input('ReviewedByJID', sql.Int, Number.isInteger(s.reviewedByJID) ? s.reviewedByJID : null)
        .input('ReviewReason', sql.NVarChar(400), s.reviewReason ? redactSensitiveText(s.reviewReason, 400) : null)
        .input('ExpiresAt', sql.DateTime2, s.expiresAtMs ? new Date(s.expiresAtMs) : null)
        .input('ReviewedAt', sql.DateTime2, s.reviewedAtMs ? new Date(s.reviewedAtMs) : null)
        .input('ReversedAt', sql.DateTime2, s.reversedAtMs ? new Date(s.reversedAtMs) : null)
        .query(`
          IF OBJECT_ID('dbo.WebSecuritySanction', 'U') IS NOT NULL
          MERGE dbo.WebSecuritySanction AS t
          USING (SELECT @SanctionId AS SanctionId) AS src ON t.SanctionId = src.SanctionId
          WHEN MATCHED THEN UPDATE SET
            Status = @Status,
            ReviewedByJID = @ReviewedByJID,
            ReviewReason = @ReviewReason,
            ReviewedAt = @ReviewedAt,
            ReversedAt = @ReversedAt
          WHEN NOT MATCHED THEN INSERT (
            SanctionId, AccountJID, CharID, Status, Kind, Severity, RiskScore,
            EvidenceJson, Reason, CreatedBy, ReviewedByJID, ReviewReason,
            ExpiresAt, ReviewedAt, ReversedAt
          ) VALUES (
            @SanctionId, @AccountJID, @CharID, @Status, @Kind, @Severity, @RiskScore,
            @EvidenceJson, @Reason, @CreatedBy, @ReviewedByJID, @ReviewReason,
            @ExpiresAt, @ReviewedAt, @ReversedAt
          );
        `)
    ).then(() => { sqlWritesOk++; }).catch(() => { sqlWriteErrors++; });
  }

  function emit(raw = {}) {
    const tsMs = nowFn();
    const sev = normalizeSeverity(raw.severity);
    const category = redactSensitiveText(String(raw.category ?? 'general'), 48) || 'general';
    const ipHash = raw.ipHash
      ? redactSensitiveText(String(raw.ipHash), 32)
      : (raw.ip ? hashIdentifier(raw.ip, ipHashSalt) : null);

    const evt = {
      id: `evt_${tsMs.toString(36)}_${(++seq).toString(36)}`,
      correlationId: redactSensitiveText(String(raw.correlationId ?? crypto.randomBytes(6).toString('hex')), 32),
      ts: new Date(tsMs).toISOString(),
      tsMs,
      severity: sev,
      category,
      module: redactSensitiveText(String(raw.module ?? 'GuardCore'), 48) || 'GuardCore',
      mode: redactSensitiveText(String(raw.mode ?? 'monitor'), 16) || 'monitor',
      action: redactSensitiveText(String(raw.action ?? 'log'), 24) || 'log',
      wouldAction: redactSensitiveText(String(raw.wouldAction ?? raw.action ?? 'log'), 24) || 'log',
      accountJID: Number.isInteger(raw.accountJID) ? raw.accountJID : null,
      charId: Number.isInteger(raw.charId) ? raw.charId : null,
      sessionId: raw.sessionId ? redactSensitiveText(String(raw.sessionId), 64) : null,
      subjectKey: raw.subjectKey ? redactSensitiveText(String(raw.subjectKey), 80) : null,
      ipHash,
      messageType: raw.messageType ? redactSensitiveText(String(raw.messageType), 64) : null,
      riskScore: Number.isFinite(Number(raw.riskScore)) ? Number(Number(raw.riskScore).toFixed(2)) : 0,
      reason: redactSensitiveText(String(raw.reason ?? ''), 200),
      detail: sanitizeDetail(raw.detail ?? {}),
      falsePositive: Boolean(raw.falsePositive),
      falsePositiveNote: null,
    };

    events.push(evt);
    if (events.length > maxMemoryEvents) events.splice(0, events.length - maxMemoryEvents);
    totalEmitted++;
    countsBySeverity[sev] = (countsBySeverity[sev] ?? 0) + 1;
    countsByCategory.set(category, (countsByCategory.get(category) ?? 0) + 1);

    appendJsonl({ kind: 'event', ...evt });
    persistEventSql(evt);

    if (consoleLog && SEVERITY_RANK[sev] >= SEVERITY_RANK.MEDIUM) {
      consoleLog(`[guard:${sev}] ${evt.module}/${category} action=${evt.action} would=${evt.wouldAction} cid=${evt.correlationId}`);
    }
    return evt;
  }

  function recordSanction(raw = {}) {
    const tsMs = nowFn();
    const s = {
      id: raw.id ? redactSensitiveText(String(raw.id), 32) : `sanc_${tsMs.toString(36)}_${(++seq).toString(36)}`,
      ts: new Date(tsMs).toISOString(),
      tsMs,
      accountJID: Number.isInteger(raw.accountJID) ? raw.accountJID : null,
      charId: Number.isInteger(raw.charId) ? raw.charId : null,
      subjectKey: raw.subjectKey ? redactSensitiveText(String(raw.subjectKey), 80) : null,
      status: redactSensitiveText(String(raw.status ?? 'pending_review'), 24) || 'pending_review',
      kind: redactSensitiveText(String(raw.kind ?? 'admin_review'), 32) || 'admin_review',
      severity: normalizeSeverity(raw.severity ?? 'HIGH'),
      riskScore: Number.isFinite(Number(raw.riskScore)) ? Number(Number(raw.riskScore).toFixed(2)) : 0,
      evidence: Array.isArray(raw.evidence) ? sanitizeDetail(raw.evidence.slice(0, 12)) : [],
      reason: redactSensitiveText(String(raw.reason ?? ''), 400),
      createdBy: redactSensitiveText(String(raw.createdBy ?? 'guard'), 64) || 'guard',
      reviewedByJID: Number.isInteger(raw.reviewedByJID) ? raw.reviewedByJID : null,
      reviewReason: raw.reviewReason ? redactSensitiveText(String(raw.reviewReason), 400) : null,
      expiresAtMs: raw.expiresAtMs !== null && raw.expiresAtMs !== undefined && Number.isFinite(Number(raw.expiresAtMs)) ? Number(raw.expiresAtMs) : null,
      reviewedAtMs: raw.reviewedAtMs !== null && raw.reviewedAtMs !== undefined && Number.isFinite(Number(raw.reviewedAtMs)) ? Number(raw.reviewedAtMs) : null,
      reversedAtMs: raw.reversedAtMs !== null && raw.reversedAtMs !== undefined && Number.isFinite(Number(raw.reversedAtMs)) ? Number(raw.reversedAtMs) : null,
    };
    const idx = sanctions.findIndex((x) => x.id === s.id);
    if (idx >= 0) sanctions[idx] = s;
    else {
      sanctions.push(s);
      if (sanctions.length > maxMemorySanctions) sanctions.splice(0, sanctions.length - maxMemorySanctions);
    }
    appendJsonl({ kind: 'sanction', ...s });
    persistSanctionSql(s);
    return s;
  }

  function findSanction(sanctionId) {
    return sanctions.find((x) => x.id === sanctionId) ?? null;
  }

  function updateSanction(sanctionId, patch = {}) {
    const s = findSanction(sanctionId);
    if (!s) return null;
    if (patch.status) s.status = redactSensitiveText(String(patch.status), 24);
    if (patch.kind) s.kind = redactSensitiveText(String(patch.kind), 32);
    if (Number.isInteger(patch.reviewedByJID)) s.reviewedByJID = patch.reviewedByJID;
    if (patch.reviewReason !== undefined) {
      s.reviewReason = patch.reviewReason ? redactSensitiveText(String(patch.reviewReason), 400) : null;
    }
    if (patch.reviewedAtMs !== null && patch.reviewedAtMs !== undefined && Number.isFinite(Number(patch.reviewedAtMs))) s.reviewedAtMs = Number(patch.reviewedAtMs);
    if (patch.reversedAtMs !== null && patch.reversedAtMs !== undefined && Number.isFinite(Number(patch.reversedAtMs))) s.reversedAtMs = Number(patch.reversedAtMs);
    if (patch.expiresAtMs !== undefined) {
      s.expiresAtMs = patch.expiresAtMs !== null && Number.isFinite(Number(patch.expiresAtMs)) ? Number(patch.expiresAtMs) : null;
    }
    appendJsonl({ kind: 'sanction_update', ...s });
    persistSanctionSql(s);
    return s;
  }

  function markEventFalsePositive(eventId, { reviewerJid = null, note = '' } = {}) {
    const evt = events.find((e) => e.id === eventId);
    if (!evt) return null;
    evt.falsePositive = true;
    evt.falsePositiveNote = {
      reviewerJid: Number.isInteger(reviewerJid) ? reviewerJid : null,
      note: redactSensitiveText(String(note ?? ''), 200),
      at: new Date(nowFn()).toISOString(),
    };
    appendJsonl({ kind: 'event_fp', eventId: evt.id, ...evt.falsePositiveNote });
    const pool = typeof getWebPool === 'function' ? getWebPool() : null;
    const sql = typeof getSql === 'function' ? getSql() : null;
    if (pool && sql) {
      Promise.resolve().then(() =>
        pool.request()
          .input('CorrelationId', sql.VarChar(32), evt.correlationId)
          .query(`
            IF OBJECT_ID('dbo.WebSecurityEvent', 'U') IS NOT NULL
              UPDATE dbo.WebSecurityEvent SET FalsePositive = 1 WHERE CorrelationId = @CorrelationId;
          `)
      ).catch(() => { sqlWriteErrors++; });
    }
    return evt;
  }

  function queryEvents(filter = {}) {
    const sevFilter = filter.severity
      ? new Set(String(filter.severity).split(',').map((s) => s.trim().toUpperCase()).filter(Boolean))
      : null;
    const minSevRank = filter.minSeverity ? (SEVERITY_RANK[normalizeSeverity(filter.minSeverity)] ?? 0) : null;
    const catFilter = filter.category
      ? new Set(String(filter.category).split(',').map((s) => s.trim()).filter(Boolean))
      : null;
    const sinceMs = filter.sinceMs !== undefined && filter.sinceMs !== '' && filter.sinceMs !== null && Number.isFinite(Number(filter.sinceMs)) ? Number(filter.sinceMs) : null;
    const charId = filter.charId !== undefined && filter.charId !== '' && filter.charId !== null
      ? Number(filter.charId) : null;
    const accountId = filter.accountId !== undefined && filter.accountId !== '' && filter.accountId !== null
      ? Number(filter.accountId) : null;
    const sessionId = filter.sessionId ? String(filter.sessionId) : null;
    const correlationId = filter.correlationId ? String(filter.correlationId) : null;
    const includeFp = filter.includeFalsePositives !== false && filter.includeFalsePositives !== 'false';
    const limit = Math.max(1, Math.min(200, Math.trunc(Number(filter.limit) || 50)));
    const offset = Math.max(0, Math.trunc(Number(filter.offset) || 0));

    const matched = [];
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i];
      if (!includeFp && e.falsePositive) continue;
      if (sevFilter && !sevFilter.has(e.severity)) continue;
      if (minSevRank !== null && SEVERITY_RANK[e.severity] < minSevRank) continue;
      if (catFilter && !catFilter.has(e.category)) continue;
      if (sinceMs !== null && e.tsMs < sinceMs) continue;
      if (charId !== null && e.charId !== charId) continue;
      if (accountId !== null && e.accountJID !== accountId) continue;
      if (sessionId && e.sessionId !== sessionId) continue;
      if (correlationId && e.correlationId !== correlationId) continue;
      matched.push(e);
    }
    return {
      total: matched.length,
      offset,
      limit,
      rows: matched.slice(offset, offset + limit),
    };
  }

  function querySanctions(filter = {}) {
    const statusFilter = filter.status
      ? new Set(String(filter.status).split(',').map((s) => s.trim()).filter(Boolean))
      : null;
    const charId = filter.charId !== undefined && filter.charId !== '' && filter.charId !== null
      ? Number(filter.charId) : null;
    const accountId = filter.accountId !== undefined && filter.accountId !== '' && filter.accountId !== null
      ? Number(filter.accountId) : null;
    const limit = Math.max(1, Math.min(200, Math.trunc(Number(filter.limit) || 50)));
    const matched = [];
    for (let i = sanctions.length - 1; i >= 0; i--) {
      const s = sanctions[i];
      if (statusFilter && !statusFilter.has(s.status)) continue;
      if (charId !== null && s.charId !== charId) continue;
      if (accountId !== null && s.accountJID !== accountId) continue;
      matched.push(s);
    }
    return { total: matched.length, rows: matched.slice(0, limit) };
  }

  function getStats() {
    const topCategories = {};
    for (const [k, v] of countsByCategory.entries()) topCategories[k] = v;
    return {
      totalEmitted,
      inMemoryEvents: events.length,
      inMemorySanctions: sanctions.length,
      countsBySeverity: { ...countsBySeverity },
      countsByCategory: topCategories,
      jsonlEnabled: Boolean(logFilePath),
      jsonlWriteErrors,
      sqlConfigured: Boolean(typeof getWebPool === 'function' && typeof getSql === 'function'),
      sqlWritesOk,
      sqlWriteErrors,
    };
  }

  async function flush() {
    await writeChain;
  }

  return {
    emit,
    recordSanction,
    findSanction,
    updateSanction,
    markEventFalsePositive,
    queryEvents,
    querySanctions,
    getStats,
    flush,
  };
}
