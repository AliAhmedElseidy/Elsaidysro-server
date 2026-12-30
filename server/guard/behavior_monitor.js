/**
 * ELSAIDY GUARD — BehaviorMonitor (Phase B)
 *
 * Weighted sliding-window risk scoring with time decay and strict false-positive
 * safeguards:
 *   - Single suspicious signal NEVER triggers kick, restriction, or ban.
 *   - Client-side diagnostic signals (emulator/device/network jitter) are capped
 *     at advisory LOW weight and can never trigger sanctions on their own.
 *   - Automatic recommendations require multiple distinct signal categories OR
 *     extreme sustained hard flooding, and NEVER recommend permanent bans.
 *   - Permanent bans strictly require authenticated GM review.
 */
import { SEVERITIES, SEVERITY_RANK } from './security_event_logger.js';

export const DEFAULT_SIGNAL_WEIGHTS = Object.freeze({
  unmapped_ui_info: 0,
  client_diag_warn: 1,
  malformed_packet: 4,
  oversized_packet: 6,
  invalid_schema: 3,
  rate_soft: 2,
  rate_hard: 18,
  replay_duplicate: 8,
  move_anomaly: 12,
  combat_anomaly: 10,
  skill_bypass: 14,
  pvp_bypass: 15,
  inventory_violation: 12,
  economy_anomaly: 18,
  session_abuse: 15,
  auth_abuse: 10,
});

export const DEFAULT_RISK_THRESHOLDS = Object.freeze({
  low: 10,
  medium: 25,
  high: 50,
  critical: 85,
  multiSignalMinCategories: 2,
  decayHalfLifeMs: 15 * 60_000,
  evidenceWindowMs: 30 * 60_000,
  maxEvidencePerSubject: 25,
  maxSubjects: 10_000,
  advisoryOnlyCategories: Object.freeze(['client_diag_warn', 'unmapped_ui_info']),
  maxAdvisoryContribution: 5,
});

