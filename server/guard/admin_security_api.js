/**
 * ELSAIDY GUARD — AdminSecurityAPI (Phase B)
 *
 * Mountable REST handler for /api/v1/admin/security/* reusing the project's
 * existing authentication & authorization hooks:
 *   - verifyAuth(req)  -> AUTH.authOfTaze(req)
 *   - verifyGm(JID)    -> AUTH.gmTazele(JID)
 *   - auditLog(acc, uc, body, code) -> KUTUK.panel(acc, uc, body, code)
 *
 * Fail-closed: missing or failing auth/GM hooks always reject with 401/403/503.
 * Permanent bans require explicit GM review + non-empty auditable reason.
 */
import { SEVERITIES } from './security_event_logger.js';

const REVIEW_ACTIONS = new Set(['dismiss', 'reverse', 'temp_restrict', 'permanent_ban']);

function parseQueryObj(url) {
  const sp = url?.searchParams;
  if (!sp) return {};
  return Object.fromEntries(sp.entries());
}

export function createAdminSecurityAPI({
  guard,
  verifyAuth,
  verifyGm,
  auditLog = null,
  readBody = null,
  send = null,
} = {}) {
  if (!guard) throw new Error('AdminSecurityAPI requires guard instance');

  const reply = (res, code, body) => {
    if (typeof send === 'function') return send(res, code, body);
    return { code, body };
  };

  function logAdmin(acc, endpoint, payload, code) {
    if (typeof auditLog === 'function') {
      try { auditLog(acc, `security/${endpoint}`, payload, code); } catch { /* never block */ }
    }
  }

  async function requireGm(req, res) {
    if (typeof verifyAuth !== 'function' || typeof verifyGm !== 'function') {
      return { ok: false, res: reply(res, 503, { error: 'auth_unavailable' }) };
    }
    let acc = null;
    try { acc = await verifyAuth(req); } catch { return { ok: false, res: reply(res, 503, { error: 'auth_error' }) }; }
    if (!acc) return { ok: false, res: reply(res, 401, { error: 'unauthorized' }) };
    let isGm = false;
    try { isGm = Boolean(await verifyGm(acc.JID)); } catch { return { ok: false, res: reply(res, 503, { error: 'auth_error' }) }; }
    if (!isGm) return { ok: false, res: reply(res, 403, { error: 'gm_required' }) };
    return { ok: true, acc };
  }

  async function parseJson(req, bodyOverride) {
    if (bodyOverride !== undefined) return bodyOverride;
    if (typeof readBody === 'function') return (await readBody(req)) ?? {};
    return {};
  }

  /**
   * Handles requests under /api/v1/admin/security/*.
   * Returns null/false if path does not match this namespace.
   */
  async function handle(req, res, pathname, url, bodyOverride = undefined) {
    if (!pathname || !pathname.startsWith('/api/v1/admin/security/')) return false;

    const auth = await requireGm(req, res);
    if (!auth.ok) return auth.res;
    const { acc } = auth;
    const method = String(req.method || 'GET').toUpperCase();
    const q = parseQueryObj(url);

    if (pathname === '/api/v1/admin/security/status' && method === 'GET') {
      return reply(res, 200, guard.getStatus());
    }

    if (pathname === '/api/v1/admin/security/config' && method === 'GET') {
      return reply(res, 200, guard.getConfig());
    }

    if (pathname === '/api/v1/admin/security/config' && method === 'POST') {
      const body = await parseJson(req, bodyOverride);
      const r = guard.updateConfig(body, { actorJid: acc.JID });
      logAdmin(acc, 'config', body, r.code);
      return reply(res, r.code, r.ok ? { ok: true, config: r.config, changes: r.changes } : { error: r.error });
    }

    if (pathname === '/api/v1/admin/security/events' && method === 'GET') {
      return reply(res, 200, guard.logger.queryEvents(q));
    }

    if (pathname === '/api/v1/admin/security/rate-limits' && method === 'GET') {
      return reply(res, 200, guard.logger.queryEvents({ ...q, category: 'rate_soft,rate_hard' }));
    }

    if (pathname === '/api/v1/admin/security/rejected' && method === 'GET') {
      return reply(res, 200, guard.logger.queryEvents({
        ...q,
        category: 'malformed_packet,oversized_packet,invalid_schema,replay_duplicate',
      }));
    }

    if (pathname === '/api/v1/admin/security/risk' && method === 'GET') {
      if (q.subject) return reply(res, 200, guard.behavior.getRiskSnapshot(q.subject));
      const rows = guard.behavior.listTopRisks({ limit: q.limit, minScore: q.minScore ?? 1 });
      return reply(res, 200, { total: rows.length, rows });
    }

    if (pathname === '/api/v1/admin/security/sessions' && method === 'GET') {
      const sessions = guard.getSessions() ?? [];
      return reply(res, 200, { total: sessions.length, rows: sessions.slice(0, 200) });
    }

    if (pathname === '/api/v1/admin/security/sanctions' && method === 'GET') {
      return reply(res, 200, guard.logger.querySanctions(q));
    }

    if (pathname === '/api/v1/admin/security/false-positive' && method === 'POST') {
      const body = await parseJson(req, bodyOverride);
      const reason = String(body?.reason ?? '').trim();
      if (!reason) return reply(res, 400, { error: 'reason_required' });
      const eventId = body?.eventId ? String(body.eventId) : null;
      const subjectKey = body?.subjectKey ? String(body.subjectKey) : null;
      if (!eventId && !subjectKey) return reply(res, 400, { error: 'eventId_or_subjectKey_required' });

      let markedEvent = null;
      if (eventId) {
        markedEvent = guard.logger.markEventFalsePositive(eventId, { reviewerJid: acc.JID, note: reason });
      }
      const targetSubject = subjectKey || markedEvent?.subjectKey || null;
      const riskUpdate = targetSubject
        ? guard.behavior.markFalsePositive(targetSubject, {
            clear: Boolean(body?.clearRisk),
            decayFactor: body?.decayFactor ?? 0.25,
            reviewerJid: acc.JID,
            reason,
          })
        : null;
      let exemption = null;
      if (targetSubject && body?.exemptDurationMs) {
        exemption = guard.behavior.addExemption(targetSubject, {
          durationMs: body.exemptDurationMs,
          reason,
          reviewerJid: acc.JID,
        });
      }
      const out = { ok: true, eventId: markedEvent?.id ?? null, riskUpdate, exemption };
      logAdmin(acc, 'false-positive', { eventId, subjectKey: targetSubject, clearRisk: Boolean(body?.clearRisk), reason }, 200);
      return reply(res, 200, out);
    }

    if (pathname === '/api/v1/admin/security/sanctions/review' && method === 'POST') {
      const body = await parseJson(req, bodyOverride);
      const sanctionId = String(body?.sanctionId ?? '').trim();
      const action = String(body?.action ?? '').trim().toLowerCase();
      const reason = String(body?.reason ?? '').trim();
      if (!sanctionId) return reply(res, 400, { error: 'sanctionId_required' });
      if (!REVIEW_ACTIONS.has(action)) {
        return reply(res, 400, { error: 'invalid_review_action' });
      }
      if (!reason || reason.length < 4) {
        return reply(res, 400, { error: 'auditable_reason_required' });
      }
      const existing = guard.logger.findSanction(sanctionId);
      if (!existing) return reply(res, 404, { error: 'sanction_not_found' });

      const now = guard.nowFn();
      let updated = null;
      if (action === 'dismiss' || action === 'reverse') {
        updated = guard.logger.updateSanction(sanctionId, {
          status: action === 'reverse' ? 'reversed' : 'dismissed',
          reviewedByJID: acc.JID,
          reviewReason: reason,
          reviewedAtMs: now,
          reversedAtMs: action === 'reverse' ? now : null,
        });
        if (existing.subjectKey) {
          guard.behavior.markFalsePositive(existing.subjectKey, {
            clear: action === 'reverse',
            decayFactor: 0.5,
            reviewerJid: acc.JID,
            reason,
          });
        }
      } else if (action === 'temp_restrict') {
        const durMs = Math.max(60_000, Math.min(7 * 86_400_000, Number(body?.durationMs) || 30 * 60_000));
        updated = guard.logger.updateSanction(sanctionId, {
          status: 'active',
          kind: 'temp_restrict',
          reviewedByJID: acc.JID,
          reviewReason: reason,
          reviewedAtMs: now,
          expiresAtMs: now + durMs,
        });
        if (guard.onExecuteTempRestrict) {
          await guard.onExecuteTempRestrict({ sanction: updated, reviewerJid: acc.JID, reason, durationMs: durMs });
        }
      } else if (action === 'permanent_ban') {
        updated = guard.logger.updateSanction(sanctionId, {
          status: 'ban_approved',
          kind: 'permanent_ban',
          reviewedByJID: acc.JID,
          reviewReason: reason,
          reviewedAtMs: now,
          expiresAtMs: null,
        });
        if (guard.onExecutePermanentBan) {
          await guard.onExecutePermanentBan({ sanction: updated, reviewerJid: acc.JID, reason });
        }
      }

      guard.logger.emit({
        module: 'AdminSecurityAPI',
        category: 'sanction_review',
        severity: action === 'permanent_ban' ? SEVERITIES.CRITICAL : SEVERITIES.INFO,
        mode: guard.getMode(),
        action: action,
        wouldAction: action,
        accountJID: existing.accountJID,
        charId: existing.charId,
        subjectKey: existing.subjectKey,
        reason: `GM ${acc.JID} reviewed ${sanctionId}: ${action} (${reason})`,
        detail: { sanctionId, action, reviewerJid: acc.JID },
      });

      logAdmin(acc, 'sanctions/review', { sanctionId, action, reason }, 200);
      return reply(res, 200, { ok: true, sanction: updated });
    }

    return reply(res, 404, { error: 'not_found' });
  }

  guard.registerModule('AdminSecurityAPI', { status: 'ready' });
  return { handle };
}
