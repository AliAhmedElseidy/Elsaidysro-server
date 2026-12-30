/**
 * ELSAIDY GUARD — GuardCore (Phase B)
 *
 * Central orchestrator for ELSAIDY GUARD, extending (never duplicating) Phase 17
 * staging security concepts.
 *
 * SAFETY INVARIANTS:
 *   1. Default mode is ALWAYS 'monitor' (zero kicks, zero bans, zero rejections).
 *   2. autoPermanentBan is hard-coded FALSE and cannot be enabled via config/API.
 *   3. Errors inside any guard check fail open and increment internal error metrics
 *      so gameplay is never crashed by the security layer.
 *   4. Only valid PROTO=10 KICK_SEBEPLERI reasons are ever recommended.
 */
import crypto from 'node:crypto';
import { createSecurityEventLogger, SEVERITIES, SEVERITY_RANK } from './security_event_logger.js';
import { createBehaviorMonitor } from './behavior_monitor.js';

export const GUARD_MODES = Object.freeze(['monitor', 'soft', 'enforce']);
export const VALID_KICK_REASONS = Object.freeze([
  'login_elsewhere', 'slow_link', 'rate_limit', 'shutdown', 'gm', 'char_deleted', 'save_failed',
]);

export const DEFAULT_GUARD_CONFIG = Object.freeze({
  enabled: true,
  mode: 'monitor',
  autoPermanentBan: false,
  logToJsonl: true,
  logToSql: true,
  maxWsPayloadBytes: 65_536,
  softRejectActions: Object.freeze(['reject', 'throttle']),
  enforceActions: Object.freeze(['reject', 'throttle', 'kick', 'temp_restrict']),
});

export function newCorrelationId() {
  return crypto.randomBytes(6).toString('hex');
}