export function createBehaviorMonitor({
  weights = {},
  thresholds = {},
  nowFn = () => Date.now(),
} = {}) {
  const w = { ...DEFAULT_SIGNAL_WEIGHTS, ...weights };
  const cfg = {
    ...DEFAULT_RISK_THRESHOLDS,
    ...thresholds,
    advisoryOnlyCategories: new Set(
      thresholds.advisoryOnlyCategories ?? DEFAULT_RISK_THRESHOLDS.advisoryOnlyCategories
    ),
  };

  /** subjectKey -> { score, advisoryScore, lastAtMs, categories: Map<cat, {count, lastAtMs, score}>, evidence: Array } */
  const subjects = new Map();
  /** subjectKey -> { untilMs, reason, reviewerJid, createdAtMs } */
  const exemptions = new Map();
  let falsePositivesMarked = 0;

  function applyDecay(rec, now) {
    const dt = now - rec.lastAtMs;
    if (dt <= 0) return;
    const halfLife = Math.max(10_000, Number(cfg.decayHalfLifeMs) || DEFAULT_RISK_THRESHOLDS.decayHalfLifeMs);
    const factor = Math.pow(0.5, dt / halfLife);
    rec.score *= factor;
    rec.advisoryScore *= factor;
    if (rec.score < 0.05) rec.score = 0;
    if (rec.advisoryScore < 0.05) rec.advisoryScore = 0;

    const cutoff = now - cfg.evidenceWindowMs;
    for (const [cat, meta] of rec.categories.entries()) {
      meta.score *= factor;
      if (meta.lastAtMs < cutoff || meta.score < 0.05) rec.categories.delete(cat);
    }
    rec.evidence = rec.evidence.filter((e) => e.tsMs >= cutoff);
    rec.lastAtMs = now;
  }

  function pruneIfNeeded() {
    if (subjects.size <= cfg.maxSubjects) return;
    const drop = Math.max(1, subjects.size - cfg.maxSubjects);
    let n = 0;
    for (const k of subjects.keys()) {
      subjects.delete(k);
      if (++n >= drop) break;
    }
  }

  function isExempt(subjectKey, now = nowFn()) {
    const ex = exemptions.get(subjectKey);
    if (!ex) return null;
    if (ex.untilMs !== null && now > ex.untilMs) {
      exemptions.delete(subjectKey);
      return null;
    }
    return ex;
  }

  function scoreToSeverity(score) {
    if (score >= cfg.critical) return SEVERITIES.CRITICAL;
    if (score >= cfg.high) return SEVERITIES.HIGH;
    if (score >= cfg.medium) return SEVERITIES.MEDIUM;
    if (score >= cfg.low) return SEVERITIES.LOW;
    return SEVERITIES.INFO;
  }

  function distinctNonAdvisoryCategories(rec) {
    let n = 0;
    for (const cat of rec.categories.keys()) {
      if (!cfg.advisoryOnlyCategories.has(cat)) n++;
    }
    return n;
  }

  /**
   * Computes conservative recommended action.
   * HARD INVARIANT: Never returns 'permanent_ban' automatically.
   */
  function recommendAction(rec, severity, latestCategory, exempt) {
    if (exempt) return 'log';
    const catCount = distinctNonAdvisoryCategories(rec);
    const hasSingleAdvisoryOnly = cfg.advisoryOnlyCategories.has(latestCategory) && catCount === 0;
    if (hasSingleAdvisoryOnly) return 'log';

    const totalEvidence = rec.evidence.filter((e) => !cfg.advisoryOnlyCategories.has(e.category)).length;
    if (severity === SEVERITIES.CRITICAL) {
      if (catCount >= cfg.multiSignalMinCategories) return 'admin_review';
      if (latestCategory === 'rate_hard' && totalEvidence >= 2) return 'kick';
      return 'throttle';
    }
    if (severity === SEVERITIES.HIGH) {
      if (catCount >= cfg.multiSignalMinCategories) return 'temp_restrict';
      return 'throttle';
    }
    if (severity === SEVERITIES.MEDIUM) {
      if (latestCategory === 'malformed_packet' || latestCategory === 'oversized_packet' || latestCategory === 'invalid_schema') {
        return 'reject';
      }
      return 'throttle';
    }
    if (severity === SEVERITIES.LOW) {
      return 'log';
    }
    return 'log';
  }

  function recordSignal({
    subjectKey,
    category = 'general',
    weightOverride = null,
    severityHint = null,
    correlationId = null,
    messageType = null,
    reason = '',
  } = {}) {
    const key = String(subjectKey ?? '').trim();
    if (!key) {
      return { score: 0, severity: SEVERITIES.INFO, recommendedAction: 'log', distinctCategories: 0, exempt: false };
    }
    const now = nowFn();
    let rec = subjects.get(key);
    if (!rec) {
      rec = { score: 0, advisoryScore: 0, lastAtMs: now, categories: new Map(), evidence: [] };
      subjects.set(key, rec);
      pruneIfNeeded();
    } else {
      applyDecay(rec, now);
    }

    const baseWeight = weightOverride !== null && weightOverride !== undefined && Number.isFinite(Number(weightOverride))
      ? Math.max(0, Number(weightOverride))
      : Math.max(0, Number(w[category] ?? 2));
    const isAdvisory = cfg.advisoryOnlyCategories.has(category);
    let added = baseWeight;
    if (isAdvisory) {
      const remaining = Math.max(0, cfg.maxAdvisoryContribution - rec.advisoryScore);
      added = Math.min(baseWeight, remaining);
      rec.advisoryScore += added;
    }
    rec.score = Math.min(1000, rec.score + added);

    const catMeta = rec.categories.get(category) ?? { count: 0, lastAtMs: now, score: 0 };
    catMeta.count += 1;
    catMeta.lastAtMs = now;
    catMeta.score += added;
    rec.categories.set(category, catMeta);

    rec.evidence.push({
      tsMs: now,
      category,
      weight: Number(added.toFixed(2)),
      correlationId: correlationId ?? null,
      messageType: messageType ?? null,
      reason: String(reason ?? '').slice(0, 120),
    });
    if (rec.evidence.length > cfg.maxEvidencePerSubject) {
      rec.evidence.splice(0, rec.evidence.length - cfg.maxEvidencePerSubject);
    }

    let severity = scoreToSeverity(rec.score);
    if (isAdvisory && distinctNonAdvisoryCategories(rec) === 0 && SEVERITY_RANK[severity] > SEVERITY_RANK.LOW) {
      severity = SEVERITIES.LOW;
    }
    if (severityHint && Object.prototype.hasOwnProperty.call(SEVERITY_RANK, severityHint)) {
      if (!isAdvisory && SEVERITY_RANK[severityHint] > SEVERITY_RANK[severity] && distinctNonAdvisoryCategories(rec) >= 1) {
        // Keep event severity visible without inflating sanction action past evidence rules
        severity = scoreToSeverity(rec.score);
      }
    }

    const exempt = isExempt(key, now);
    const recommendedAction = recommendAction(rec, severity, category, exempt);
    return {
      subjectKey: key,
      score: Number(rec.score.toFixed(2)),
      severity,
      recommendedAction,
      distinctCategories: distinctNonAdvisoryCategories(rec),
      exempt: Boolean(exempt),
    };
  }

  function getRiskSnapshot(subjectKey) {
    const key = String(subjectKey ?? '').trim();
    const rec = subjects.get(key);
    const now = nowFn();
    const exempt = isExempt(key, now);
    if (!rec) {
      return {
        subjectKey: key,
        score: 0,
        severity: SEVERITIES.INFO,
        distinctCategories: 0,
        categories: {},
        evidence: [],
        exempt: Boolean(exempt),
        exemption: exempt,
      };
    }
    applyDecay(rec, now);
    const cats = {};
    for (const [k, v] of rec.categories.entries()) {
      cats[k] = { count: v.count, score: Number(v.score.toFixed(2)), lastAtMs: v.lastAtMs };
    }
    return {
      subjectKey: key,
      score: Number(rec.score.toFixed(2)),
      severity: scoreToSeverity(rec.score),
      distinctCategories: distinctNonAdvisoryCategories(rec),
      categories: cats,
      evidence: [...rec.evidence],
      exempt: Boolean(exempt),
      exemption: exempt,
    };
  }

  function listTopRisks({ limit = 50, minScore = 1 } = {}) {
    const now = nowFn();
    const rows = [];
    for (const [key, rec] of subjects.entries()) {
      applyDecay(rec, now);
      if (rec.score < minScore) continue;
      rows.push(getRiskSnapshot(key));
    }
    rows.sort((a, b) => b.score - a.score);
    return rows.slice(0, Math.max(1, Math.min(200, Math.trunc(Number(limit) || 50))));
  }

  function markFalsePositive(subjectKey, { decayFactor = 0.25, clear = false, reviewerJid = null, reason = '' } = {}) {
    const key = String(subjectKey ?? '').trim();
    const rec = subjects.get(key);
    falsePositivesMarked++;
    if (!rec) return { subjectKey: key, score: 0, cleared: true, reviewerJid, reason };
    if (clear) {
      rec.score = 0;
      rec.advisoryScore = 0;
      rec.categories.clear();
      rec.evidence.length = 0;
    } else {
      const f = Math.max(0, Math.min(1, Number(decayFactor)));
      rec.score *= f;
      rec.advisoryScore *= f;
      for (const meta of rec.categories.values()) meta.score *= f;
    }
    return {
      subjectKey: key,
      score: Number(rec.score.toFixed(2)),
      cleared: clear,
      reviewerJid,
      reason: String(reason ?? '').slice(0, 200),
    };
  }

  function addExemption(subjectKey, { durationMs = 60 * 60_000, reason = '', reviewerJid = null } = {}) {
    const key = String(subjectKey ?? '').trim();
    if (!key) return null;
    const now = nowFn();
    const entry = {
      subjectKey: key,
      untilMs: durationMs === null ? null : now + Math.max(10_000, Number(durationMs)),
      reason: String(reason ?? '').slice(0, 200),
      reviewerJid: Number.isInteger(reviewerJid) ? reviewerJid : null,
      createdAtMs: now,
    };
    exemptions.set(key, entry);
    return entry;
  }

  function removeExemption(subjectKey) {
    return exemptions.delete(String(subjectKey ?? '').trim());
  }

  function decayNow() {
    const now = nowFn();
    for (const [key, rec] of subjects.entries()) {
      applyDecay(rec, now);
      if (rec.score === 0 && rec.evidence.length === 0) subjects.delete(key);
    }
    for (const [key, ex] of exemptions.entries()) {
      if (ex.untilMs !== null && now > ex.untilMs) exemptions.delete(key);
    }
  }

  function getStats() {
    return {
      trackedSubjects: subjects.size,
      activeExemptions: exemptions.size,
      falsePositivesMarked,
      thresholds: {
        low: cfg.low,
        medium: cfg.medium,
        high: cfg.high,
        critical: cfg.critical,
        multiSignalMinCategories: cfg.multiSignalMinCategories,
        decayHalfLifeMs: cfg.decayHalfLifeMs,
      },
    };
  }

  return {
    recordSignal,
    getRiskSnapshot,
    listTopRisks,
    markFalsePositive,
    addExemption,
    removeExemption,
    decayNow,
    getStats,
    weights: w,
  };
}
