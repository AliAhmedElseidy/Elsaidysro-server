/**
 * Automated offline security tests for routes_auth.js (no live DB required).
 * Tests:
 *   1. Trusted proxy client IP extraction (anti-spoofing for X-Forwarded-For & CF-Connecting-IP)
 *   2. Sliding-window HTTP 429 rate limiting (per-IP AND per-IP+account) on all 4 auth endpoints
 *   3. Minimum password length = 8 for register & forgotReset (while legacy short logins keep working)
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  createAuthRoutes,
  extractClientIp,
  createAuthRateLimiter,
  DEFAULT_AUTH_RATE_LIMITS,
  MIN_PASSWORD_LEN,
} from './routes_auth.js';
import { hashPassword, md5vsro } from './db.js';

function makeReq({ remote = '127.0.0.1', headers = {} } = {}) {
  return { socket: { remoteAddress: remote }, headers };
}

function makeMockWeb({
  questions = [{ id: 1, text: 'First pet?' }],
  usersByName = new Map(),
  securityByName = new Map(),
  nextJidStart = 100,
} = {}) {
  let nextJid = nextJidStart;
  const loginLogs = [];
  const regIps = [];
  const resetCalls = [];

  return {
    loginLogs,
    regIps,
    resetCalls,
    request() {
      const inputs = {};
      let sqlText = '';
      const builder = {
        input(name, _type, val) { inputs[name] = val; return builder; },
        output(_name, _type) { return builder; },
        async query(q) {
          sqlText = q;
          if (q.includes('FROM dbo.WebSecurityQuestion')) {
            return { recordset: questions };
          }
          if (q.includes('INSERT INTO dbo.WebLoginLog')) {
            loginLogs.push({ ...inputs });
            return { recordset: [] };
          }
          if (q.includes('TB_User WHERE JID')) {
            return { recordset: [] };
          }
          throw new Error(`Unexpected query: ${sqlText}`);
        },
        async execute(proc) {
          if (proc === 'WebRegisterAccount') {
            regIps.push({ userId: inputs.StrUserID, regIp: inputs.RegIp });
            const jid = nextJid++;
            return { recordset: [], output: { JID: jid } };
          }
          if (proc === 'WebGetAuth') {
            const u = usersByName.get(String(inputs.StrUserID).toLowerCase());
            return { recordset: u ? [u] : [] };
          }
          if (proc === 'WebCreateSession') {
            return { recordset: [{ expiresInDays: 1 }] };
          }
          if (proc === 'WebMigrateAuth') {
            return { recordset: [] };
          }
          if (proc === 'WebGetSecurityQuestion') {
            const s = securityByName.get(String(inputs.StrUserID).toLowerCase());
            return {
              recordset: s
                ? [{ JID: s.JID, StrUserID: inputs.StrUserID, questionId: 1, questionText: 'First pet?', hasSecurity: true }]
                : [],
            };
          }
          if (proc === 'WebGetSecurityAnswer') {
            const s = securityByName.get(String(inputs.StrUserID).toLowerCase());
            return { recordset: s ? [{ JID: s.JID, answerSalt: s.answerSalt, answerHash: s.answerHash }] : [] };
          }
          if (proc === 'WebResetPassword') {
            resetCalls.push({ JID: inputs.JID, hasHash: !!inputs.Hash, hasMd5: !!inputs.PwHash50 });
            return { recordset: [] };
          }
          throw new Error(`Unexpected proc: ${proc}`);
        },
      };
      return builder;
    },
  };
}

function makeAuth(web, cfgExtra = {}) {
  return createAuthRoutes({
    web,
    world: {},
    charmap: {},
    itemmap: { armor: {}, weapons: {}, shields: {} },
    zoneGroundY: () => 0,
    cfg: {
      sql: { databases: { shard: 'SRO_VT_SHARD', account: 'SRO_VT_ACCOUNT' } },
      ...cfgExtra,
    },
    log: () => {},
  });
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`PASS  ${name}`);
}

// ------------------------------------------------ 1. IP spoofing protection
await test('IP: direct non-loopback ignores ALL forwarding headers', () => {
  const req = makeReq({
    remote: '198.51.100.77',
    headers: {
      'x-forwarded-for': '2.2.2.2',
      'x-real-ip': '162.158.10.5',
      'cf-connecting-ip': '3.3.3.3',
    },
  });
  assert.equal(extractClientIp(req), '198.51.100.77');
});

await test('IP: direct IPv4-mapped loopback without X-Real-IP ignores XFF and CF-Connecting-IP', () => {
  const req = makeReq({
    remote: '::ffff:127.0.0.1',
    headers: { 'x-forwarded-for': '2.2.2.2', 'cf-connecting-ip': '3.3.3.3' },
  });
  assert.equal(extractClientIp(req), '127.0.0.1');
});

await test('IP: IPv6 loopback without X-Real-IP ignores XFF and CF-Connecting-IP', () => {
  const req = makeReq({
    remote: '::1',
    headers: { 'x-forwarded-for': '2.2.2.2', 'cf-connecting-ip': '3.3.3.3' },
  });
  assert.equal(extractClientIp(req), '::1');
});

await test('IP: origin bypass to Nginx (non-CF X-Real-IP) ignores spoofed CF-Connecting-IP and XFF', () => {
  const req = makeReq({
    remote: '127.0.0.1',
    headers: {
      'x-real-ip': '198.51.100.42',
      'cf-connecting-ip': '203.0.113.10',
      'x-forwarded-for': '1.2.3.4, 198.51.100.42',
    },
  });
  assert.equal(extractClientIp(req), '198.51.100.42');
});

await test('IP: Cloudflare IPv4 edge trusts CF-Connecting-IP and ignores XFF', () => {
  const req = makeReq({
    remote: '::ffff:127.0.0.1',
    headers: {
      'x-real-ip': '162.158.10.5',
      'cf-connecting-ip': '203.0.113.99',
      'x-forwarded-for': '9.9.9.9, 162.158.10.5',
    },
  });
  assert.equal(extractClientIp(req), '203.0.113.99');
});

await test('IP: Cloudflare IPv6 edge trusts IPv6 CF-Connecting-IP', () => {
  const req = makeReq({
    remote: '::1',
    headers: {
      'x-real-ip': '2606:4700::6810:1',
      'cf-connecting-ip': '2001:DB8::55',
      'x-forwarded-for': '9.9.9.9',
    },
  });
  assert.equal(extractClientIp(req), '2001:db8::55');
});

await test('IP: malformed/comma/array CF-Connecting-IP rejected safely', () => {
  for (const bad of ['203.0.113.1, 1.2.3.4', ['203.0.113.1', '1.2.3.4'], 'not-an-ip']) {
    const req = makeReq({
      remote: '127.0.0.1',
      headers: { 'x-real-ip': '172.64.10.2', 'cf-connecting-ip': bad },
    });
    assert.equal(extractClientIp(req), '172.64.10.2');
  }
});

// ------------------------------------------------ 2. Password length = 8
await test('Password: MIN_PASSWORD_LEN is 8 and register rejects empty & 7-char, accepts 8-char', async () => {
  assert.equal(MIN_PASSWORD_LEN, 8);
  const web = makeMockWeb();
  const auth = makeAuth(web, { authRateLimit: { register: { perIp: 50, perIpAccount: 50 } } });
  const cfReq = makeReq({ headers: { 'x-real-ip': '104.16.1.1', 'cf-connecting-ip': '203.0.113.20' } });

  const r0 = await auth.register({ userId: 'testuser1', password: '', questionId: 1, answer: 'fluffy' }, cfReq);
  assert.equal(r0.code, 400);
  assert.equal(r0.body.error, 'password_required');

  const r7 = await auth.register({ userId: 'testuser1', password: '1234567', questionId: 1, answer: 'fluffy' }, cfReq);
  assert.equal(r7.code, 400);
  assert.equal(r7.body.error, 'password_too_short');

  const r8 = await auth.register({ userId: 'testuser1', password: '12345678', questionId: 1, answer: 'fluffy' }, cfReq);
  assert.equal(r8.code, 200);
  assert.equal(r8.body.ok, true);
  assert.equal(web.regIps[0].regIp, '203.0.113.20');
});

await test('Password: forgotReset rejects empty & 7-char, accepts 8-char, logs real IP on bad answer', async () => {
  const ans = await hashPassword('fluffy');
  const web = makeMockWeb({
    securityByName: new Map([['alice', { JID: 7, answerSalt: ans.salt, answerHash: ans.hash }]]),
  });
  const auth = makeAuth(web, { authRateLimit: { forgotReset: { perIp: 50, perIpAccount: 50 } } });
  const cfReq = makeReq({
    headers: {
      'x-real-ip': '172.64.2.2',
      'cf-connecting-ip': '203.0.113.77',
      'x-forwarded-for': '8.8.8.8',
    },
  });

  const r0 = await auth.forgotReset({ userId: 'alice', answer: 'fluffy', newPassword: '' }, cfReq);
  assert.equal(r0.code, 400);
  assert.equal(r0.body.error, 'password_required');

  const r7 = await auth.forgotReset({ userId: 'alice', answer: 'fluffy', newPassword: 'abcdefg' }, cfReq);
  assert.equal(r7.code, 400);
  assert.equal(r7.body.error, 'password_too_short');

  const rBad = await auth.forgotReset({ userId: 'alice', answer: 'wrong', newPassword: 'abcdefgh' }, cfReq);
  assert.equal(rBad.code, 401);
  assert.equal(web.loginLogs.length, 1);
  assert.equal(web.loginLogs[0].i, '203.0.113.77');

  const r8 = await auth.forgotReset({ userId: 'alice', answer: 'fluffy', newPassword: 'abcdefgh' }, cfReq);
  assert.equal(r8.code, 200);
  assert.equal(r8.body.ok, true);
  assert.equal(web.resetCalls.length, 1);
});

await test('Password: legacy short passwords (<8 chars) still log in (scrypt & vSRO MD5)', async () => {
  const shortScrypt = await hashPassword('abc');
  const usersByName = new Map([
    ['legacy_scrypt', {
      JID: 1, StrUserID: 'legacy_scrypt', Status: 1, isGm: false,
      algo: shortScrypt.algo, salt: shortScrypt.salt, hash: shortScrypt.hash, password: md5vsro('abc'),
    }],
    ['legacy_md5', {
      JID: 2, StrUserID: 'legacy_md5', Status: 1, isGm: false,
      algo: null, salt: null, hash: null, password: md5vsro('xy'),
    }],
  ]);
  const auth = makeAuth(makeMockWeb({ usersByName }));
  const req = makeReq({ headers: { 'x-real-ip': '104.16.5.5', 'cf-connecting-ip': '203.0.113.15' } });

  const r1 = await auth.login({ userId: 'legacy_scrypt', password: 'abc' }, req);
  assert.equal(r1.code, 200);
  assert.ok(r1.body.token);

  const r2 = await auth.login({ userId: 'legacy_md5', password: 'xy' }, req);
  assert.equal(r2.code, 200);
  assert.ok(r2.body.token);
});

// ------------------------------------------------ 3. 429 rate limiting
await test('RateLimit: login per-IP is 60/15m and per-(IP+account) is 8/15m; XFF rotation cannot bypass', async () => {
  const auth = makeAuth(makeMockWeb());
  const { perIp, perIpAccount } = DEFAULT_AUTH_RATE_LIMITS.login;
  assert.equal(perIp, 60);
  assert.equal(perIpAccount, 8);

  for (let i = 0; i < perIpAccount; i++) {
    const req = makeReq({
      headers: {
        'x-real-ip': '162.158.1.1',
        'cf-connecting-ip': '203.0.113.50',
        'x-forwarded-for': `10.0.0.${i}`, // spoofed XFF rotated every try
      },
    });
    const r = await auth.login({ userId: i % 2 ? ' Alice ' : 'alice', password: 'wrong' }, req);
    assert.equal(r.code, 401);
  }

  const blocked = await auth.login(
    { userId: 'ALICE', password: 'wrong' },
    makeReq({ headers: { 'x-real-ip': '162.158.1.1', 'cf-connecting-ip': '203.0.113.50', 'x-forwarded-for': '9.9.9.9' } }),
  );
  assert.equal(blocked.code, 429);
  assert.equal(blocked.body.error, 'rate_limited');
  assert.ok(Number(blocked.headers['retry-after']) >= 1);

  // Different account from same IP still allowed
  const otherAcct = await auth.login(
    { userId: 'bob', password: 'wrong' },
    makeReq({ headers: { 'x-real-ip': '162.158.1.1', 'cf-connecting-ip': '203.0.113.50' } }),
  );
  assert.equal(otherAcct.code, 401);

  // Different IP for same account still allowed
  const otherIp = await auth.login(
    { userId: 'alice', password: 'wrong' },
    makeReq({ headers: { 'x-real-ip': '162.158.1.1', 'cf-connecting-ip': '203.0.113.51' } }),
  );
  assert.equal(otherIp.code, 401);
});

await test('RateLimit: per-IP blocks sprays across distinct usernames on all 4 endpoints', async () => {
  const web = makeMockWeb();
  const auth = makeAuth(web);
  const ip = '198.51.100.200';
  const reqOf = (n) => makeReq({
    headers: { 'x-real-ip': '172.64.0.1', 'cf-connecting-ip': ip, 'x-forwarded-for': `192.0.2.${n}` },
  });

  // login: 60 per IP
  for (let i = 0; i < DEFAULT_AUTH_RATE_LIMITS.login.perIp; i++) {
    assert.equal((await auth.login({ userId: `u${i}`, password: 'x' }, reqOf(i))).code, 401);
  }
  assert.equal((await auth.login({ userId: 'u_extra', password: 'x' }, reqOf(99))).code, 429);

  // forgotQuestion: 15 per IP
  for (let i = 0; i < DEFAULT_AUTH_RATE_LIMITS.forgotQuestion.perIp; i++) {
    assert.equal((await auth.forgotQuestion({ userId: `q${i}` }, reqOf(i))).code, 404);
  }
  assert.equal((await auth.forgotQuestion({ userId: 'q_extra' }, reqOf(99))).code, 429);

  // forgotReset: 10 per IP (short password spam must ALSO hit 429!)
  for (let i = 0; i < DEFAULT_AUTH_RATE_LIMITS.forgotReset.perIp; i++) {
    assert.equal((await auth.forgotReset({ userId: `r${i}`, answer: 'a', newPassword: '123' }, reqOf(i))).code, 400);
  }
  assert.equal((await auth.forgotReset({ userId: 'r_extra', answer: 'a', newPassword: '123' }, reqOf(99))).code, 429);

  // register: 5 per IP (short password spam must ALSO hit 429!)
  for (let i = 0; i < DEFAULT_AUTH_RATE_LIMITS.register.perIp; i++) {
    assert.equal((await auth.register({ userId: `n${i}`, password: '123', questionId: 1, answer: 'a' }, reqOf(i))).code, 400);
  }
  assert.equal((await auth.register({ userId: 'n_extra', password: '123', questionId: 1, answer: 'a' }, reqOf(99))).code, 429);
});

await test('RateLimit: per-(IP+account) limits on register (3), forgotQuestion (5), forgotReset (5)', async () => {
  const auth = makeAuth(makeMockWeb());
  const req = makeReq({ headers: { 'x-real-ip': '172.64.9.9', 'cf-connecting-ip': '203.0.113.88' } });

  for (let i = 0; i < 3; i++) {
    assert.equal((await auth.register({ userId: 'sameuser', password: '123', questionId: 1, answer: 'a' }, req)).code, 400);
  }
  assert.equal((await auth.register({ userId: 'sameuser', password: '123', questionId: 1, answer: 'a' }, req)).code, 429);

  for (let i = 0; i < 5; i++) {
    assert.equal((await auth.forgotQuestion({ userId: 'sameq' }, req)).code, 404);
  }
  assert.equal((await auth.forgotQuestion({ userId: 'sameq' }, req)).code, 429);

  for (let i = 0; i < 5; i++) {
    assert.equal((await auth.forgotReset({ userId: 'samer', answer: 'a', newPassword: '123' }, req)).code, 400);
  }
  assert.equal((await auth.forgotReset({ userId: 'samer', answer: 'a', newPassword: '123' }, req)).code, 429);
});

await test('RateLimit: forgotReset per-account across ALL IPs blocks 6th within 1h and unlocks after 1h', async () => {
  assert.equal(DEFAULT_AUTH_RATE_LIMITS.forgotReset.perAccount, 5);
  assert.equal(DEFAULT_AUTH_RATE_LIMITS.forgotReset.perAccountWindowMs, 60 * 60_000);

  const auth = makeAuth(makeMockWeb());
  for (let i = 0; i < 5; i++) {
    const r = await auth.forgotReset(
      { userId: i % 2 ? 'Victim' : 'victim', answer: 'a', newPassword: '123' },
      makeReq({ headers: { 'x-real-ip': '172.64.9.9', 'cf-connecting-ip': `203.0.113.${10 + i}` } }),
    );
    assert.equal(r.code, 400);
  }
  // 6th attempt from a brand-new IP must be 429
  const blocked = await auth.forgotReset(
    { userId: ' VICTIM ', answer: 'a', newPassword: '123' },
    makeReq({ headers: { 'x-real-ip': '172.64.9.9', 'cf-connecting-ip': '198.51.100.77' } }),
  );
  assert.equal(blocked.code, 429);
  assert.equal(blocked.body.error, 'rate_limited');
  assert.ok(Number(blocked.headers['retry-after']) >= 1);

  // Different account from that brand-new IP is unaffected
  const otherAcct = await auth.forgotReset(
    { userId: 'other_victim', answer: 'a', newPassword: '123' },
    makeReq({ headers: { 'x-real-ip': '172.64.9.9', 'cf-connecting-ip': '198.51.100.77' } }),
  );
  assert.equal(otherAcct.code, 400);

  // Verify exact 1-hour global window expiry with injected clock
  let now = 10_000_000;
  const lim = createAuthRateLimiter(null, () => now);
  for (let i = 0; i < 5; i++) {
    assert.equal(lim.check('forgotReset', `198.51.100.${i + 1}`, 'TargetUser').allowed, true);
  }
  now += 30 * 60_000; // 30m elapsed: still blocked for ~1800s (not 15m!)
  const midBlock = lim.check('forgotReset', '198.51.100.200', 'targetuser');
  assert.equal(midBlock.allowed, false);
  assert.equal(midBlock.retryAfterSec, 1800);

  now = 10_000_000 + 60 * 60_000 + 1; // past 1 hour: unlocked!
  assert.equal(lim.check('forgotReset', '198.51.100.200', 'targetuser').allowed, true);
});

await test('RateLimit: window expiry unlocks and blocked retries do not extend lockout; bucket cap holds', () => {
  let now = 1_000_000;
  const lim = createAuthRateLimiter({ forgotReset: { windowMs: 10_000, perIp: 4, perIpAccount: 2 } }, () => now, 10);

  assert.equal(lim.check('forgotReset', '1.1.1.1', 'bob').allowed, true);
  now += 1000;
  assert.equal(lim.check('forgotReset', '1.1.1.1', 'bob').allowed, true);
  // 3rd attempt blocked at t+1000; retry at t+5000 must still be blocked with remaining ~5s (not 10s!)
  now += 4000;
  const blocked = lim.check('forgotReset', '1.1.1.1', 'bob');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSec, 5);

  // At t=1_010_001, first attempt expired -> unlocked!
  now = 1_010_001;
  assert.equal(lim.check('forgotReset', '1.1.1.1', 'bob').allowed, true);

  // Bucket cap
  for (let i = 0; i < 50; i++) lim.check('login', `198.51.100.${i}`, `acct${i}`);
  assert.ok(lim.size() <= 10);
});

console.log(`\nALL ${passed} AUTH SECURITY TESTS PASSED`);