export function createElsaidyGuard({
  config = {},
  logFilePath = null,
  getWebPool = null,
  getSql = null,
  getSessions = null,
  onExecutePermanentBan = null,
  onExecuteTempRestrict = null,
  consoleLog = null,
  nowFn = () => Date.now(),
  behaviorWeights = {},
  behaviorThresholds = {},
} = {}) {
  const state = {
    enabled: config.enabled !== false,
    mode: GUARD_MODES.includes(config.mode) ? config.mode : 'monitor',
    autoPermanentBan: false, // hard-coded invariant — cannot be overridden
    maxWsPayloadBytes: Number.isFinite(Number(config.maxWsPayloadBytes)) && Number(config.maxWsPayloadBytes) >= 1024
      ? Math.trunc(Number(config.maxWsPayloadBytes))
      : DEFAULT_GUARD_CONFIG.maxWsPayloadBytes,
    updatedAt: new Date(nowFn()).toISOString(),
    updatedByJID: null,
  };

  const modules = new Map();
  let evaluations = 0;
  let internalErrors = 0;
  let pendingReviews = 0;

  const logger = createSecurityEventLogger({
    logFilePath: config.logToJsonl === false ? null : logFilePath,
    getWebPool: config.logToSql === false ? null : getWebPool,
    getSql: config.logToSql === false ? null : getSql,
    nowFn,
    consoleLog,
  });

  const behavior = createBehaviorMonitor({
    weights: behaviorWeights,
    thresholds: behaviorThresholds,
    nowFn,
  });

  function resolveSubjectKey(ctx = {}) {
    if (ctx.subjectKey) return String(ctx.subjectKey);
    if (Number.isInteger(ctx.accountJID) && ctx.accountJID > 0) return `acc:${ctx.accountJID}`;
    if (Number.isInteger(ctx.charId) && ctx.charId > 0) return `char:${ctx.charId}`;
    if (ctx.sessionId) return `sess:${ctx.sessionId}`;
    return 'unknown';
  }

  function resolveEffectiveAction(wouldAction) {
    if (!state.enabled || state.mode === 'monitor') return 'log';
    if (wouldAction === 'permanent_ban') return 'admin_review'; // never auto-ban
    if (state.mode === 'soft') {
      return DEFAULT_GUARD_CONFIG.softRejectActions.includes(wouldAction) ? wouldAction : 'log';
    }
    if (state.mode === 'enforce') {
      return DEFAULT_GUARD_CONFIG.enforceActions.includes(wouldAction) ? wouldAction : 'log';
    }
    return 'log';
  }

  function recordEvent(raw = {}) {
    const correlationId = raw.correlationId || newCorrelationId();
    const subjectKey = resolveSubjectKey(raw);
    const risk = raw.scoreSignal === false
      ? behavior.getRiskSnapshot(subjectKey)
      : behavior.recordSignal({
          subjectKey,
          category: raw.category ?? 'general',
          weightOverride: raw.weightOverride ?? null,
          severityHint: raw.severity ?? null,
          correlationId,
          messageType: raw.messageType ?? null,
          reason: raw.reason ?? '',
        });

    const requestedAction = raw.wouldAction || risk.recommendedAction || 'log';
    const effectiveWould = requestedAction === 'permanent_ban' ? 'admin_review' : requestedAction;
    const action = resolveEffectiveAction(effectiveWould);

    let severity = raw.severity && Object.prototype.hasOwnProperty.call(SEVERITY_RANK, raw.severity)
      ? raw.severity
      : risk.severity;
    if (raw.category === 'client_diag_warn' && risk.distinctCategories === 0 && SEVERITY_RANK[severity] > SEVERITY_RANK.LOW) {
      severity = SEVERITIES.LOW;
    }

    const evt = logger.emit({
      ...raw,
      correlationId,
      subjectKey,
      severity,
      mode: state.mode,
      action,
      wouldAction: effectiveWould,
      riskScore: risk.score,
    });

    if (effectiveWould === 'admin_review' || effectiveWould === 'temp_restrict') {
      const existing = logger.querySanctions({
        accountId: raw.accountJID,
        charId: raw.charId,
        status: 'pending_review',
        limit: 5,
      }).rows.find((s) => s.subjectKey === subjectKey);
      if (!existing) {
        logger.recordSanction({
          accountJID: raw.accountJID ?? null,
          charId: raw.charId ?? null,
          subjectKey,
          status: 'pending_review',
          kind: effectiveWould,
          severity,
          riskScore: risk.score,
          evidence: [{ correlationId, category: evt.category, reason: evt.reason, ts: evt.ts }],
          reason: evt.reason || `Escalated by BehaviorMonitor (${evt.category})`,
          createdBy: 'elsaidy-guard',
        });
        pendingReviews++;
      }
    }

    const allowed = action === 'log' || action === 'admin_review';
    return {
      allowed,
      action,
      wouldAction: effectiveWould,
      mode: state.mode,
      correlationId,
      riskScore: risk.score,
      severity,
      event: evt,
      kickReason: action === 'kick'
        ? (VALID_KICK_REASONS.includes(raw.kickReason) ? raw.kickReason : 'rate_limit')
        : null,
    };
  }

  /**
   * Safe wrapper for Phase C+ guard modules.
   * Always returns { allowed: true, ... } in monitor mode or on internal error.
   */
  function evaluate(moduleName, checkFn, ctx = {}) {
    evaluations++;
    if (!state.enabled) {
      return { allowed: true, action: 'disabled', wouldAction: 'none', mode: state.mode };
    }
    try {
      const res = checkFn(ctx);
      if (!res || res.ok) {
        return { allowed: true, action: 'allow', wouldAction: 'allow', mode: state.mode };
      }
      return recordEvent({
        module: moduleName,
        category: res.category ?? 'general',
        severity: res.severity ?? SEVERITIES.LOW,
        wouldAction: res.wouldAction ?? null,
        kickReason: res.kickReason ?? null,
        accountJID: ctx.accountJID ?? null,
        charId: ctx.charId ?? null,
        sessionId: ctx.sessionId ?? null,
        ip: ctx.ip ?? null,
        messageType: ctx.messageType ?? null,
        reason: res.reason ?? '',
        detail: res.detail ?? {},
        weightOverride: res.weightOverride ?? null,
      });
    } catch (e) {
      internalErrors++;
      logger.emit({
        module: 'GuardCore',
        category: 'internal_error',
        severity: SEVERITIES.LOW,
        mode: state.mode,
        action: 'log',
        wouldAction: 'log',
        reason: `Guard module ${moduleName} threw (fail-open)`,
        detail: { error: String(e?.message ?? e).slice(0, 160) },
      });
      return { allowed: true, action: 'fail_open', wouldAction: 'none', mode: state.mode };
    }
  }

  function registerModule(name, mod) {
    const key = String(name ?? '').trim();
    if (!key || !mod) return false;
    modules.set(key, { name: key, status: mod.status ?? 'ready', registeredAt: new Date(nowFn()).toISOString(), mod });
    return true;
  }

  function getConfig() {
    return {
      enabled: state.enabled,
      mode: state.mode,
      autoPermanentBan: false,
      maxWsPayloadBytes: state.maxWsPayloadBytes,
      updatedAt: state.updatedAt,
      updatedByJID: state.updatedByJID,
    };
  }

  function updateConfig(patch = {}, { actorJid = null } = {}) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      return { ok: false, code: 400, error: 'invalid_config_patch' };
    }
    if (patch.autoPermanentBan === true) {
      return { ok: false, code: 400, error: 'auto_permanent_ban_forbidden' };
    }
    const changes = [];
    if (patch.enabled !== undefined) {
      if (typeof patch.enabled !== 'boolean') return { ok: false, code: 400, error: 'enabled_must_be_boolean' };
      state.enabled = patch.enabled;
      changes.push(`enabled=${state.enabled}`);
    }
    if (patch.mode !== undefined) {
      if (!GUARD_MODES.includes(patch.mode)) {
        return { ok: false, code: 400, error: `invalid_mode (allowed: ${GUARD_MODES.join('|')})` };
      }
      state.mode = patch.mode;
      changes.push(`mode=${state.mode}`);
    }
    if (patch.maxWsPayloadBytes !== undefined) {
      const n = Number(patch.maxWsPayloadBytes);
      if (!Number.isInteger(n) || n < 1024 || n > 1_048_576) {
        return { ok: false, code: 400, error: 'invalid_max_ws_payload_bytes (1024..1048576)' };
      }
      state.maxWsPayloadBytes = n;
      changes.push(`maxWsPayloadBytes=${n}`);
    }
    if (!changes.length) {
      return { ok: false, code: 400, error: 'no_valid_fields' };
    }
    state.autoPermanentBan = false;
    state.updatedAt = new Date(nowFn()).toISOString();
    state.updatedByJID = Number.isInteger(actorJid) ? actorJid : null;

    logger.emit({
      module: 'GuardCore',
      category: 'config_change',
      severity: SEVERITIES.INFO,
      mode: state.mode,
      action: 'log',
      wouldAction: 'log',
      accountJID: state.updatedByJID,
      reason: `Config updated: ${changes.join(', ')}`,
      detail: { changes },
    });
    return { ok: true, code: 200, config: getConfig(), changes };
  }

  function setMode(mode, actorJid = null) {
    return updateConfig({ mode }, { actorJid });
  }

  function getStatus() {
    const modList = [];
    for (const [name, entry] of modules.entries()) {
      modList.push({
        name,
        status: typeof entry.mod?.getStatus === 'function' ? entry.mod.getStatus() : entry.status,
        registeredAt: entry.registeredAt,
      });
    }
    return {
      name: 'ELSAIDY GUARD',
      phase: 'B',
      p17Compat: true,
      config: getConfig(),
      evaluations,
      internalErrors,
      pendingReviews,
      modules: modList,
      logger: logger.getStats(),
      behavior: behavior.getStats(),
    };
  }

  async function shutdown() {
    await logger.flush();
  }

  // Register core Phase B modules for visibility in status endpoint
  registerModule('GuardCore', { status: 'active' });
  registerModule('SecurityEventLogger', { status: 'active', getStatus: () => logger.getStats() });
  registerModule('BehaviorMonitor', { status: 'active', getStatus: () => behavior.getStats() });

  return {
    config: getConfig,
    getConfig,
    updateConfig,
    setMode,
    isEnabled: () => state.enabled,
    getMode: () => state.mode,
    registerModule,
    evaluate,
    recordEvent,
    getStatus,
    shutdown,
    logger,
    behavior,
    getSessions: typeof getSessions === 'function' ? getSessions : () => [],
    onExecutePermanentBan: typeof onExecutePermanentBan === 'function' ? onExecutePermanentBan : null,
    onExecuteTempRestrict: typeof onExecuteTempRestrict === 'function' ? onExecuteTempRestrict : null,
    nowFn,
  };
}
