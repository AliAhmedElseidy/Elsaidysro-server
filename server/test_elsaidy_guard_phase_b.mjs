/**
 * Automated Unit & Security Tests — ELSAIDY GUARD Phase B
 * Zero live SQL or production dependencies required.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createElsaidyGuard, VALID_KICK_REASONS } from './guard/guard_core.js';
import { createSecurityEventLogger, SEVERITIES, hashIdentifier } from './guard/security_event_logger.js';
import { createBehaviorMonitor } from './guard/behavior_monitor.js';
import { createAdminSecurityAPI } from './guard/admin_security_api.js';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'elsaidy-guard-p20-'));
const logPath = path.join(tmpDir, 'security-events.jsonl');

try {
  let now = 1_700_000_000_000;
  const clock = () => now;

  // 1. Default mode MUST be 'monitor', autoPermanentBan hard-coded false
  const guard = createElsaidyGuard({
    logFilePath: logPath,
    nowFn: clock,
    config: { mode: 'monitor', autoPermanentBan: true }, // must be ignored!
    getSessions: () => [{ sessionId: 's1', accountJID: 10, charId: 2, zoneId: 'jangan_province' }],
  });
  assert.equal(guard.getMode(), 'monitor');
  assert.equal(guard.getConfig().autoPermanentBan, false);
  assert.equal(guard.updateConfig({ autoPermanentBan: true }).ok, false);
  assert.equal(guard.updateConfig({ mode: 'invalid' }).ok, false);

  // 2. Redaction + JSONL 0600 + ipHash (no raw secrets/emails/passwords/IPs)
  const ev = guard.recordEvent({
    module: 'AuthTest',
    category: 'auth_abuse',
    severity: SEVERITIES.MEDIUM,
    accountJID: 10,
    charId: 2,
    sessionId: 's1',
    ip: '203.0.113.42',
    reason: 'test password=SuperSecret123 user=alice@example.com Bearer abcdef123456',
    detail: {
      password: 'plain_password',
      resumeToken: 'rt_secret_xyz',
      email: 'alice@example.com',
      note: 'token=my_secret_tok',
    },
  });
  assert.equal(ev.allowed, true); // monitor mode never blocks!
  assert.equal(ev.action, 'log');
  assert.ok(ev.correlationId && ev.correlationId.length >= 8);
  assert.equal(ev.event.ipHash, hashIdentifier('203.0.113.42', 'elsaidy-guard-v1'));
  assert.equal(ev.event.detail.password, '[REDACTED]');
  assert.equal(ev.event.detail.resumeToken, '[REDACTED]');
  assert.equal(ev.event.detail.email, '[REDACTED]');
  assert.ok(!ev.event.reason.includes('SuperSecret123'));
  assert.ok(!ev.event.reason.includes('alice@example.com'));
  assert.ok(!ev.event.reason.includes('abcdef123456'));
  assert.ok(!ev.event.detail.note.includes('my_secret_tok'));

  await guard.logger.flush();
  assert.ok(fs.existsSync(logPath));
  const rawJsonl = fs.readFileSync(logPath, 'utf8');
  assert.ok(!rawJsonl.includes('203.0.113.42'));
  assert.ok(!rawJsonl.includes('SuperSecret123'));
  assert.ok(!rawJsonl.includes('rt_secret_xyz'));
  if (process.platform !== 'win32') {
    const mode = fs.statSync(logPath).mode & 0o777;
    assert.equal(mode, 0o600, `Expected 0600, got ${mode.toString(8)}`);
  }

  // 3. Optional SQL sink failure falls back cleanly without throwing
  const sqlLogger = createSecurityEventLogger({
    getWebPool: () => ({ request: () => ({ input() { return this; }, query: () => Promise.reject(new Error('sql down')) }) }),
    getSql: () => ({ VarChar: () => 'v', Int: 'i', Float: 'f', NVarChar: () => 'n', Bit: 'b', DateTime2: 'd', MAX: -1 }),
    nowFn: clock,
  });
  const sqlEvt = sqlLogger.emit({ category: 'malformed_packet', severity: 'LOW', reason: 'fallback test' });
  assert.ok(sqlEvt.id);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(sqlLogger.getStats().sqlWriteErrors, 1);
  assert.equal(sqlLogger.getStats().inMemoryEvents, 1);

  // 4. BehaviorMonitor: advisory cap, single-signal protection, decay, NEVER permanent_ban
  const bm = createBehaviorMonitor({ nowFn: clock });
  for (let i = 0; i < 20; i++) {
    const r = bm.recordSignal({ subjectKey: 'acc:99', category: 'client_diag_warn', reason: 'emu/lag jitter' });
    assert.equal(r.recommendedAction, 'log');
    assert.ok(r.score <= 5, `Advisory score exceeded cap: ${r.score}`);
    assert.ok(r.severity === 'INFO' || r.severity === 'LOW');
  }
  // Single high-weight signal should NOT trigger kick or ban
  const singleMove = bm.recordSignal({ subjectKey: 'acc:100', category: 'move_anomaly', reason: 'single spike' });
  assert.notEqual(singleMove.recommendedAction, 'kick');
  assert.notEqual(singleMove.recommendedAction, 'permanent_ban');

  // Multi-signal accumulation escalates to temp_restrict / admin_review (never permanent_ban!)
  bm.recordSignal({ subjectKey: 'acc:200', category: 'skill_bypass' });
  bm.recordSignal({ subjectKey: 'acc:200', category: 'pvp_bypass' });
  bm.recordSignal({ subjectKey: 'acc:200', category: 'economy_anomaly' });
  bm.recordSignal({ subjectKey: 'acc:200', category: 'economy_anomaly' });
  bm.recordSignal({ subjectKey: 'acc:200', category: 'economy_anomaly' });
  const escalated = bm.recordSignal({ subjectKey: 'acc:200', category: 'move_anomaly' });
  assert.ok(escalated.score >= 85);
  assert.equal(escalated.severity, 'CRITICAL');
  assert.equal(escalated.recommendedAction, 'admin_review');
  assert.notEqual(escalated.recommendedAction, 'permanent_ban');

  // Time decay halves score after half-life (15m)
  const beforeDecay = bm.getRiskSnapshot('acc:200').score;
  now += 15 * 60_000;
  const afterDecay = bm.getRiskSnapshot('acc:200').score;
  assert.ok(afterDecay > beforeDecay * 0.45 && afterDecay < beforeDecay * 0.55, `Decay ratio off: ${afterDecay}/${beforeDecay}`);

  // Exemption suppresses recommendations
  bm.addExemption('acc:200', { durationMs: 60_000, reason: 'GM test', reviewerJid: 1 });
  assert.equal(bm.recordSignal({ subjectKey: 'acc:200', category: 'rate_hard' }).recommendedAction, 'log');
  bm.removeExemption('acc:200');

  // 5. GuardCore evaluate: monitor vs soft vs enforce + fail-open + valid kick reason
  const boom = guard.evaluate('FaultyMod', () => { throw new Error('boom'); }, { charId: 2 });
  assert.equal(boom.allowed, true);
  assert.equal(boom.action, 'fail_open');

  // Monitor mode: even kick request is allowed=true, action='log', wouldAction='kick'
  const monKick = guard.evaluate('RateLimitGuard', () => ({ ok: false, category: 'rate_hard', wouldAction: 'kick', kickReason: 'device_limit' }), { accountJID: 300, charId: 30 });
  assert.equal(monKick.allowed, true);
  assert.equal(monKick.action, 'log');
  assert.equal(monKick.wouldAction, 'kick');

  // Soft mode: rejects malformed packets, does NOT kick
  assert.equal(guard.setMode('soft', 1).ok, true);
  const softRej = guard.evaluate('PacketValidator', () => ({ ok: false, category: 'malformed_packet', wouldAction: 'reject', reason: 'bad json' }), { accountJID: 301, charId: 31 });
  assert.equal(softRej.allowed, false);
  assert.equal(softRej.action, 'reject');
  const softKick = guard.evaluate('RateLimitGuard', () => ({ ok: false, category: 'rate_hard', wouldAction: 'kick' }), { accountJID: 301, charId: 31 });
  assert.equal(softKick.allowed, true);
  assert.equal(softKick.action, 'log');

  // Enforce mode: maps invalid kickReason to valid PROTO=10 KICK_SEBEPLERI ('rate_limit')
  assert.equal(guard.setMode('enforce', 1).ok, true);
  const enfKick = guard.evaluate('RateLimitGuard', () => ({ ok: false, category: 'rate_hard', wouldAction: 'kick', kickReason: 'not_in_enum' }), { accountJID: 302, charId: 32 });
  assert.equal(enfKick.allowed, false);
  assert.equal(enfKick.action, 'kick');
  assert.ok(VALID_KICK_REASONS.includes(enfKick.kickReason));
  assert.equal(enfKick.kickReason, 'rate_limit');

  // Kill switch disables guard completely
  assert.equal(guard.updateConfig({ enabled: false }, { actorJid: 1 }).ok, true);
  assert.equal(guard.evaluate('RateLimitGuard', () => ({ ok: false, wouldAction: 'kick' })).allowed, true);
  assert.equal(guard.updateConfig({ enabled: true, mode: 'monitor' }, { actorJid: 1 }).ok, true);

  // 6. Escalation creates pending_review sanction (never permanent_ban!)
  for (let i = 0; i < 6; i++) {
    guard.recordEvent({ module: 'CombatGuard', category: 'pvp_bypass', accountJID: 500, charId: 50, reason: 'fake skillId' });
    guard.recordEvent({ module: 'EconomyGuard', category: 'economy_anomaly', accountJID: 500, charId: 50, reason: 'dupe attempt' });
  }
  const pending = guard.logger.querySanctions({ status: 'pending_review', accountId: 500 });
  assert.ok(pending.total >= 1);
  const sancId = pending.rows[0].id;
  assert.notEqual(pending.rows[0].kind, 'permanent_ban');

  // 7. AdminSecurityAPI auth & review workflow
  const auditCalls = [];
  let executedBan = null;
  const apiGuard = createElsaidyGuard({
    nowFn: clock,
    onExecutePermanentBan: async (info) => { executedBan = info; },
  });
  // Seed event & sanction
  const seeded = apiGuard.recordEvent({ module: 'RateLimitGuard', category: 'rate_soft', accountJID: 77, charId: 7, reason: 'burst' });
  const seededSanc = apiGuard.logger.recordSanction({ accountJID: 77, charId: 7, subjectKey: 'acc:77', kind: 'admin_review', reason: 'multi-signal' });

  const failClosedApi = createAdminSecurityAPI({ guard: apiGuard });
  assert.equal((await failClosedApi.handle({ method: 'GET' }, null, '/api/v1/admin/security/status', new URL('http://x/api/v1/admin/security/status'))).code, 503);

  const api = createAdminSecurityAPI({
    guard: apiGuard,
    verifyAuth: async (req) => req.headers?.authorization === 'Bearer gm' ? { JID: 1, userId: 'gm' }
      : req.headers?.authorization === 'Bearer player' ? { JID: 2, userId: 'player' } : null,
    verifyGm: async (jid) => jid === 1,
    auditLog: (acc, ep, body, code) => auditCalls.push({ jid: acc.JID, ep, code }),
  });
  const callApi = (method, p, authHeader = 'Bearer gm', body = undefined) =>
    api.handle({ method, headers: authHeader ? { authorization: authHeader } : {} }, null, p.split('?')[0], new URL(`http://x${p}`), body);

  assert.equal((await callApi('GET', '/api/v1/admin/security/status', null)).code, 401);
  assert.equal((await callApi('GET', '/api/v1/admin/security/status', 'Bearer player')).code, 403);
  assert.equal((await callApi('GET', '/api/v1/admin/security/status')).code, 200);
  assert.equal((await callApi('GET', '/api/v1/admin/security/events')).body.total, 1);
  assert.equal((await callApi('GET', '/api/v1/admin/security/rate-limits')).body.total, 1);
  assert.equal((await callApi('GET', '/api/v1/admin/security/rejected')).body.total, 0);
  assert.equal((await callApi('GET', '/api/v1/admin/security/risk?subject=acc:77')).code, 200);
  assert.equal((await callApi('GET', '/api/v1/admin/security/sanctions')).body.total, 1);
  assert.equal((await callApi('POST', '/api/v1/admin/security/config', 'Bearer gm', { autoPermanentBan: true })).code, 400);
  assert.equal((await callApi('POST', '/api/v1/admin/security/config', 'Bearer gm', { mode: 'soft' })).code, 200);
  assert.equal((await callApi('POST', '/api/v1/admin/security/config', 'Bearer gm', { mode: 'monitor' })).code, 200);

  // False positive marking
  const fpRes = await callApi('POST', '/api/v1/admin/security/false-positive', 'Bearer gm', {
    eventId: seeded.event.id,
    clearRisk: true,
    reason: 'Confirmed mobile reconnect burst',
  });
  assert.equal(fpRes.code, 200);
  assert.equal(apiGuard.behavior.getRiskSnapshot('acc:77').score, 0);

  // Sanction review requires auditable reason
  assert.equal((await callApi('POST', '/api/v1/admin/security/sanctions/review', 'Bearer gm', {
    sanctionId: seededSanc.id, action: 'permanent_ban', reason: '',
  })).code, 400);
  assert.equal(executedBan, null);

  // Permanent ban executes ONLY after explicit GM review + auditable reason
  const revRes = await callApi('POST', '/api/v1/admin/security/sanctions/review', 'Bearer gm', {
    sanctionId: seededSanc.id, action: 'permanent_ban', reason: 'Verified repeated exploit across 3 sessions',
  });
  assert.equal(revRes.code, 200);
  assert.equal(revRes.body.sanction.status, 'ban_approved');
  assert.ok(executedBan && executedBan.reviewerJid === 1);

  // Reverse sanction flow works
  const rev2 = apiGuard.logger.recordSanction({ accountJID: 88, charId: 8, subjectKey: 'acc:88', kind: 'temp_restrict', reason: 'test' });
  const undo = await callApi('POST', '/api/v1/admin/security/sanctions/review', 'Bearer gm', {
    sanctionId: rev2.id, action: 'reverse', reason: 'False positive confirmed after log review',
  });
  assert.equal(undo.code, 200);
  assert.equal(undo.body.sanction.status, 'reversed');
  assert.ok(auditCalls.length >= 5);

  // 8. Micro-benchmark (10,000 allow checks — target < 0.05 ms/call)
  const benchGuard = createElsaidyGuard({ config: { mode: 'monitor', logToJsonl: false, logToSql: false } });
  const t0 = performance.now();
  for (let i = 0; i < 10_000; i++) {
    benchGuard.evaluate('FastPath', () => null, { charId: 1 });
  }
  const elapsedMs = performance.now() - t0;
  const perCallUs = (elapsedMs * 1000) / 10_000;
  assert.ok(perCallUs < 50, `Fast-path overhead too high: ${perCallUs.toFixed(2)} us/call`);

  // 9. Verify original sancId from guard core exists
  assert.ok(sancId.startsWith('sanc_'));

  console.log(`ALL_ELSAIDY_GUARD_PHASE_B_TESTS_PASS (fastPath=${perCallUs.toFixed(2)}us/call, jsonlPerm=0600, redaction=OK, failClosedAdmin=OK)`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
