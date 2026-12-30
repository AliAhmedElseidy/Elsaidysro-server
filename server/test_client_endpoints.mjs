/**
 * Automated tests for Phase 10 endpoints (client_endpoints.js):
 *   1. GET /api/v1/public/health (healthy 200, degraded 503 on DB/WS down, no info leaks, HEAD, 405)
 *   2. GET /api/v1/channels (single real channel, live population, degraded state, HEAD, 405)
 *   3. POST /api/v1/client/crash (202 accept, 400 invalid JSON/schema, 413 >64KB, 415 non-JSON,
 *      405 wrong method, 429 rate limit, secret/token/password/email/JWT/account redaction,
 *      0600 file perms, bounded rotation)
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createClientEndpoints,
  CRASH_MAX_BYTES,
  redactSensitiveText,
} from './client_endpoints.js';

function sendHelper(res, code, body, type = 'application/json', extraHeaders = null) {
  const b = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(code, { 'content-type': type, ...(extraHeaders || {}) });
  res.end(b);
}

async function startTestServer(handler) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const handled = await handler.handle(req, res, url.pathname, sendHelper);
    if (!handled) sendHelper(res, 404, { error: 'not_found' });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  return { server, base: `http://127.0.0.1:${addr.port}` };
}

function makePool(connected, ok = true, delayMs = 0) {
  return {
    connected,
    request() {
      return {
        async query() {
          if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
          if (!ok) throw new Error('SECRET_DB_HOST=10.0.0.9 SA_PASS=hunter2');
          return { recordset: [{ ok: 1 }] };
        },
      };
    },
  };
}

async function req(base, p, { method = 'GET', headers = {}, body = undefined } = {}) {
  const r = await fetch(base + p, { method, headers, body });
  const text = await r.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  return { status: r.status, headers: r.headers, text, json };
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'elsaidy-p10-test-'));
try {
  // Unit test redaction
  const scrubbed = redactSensitiveText(
    'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abcdefghijklmno.pqrstuv password=MySuperSecret123 email=user@example.com sessionToken: "abc999xyz"'
  );
  assert.ok(!scrubbed.includes('eyJhbGci'), 'JWT leaked');
  assert.ok(!scrubbed.includes('MySuperSecret123'), 'password leaked');
  assert.ok(!scrubbed.includes('user@example.com'), 'email leaked');
  assert.ok(!scrubbed.includes('abc999xyz'), 'sessionToken leaked');

  let wsReady = true;
  let dbPool = makePool(true, true);
  let webPool = makePool(true, true);
  let pop = 3;
  let nowMs = 1_000_000;

  const mallFile = path.join(tmpDir, 'items.json');
  fs.writeFileSync(mallFile, JSON.stringify({
    _meta: { internal: 'SECRET_META' },
    items: {
      avatar_test: { id: 'avatar_test', name: 'Test Dress', type: 'avatar', slot: 'avatarDress', icon: null, visuals: { male: { icon: 'ico_m' } }, stackMax: 1, reqLevel: 1, _source: 'internal' },
      reverse_return_scroll: { id: 'reverse_return_scroll', name: 'Reverse Return Scroll', type: 'consumable', icon: 'ico_rev', stackMax: 50, reqLevel: 1, _source: 'internal' },
    },
    itemMall: {
      $comment: 'internal comment',
      tabs: [
        { name: 'Avatars', items: [{ itemId: 'avatar_test', jade: 800 }, { itemId: 'missing_item', jade: 10 }] },
        { name: 'Character', items: [{ itemId: 'reverse_return_scroll', jade: 20, qty: 10 }] },
      ],
    },
    premium: {
      $comment: 'internal prem comment',
      tiers: [{ tier: 'bronze', label: 'Bronze Premium', priceJade: 300, durationDays: 30, xpSpBonusPct: 10, borderColor: '#c87f43', nameColor: '#e09a5b', features: ['+10% XP'] }],
    },
  }));

  const ep = createClientEndpoints({
    logDir: tmpDir,
    dataDir: tmpDir,
    sqlEnabled: () => true,
    getShardPool: () => dbPool,
    getWebPool: () => webPool,
    isWsReady: () => wsReady,
    getPopulation: () => pop,
    healthCacheMs: 0,
    rateLimits: {
      perIp: { max: 3, windowMs: 60_000 },
      global: { max: 10, windowMs: 60_000 },
    },
    crashLogMaxBytes: 2500,
    crashLogRotations: 2,
    nowFn: () => nowMs,
  });

  const { server, base } = await startTestServer(ep);
  try {
    // 1. Health OK
    let r = await req(base, '/api/v1/public/health');
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { status: 'ok', checks: { ws: true, db: true } });
    assert.equal(r.headers.get('cache-control'), 'no-store');

    // Health HEAD & 405
    r = await req(base, '/api/v1/public/health', { method: 'HEAD' });
    assert.equal(r.status, 200);
    assert.equal(r.text, '');
    r = await req(base, '/api/v1/public/health', { method: 'POST' });
    assert.equal(r.status, 405);

    // Health degraded when DB fails — must NOT leak SQL error text
    dbPool = makePool(true, false);
    r = await req(base, '/api/v1/public/health');
    assert.equal(r.status, 503);
    assert.deepEqual(r.json, { status: 'degraded', checks: { ws: true, db: false } });
    assert.ok(!r.text.includes('hunter2') && !r.text.includes('10.0.0.9'));

    // Channels reflects degraded state honestly
    r = await req(base, '/api/v1/channels');
    assert.equal(r.status, 200);
    assert.equal(r.json.kanallar.length, 1);
    assert.equal(r.json.kanallar[0].ok, false);
    assert.equal(r.json.kanallar[0].canli, false);
    assert.equal(r.json.oneri, 0);

    // Restore healthy DB + check channels live population
    dbPool = makePool(true, true);
    pop = 7;
    r = await req(base, '/api/v1/channels');
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, {
      kanallar: [{
        id: 1,
        name: 'Channel 1',
        kind: 'normal',
        population: 7,
        ok: true,
        canli: true,
        full: false,
      }],
      oneri: 1,
    });
    r = await req(base, '/api/v1/channels', { method: 'HEAD' });
    assert.equal(r.status, 200);
    r = await req(base, '/api/v1/channels', { method: 'DELETE' });
    assert.equal(r.status, 405);

    // 2b. Public mall catalog (real items.json shape, no internal fields, mtime reload)
    r = await req(base, '/api/v1/public/mall?client=godot');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.json.tabs.length, 2);
    assert.deepEqual(r.json.tabs[0].items, [{ itemId: 'avatar_test', jade: 800, qty: 1 }]); // missing_item omitted
    assert.deepEqual(r.json.tabs[1].items, [{ itemId: 'reverse_return_scroll', jade: 20, qty: 10 }]);
    assert.equal(r.json.defs.avatar_test.name, 'Test Dress');
    assert.equal(r.json.premium.length, 1);
    assert.equal(r.json.premium[0].tier, 'bronze');
    assert.ok(!r.text.includes('SECRET_META') && !r.text.includes('$comment') && !r.text.includes('_source'));
    r = await req(base, '/api/v1/public/mall?client=godot', { method: 'HEAD' });
    assert.equal(r.status, 200);
    assert.equal(r.text, '');
    r = await req(base, '/api/v1/public/mall?client=godot', { method: 'POST' });
    assert.equal(r.status, 405);

    // Mtime reload check
    const updatedMall = JSON.parse(fs.readFileSync(mallFile, 'utf8'));
    updatedMall.itemMall.tabs[1].items[0].jade = 25;
    fs.writeFileSync(mallFile, JSON.stringify(updatedMall));
    const fut = new Date(Date.now() + 5000);
    fs.utimesSync(mallFile, fut, fut);
    r = await req(base, '/api/v1/public/mall?client=godot');
    assert.equal(r.status, 200);
    assert.equal(r.json.tabs[1].items[0].jade, 25);

    // WS down -> health 503
    wsReady = false;
    r = await req(base, '/api/v1/public/health');
    assert.equal(r.status, 503);
    assert.deepEqual(r.json, { status: 'degraded', checks: { ws: false, db: true } });
    wsReady = true;

    // 3. Crash endpoint validation
    r = await req(base, '/api/v1/client/crash', { method: 'GET' });
    assert.equal(r.status, 405);

    r = await req(base, '/api/v1/client/crash', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'not json',
    });
    assert.equal(r.status, 415);

    r = await req(base, '/api/v1/client/crash', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(r.status, 400);

    r = await req(base, '/api/v1/client/crash', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ hello: 'world' }),
    });
    assert.equal(r.status, 400);

    // Valid crash payload containing sensitive fields — must accept 202 and strip all secrets
    const validPayload = {
      build: 'elsaidy-s6-fullworld-1',
      platform: 'android',
      installId: '0123456789abcdef0123456789abcdef',
      account: 'PrivateAccountName',
      charName: 'PrivateHero',
      password: 'TopSecretPassword!',
      token: 'super-secret-access-token',
      sessionToken: 'super-secret-session-token',
      email: 'player@secret.org',
      scene: 'world',
      zone: 'jangan_province',
      x: 100.5,
      z: -42.25,
      reason: 'unclean_exit',
      lastCrumb: 'world ready jangan_province token=abc123def',
      exitKind: 'foreground',
      lowMemory: true,
      background: false,
      inGameCrash: true,
      rssMb: 912,
      availMb: 1024,
      device: { model: 'SM-Test', os: 'Android', osVersion: '14', ramMb: 6144 },
      gpu: { vendor: 'Qualcomm', renderer: 'Adreno', driver: '1.3', api: 'vulkan' },
      files: [
        { name: 'blackbox.log', size: 1234 },
        { name: 'session_store.json', size: 99 },
        { name: 'autologin.cfg', size: 55 },
      ],
      lines: [
        '2026-12-29T19:00:00 CRUMB START',
        '2026-12-29T19:01:00 Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abcdefghijklmno.pqrstuv',
        '2026-12-29T19:02:00 login password="InlinePassword99" user=bob@test.com',
      ],
    };

    // Note: rate limiter allows 3 per IP — the 415/400 requests above consumed 3 hits! Advance window.
    nowMs += 61_000;
    r = await req(base, '/api/v1/client/crash', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': 'Bearer REAL_HEADER_TOKEN_999',
        'cookie': 'sid=REAL_COOKIE_999',
      },
      body: JSON.stringify(validPayload),
    });
    assert.equal(r.status, 202);
    assert.equal(r.json.ok, true);
    assert.match(r.json.id, /^[0-9a-f]{12}$/);

    // Verify stored JSONL contents and 0600 permissions
    const crashPath = ep.crashFilePath;
    const mode = fs.statSync(crashPath).mode & 0o777;
    assert.equal(mode, 0o600, `expected 0600, got ${mode.toString(8)}`);
    const rawLog = fs.readFileSync(crashPath, 'utf8');
    for (const forbidden of [
      'PrivateAccountName',
      'PrivateHero',
      'TopSecretPassword!',
      'super-secret-access-token',
      'super-secret-session-token',
      'player@secret.org',
      'REAL_HEADER_TOKEN_999',
      'REAL_COOKIE_999',
      'eyJhbGci',
      'InlinePassword99',
      'bob@test.com',
      'abc123def',
      '0123456789abcdef0123456789abcdef',
      'session_store.json',
      'autologin.cfg',
    ]) {
      assert.ok(!rawLog.includes(forbidden), `Forbidden secret stored: ${forbidden}`);
    }
    const stored = JSON.parse(rawLog.trim());
    assert.equal(stored.id, r.json.id);
    assert.equal(stored.reason, 'unclean_exit');
    assert.equal(stored.files.length, 1);
    assert.equal(stored.files[0].name, 'blackbox.log');
    assert.match(stored.installIdHash, /^[0-9a-f]{16}$/);

    // Oversized >64KB payload -> 413
    const huge = JSON.stringify({
      reason: 'unclean_exit',
      lines: ['A'.repeat(CRASH_MAX_BYTES + 2048)],
    });
    r = await req(base, '/api/v1/client/crash', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: huge,
    });
    assert.equal(r.status, 413);
    assert.equal(r.json.error, 'payload_too_large');

    // Rate limit test (hit 3 was 413 above -> next hit in same window must be 429)
    r = await req(base, '/api/v1/client/crash', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'unclean_exit', lines: ['x'] }),
    });
    assert.equal(r.status, 202); // hit 3 of 3
    r = await req(base, '/api/v1/client/crash', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'unclean_exit', lines: ['y'] }),
    });
    assert.equal(r.status, 429);
    assert.ok(Number(r.headers.get('retry-after')) >= 1);

    // Log rotation test (small maxBytes=2500)
    nowMs += 61_000;
    for (let i = 0; i < 3; i++) {
      r = await req(base, '/api/v1/client/crash', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          reason: 'unclean_exit',
          lines: Array.from({ length: 15 }, (_, j) => `line-${i}-${j}-` + 'x'.repeat(80)),
        }),
      });
      assert.equal(r.status, 202);
    }
    assert.ok(fs.existsSync(crashPath + '.1'), 'Expected rotated .1 crash log');

    console.log('ALL_PHASE10_CLIENT_ENDPOINT_TESTS_PASS');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
