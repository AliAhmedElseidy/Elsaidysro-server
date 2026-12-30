/**
 * Phase 10/11 — Missing Android v7 REST endpoints:
 *   1. GET  /api/v1/public/health
 *   2. GET  /api/v1/channels
 *   3. POST /api/v1/client/crash
 *   4. GET  /api/v1/public/mall
 *
 * Security & privacy guarantees:
 *   - No internal hostnames, DB names, credentials, PIDs, paths, or account data returned.
 *   - /api/v1/client/crash enforces strict JSON Content-Type, 64 KB byte cap (413),
 *     schema/type validation (400), per-IP + global sliding-window rate limits (429),
 *     explicit field allowlisting, recursive secret/token/password/email redaction,
 *     0600 file permissions, and bounded JSONL log rotation (10 MB x 4 max).
 *   - /api/v1/public/health checks real runtime state (WS listener + cached SQL ping).
 *   - /api/v1/channels reports only the real single hosted channel and live population.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { extractClientIp } from './routes_auth.js';

export const CRASH_MAX_BYTES = 64 * 1024;
export const CRASH_MAX_LINES = 80;
export const CRASH_MAX_LINE_LEN = 320;
export const CRASH_MAX_FILES = 40;
export const CRASH_MAX_ANDROID_EXIT = 10;
export const CRASH_LOG_MAX_BYTES = 10 * 1024 * 1024;
export const CRASH_LOG_ROTATIONS = 3;

export const DEFAULT_CRASH_RATE_LIMITS = Object.freeze({
  perIp: { max: 20, windowMs: 15 * 60_000 },
  global: { max: 120, windowMs: 15 * 60_000 },
});

const SENSITIVE_KEY_RE = /^(?:password|passwd|pwd|pass|token|sessiontoken|accesstoken|refreshtoken|resumetoken|authorization|cookie|set-cookie|secret|answer|securityanswer|apikey|api_key|email|account|charname|char_name|user|userid|username|ip|clientip|session|autologin|jwt|credential|credentials|privatekey|private_key)$/i;
const SENSITIVE_FILENAME_RE = /(?:session|token|autologin|secret|passw|pwd|cookie|auth|cred|key|email)/i;
const INSTALL_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

const BEARER_RE = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\b/g;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const KV_SECRET_RE = /((?:password|passwd|pwd|pass|token|session(?:_?token)?|access(?:_?token)?|refresh(?:_?token)?|resume(?:_?token)?|secret|api[-_]?key|authorization|cookie|security[-_]?answer|answer)\s*(?:["']?\s*[:=]\s*["']?))([^\s"',;}\]]+)/gi;
const CONTROL_RE = /[\x00-\x1f\x7f]+/g;

export function redactSensitiveText(value, maxLen = CRASH_MAX_LINE_LEN) {
  if (typeof value !== 'string') return '';
  let s = value.replace(CONTROL_RE, ' ');
  s = s.replace(BEARER_RE, '$1 [REDACTED]');
  s = s.replace(JWT_RE, '[REDACTED_JWT]');
  s = s.replace(KV_SECRET_RE, '$1[REDACTED]');
  s = s.replace(EMAIL_RE, '[REDACTED_EMAIL]');
  s = s.trim();
  if (s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function cleanNum(v, min = -1e15, max = 1e15) {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  if (v < min || v > max) return null;
  return v;
}

function cleanBool(v) {
  return typeof v === 'boolean' ? v : null;
}

function cleanShortStr(v, maxLen = 128) {
  if (typeof v !== 'string') return null;
  const s = redactSensitiveText(v, maxLen);
  return s === '' ? null : s;
}

function cleanUnknownBounded(v, depth = 0) {
  if (depth > 3) return null;
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') return redactSensitiveText(v, 200);
  if (Array.isArray(v)) {
    return v.slice(0, 10).map((item) => cleanUnknownBounded(item, depth + 1));
  }
  if (isPlainObject(v)) {
    const out = {};
    let count = 0;
    for (const [k, val] of Object.entries(v)) {
      if (count >= 20) break;
      if (SENSITIVE_KEY_RE.test(k)) continue;
      const safeKey = redactSensitiveText(k, 48);
      if (!safeKey) continue;
      out[safeKey] = cleanUnknownBounded(val, depth + 1);
      count++;
    }
    return out;
  }
  return null;
}

export function validateCrashPayload(raw) {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'invalid_payload' };
  }
  const hasCore =
    typeof raw.reason === 'string' ||
    typeof raw.scene === 'string' ||
    typeof raw.lastCrumb === 'string' ||
    typeof raw.build === 'string';
  if (!hasCore) {
    return { ok: false, error: 'invalid_payload' };
  }
  if (raw.lines !== undefined && !Array.isArray(raw.lines)) {
    return { ok: false, error: 'invalid_payload' };
  }
  if (raw.files !== undefined && !Array.isArray(raw.files)) {
    return { ok: false, error: 'invalid_payload' };
  }
  if (raw.androidExit !== undefined && !Array.isArray(raw.androidExit)) {
    return { ok: false, error: 'invalid_payload' };
  }
  for (const key of ['device', 'gpu', 'mem', 'watchdog']) {
    if (raw[key] !== undefined && raw[key] !== null && !isPlainObject(raw[key])) {
      return { ok: false, error: 'invalid_payload' };
    }
  }
  if (raw.lines && raw.lines.some((ln) => typeof ln !== 'string')) {
    return { ok: false, error: 'invalid_payload' };
  }
  return { ok: true };
}

export function sanitizeCrashPayload(raw, reportId = null) {
  const out = {
    id: reportId || crypto.randomBytes(6).toString('hex'),
    receivedAt: new Date().toISOString(),
  };

  const strFields = [
    ['build', 64],
    ['app', 80],
    ['buildFrom', 32],
    ['platform', 32],
    ['scene', 64],
    ['zone', 80],
    ['reason', 96],
    ['lastCrumb', 200],
    ['exitKind', 48],
    ['safeReset', 200],
  ];
  for (const [key, maxLen] of strFields) {
    const val = cleanShortStr(raw[key], maxLen);
    if (val !== null) out[key] = val;
  }

  if (typeof raw.installId === 'string' && INSTALL_ID_RE.test(raw.installId.trim())) {
    out.installIdHash = crypto
      .createHash('sha256')
      .update(raw.installId.trim())
      .digest('hex')
      .slice(0, 16);
  }

  for (const key of ['x', 'z', 'startedAt', 'lastSeenAt', 'pauses', 'memPeakMb', 'rssMb', 'availMb', 'totalMb', 'peakMb']) {
    const val = cleanNum(raw[key]);
    if (val !== null) out[key] = val;
  }
  for (const key of ['lowMemory', 'background', 'inGameCrash', 'memFromReport', 'planned']) {
    const val = cleanBool(raw[key]);
    if (val !== null) out[key] = val;
  }

  if (isPlainObject(raw.device)) {
    const dev = {};
    for (const [k, maxLen] of [['model', 80], ['os', 40], ['osVersion', 40]]) {
      const v = cleanShortStr(raw.device[k], maxLen);
      if (v !== null) dev[k] = v;
    }
    const ram = cleanNum(raw.device.ramMb, -1, 1_048_576);
    if (ram !== null) dev.ramMb = ram;
    if (Object.keys(dev).length > 0) out.device = dev;
  }

  if (isPlainObject(raw.gpu)) {
    const gpu = {};
    for (const [k, maxLen] of [['vendor', 80], ['renderer', 120], ['driver', 80], ['api', 24]]) {
      const v = cleanShortStr(raw.gpu[k], maxLen);
      if (v !== null) gpu[k] = v;
    }
    if (Object.keys(gpu).length > 0) out.gpu = gpu;
  }

  if (isPlainObject(raw.mem)) {
    const mem = {};
    for (const k of ['rssMb', 'availMb', 'totalMb', 'peakMb', 'at']) {
      const v = cleanNum(raw.mem[k]);
      if (v !== null) mem[k] = v;
    }
    const mr = cleanBool(raw.mem.memFromReport);
    if (mr !== null) mem.memFromReport = mr;
    if (Object.keys(mem).length > 0) out.mem = mem;
  }

  if (isPlainObject(raw.watchdog)) {
    const wd = {};
    const wr = cleanShortStr(raw.watchdog.reason, 64);
    const wt = cleanShortStr(raw.watchdog.text, 160);
    const wa = cleanNum(raw.watchdog.afterResumeMs, 0, 86_400_000);
    if (wr !== null) wd.reason = wr;
    if (wt !== null) wd.text = wt;
    if (wa !== null) wd.afterResumeMs = wa;
    if (Object.keys(wd).length > 0) out.watchdog = wd;
  }

  if (Array.isArray(raw.lines)) {
    out.lines = raw.lines
      .slice(-CRASH_MAX_LINES)
      .map((ln) => redactSensitiveText(ln, CRASH_MAX_LINE_LEN));
  }

  if (Array.isArray(raw.files)) {
    const safeFiles = [];
    for (const item of raw.files) {
      if (safeFiles.length >= CRASH_MAX_FILES) break;
      if (!isPlainObject(item) || typeof item.name !== 'string') continue;
      if (SENSITIVE_FILENAME_RE.test(item.name)) continue;
      const safeName = redactSensitiveText(item.name, 96);
      if (!safeName) continue;
      const sz = cleanNum(item.size, -1, 100 * 1024 * 1024 * 1024);
      safeFiles.push({ name: safeName, size: sz !== null ? sz : -1 });
    }
    if (safeFiles.length > 0) out.files = safeFiles;
  }

  if (Array.isArray(raw.androidExit)) {
    out.androidExit = raw.androidExit
      .slice(0, CRASH_MAX_ANDROID_EXIT)
      .map((entry) => cleanUnknownBounded(entry, 0));
  }

  return out;
}

export function readJsonWithLimit(req, maxBytes = CRASH_MAX_BYTES) {
  return new Promise((resolve) => {
    const chunks = [];
    let total = 0;
    let done = false;

    const finish = (result) => {
      if (done) return;
      done = true;
      resolve(result);
    };

    const contentLength = Number(req.headers?.['content-length']);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      req.resume();
      return finish({ ok: false, status: 413, error: 'payload_too_large' });
    }

    req.on('data', (chunk) => {
      if (done) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        chunks.length = 0;
        finish({ ok: false, status: 413, error: 'payload_too_large' });
        return;
      }
      chunks.push(buf);
    });

    req.on('error', () => finish({ ok: false, status: 400, error: 'invalid_body' }));

    req.on('end', () => {
      if (done) return;
      const rawText = Buffer.concat(chunks).toString('utf8');
      if (!rawText.trim()) {
        return finish({ ok: false, status: 400, error: 'invalid_json' });
      }
      try {
        const parsed = JSON.parse(rawText);
        return finish({ ok: true, value: parsed });
      } catch {
        return finish({ ok: false, status: 400, error: 'invalid_json' });
      }
    });
  });
}

function createCrashRateLimiter(overrides = null, nowFn = () => Date.now(), maxBuckets = 5_000) {
  const limits = {
    perIp: { ...DEFAULT_CRASH_RATE_LIMITS.perIp, ...(overrides?.perIp || {}) },
    global: { ...DEFAULT_CRASH_RATE_LIMITS.global, ...(overrides?.global || {}) },
  };
  const perIpBuckets = new Map();
  let globalHits = [];

  function pruneWindow(arr, cutoff) {
    let i = 0;
    while (i < arr.length && arr[i] <= cutoff) i++;
    if (i > 0) arr.splice(0, i);
  }

  return function check(ip) {
    const now = nowFn();
    pruneWindow(globalHits, now - limits.global.windowMs);
    if (globalHits.length >= limits.global.max) {
      const retrySec = Math.max(1, Math.ceil((globalHits[0] + limits.global.windowMs - now) / 1000));
      return { ok: false, retryAfterSec: retrySec };
    }

    const key = String(ip || 'unknown');
    let hits = perIpBuckets.get(key);
    if (hits) {
      pruneWindow(hits, now - limits.perIp.windowMs);
      if (hits.length === 0) {
        perIpBuckets.delete(key);
        hits = undefined;
      }
    }
    if (hits && hits.length >= limits.perIp.max) {
      const retrySec = Math.max(1, Math.ceil((hits[0] + limits.perIp.windowMs - now) / 1000));
      return { ok: false, retryAfterSec: retrySec };
    }

    if (!hits) {
      if (perIpBuckets.size >= maxBuckets) {
        const oldestKey = perIpBuckets.keys().next().value;
        if (oldestKey !== undefined) perIpBuckets.delete(oldestKey);
      }
      hits = [];
      perIpBuckets.set(key, hits);
    }
    hits.push(now);
    globalHits.push(now);
    return { ok: true, retryAfterSec: 0 };
  };
}

function appendCrashRecord(filePath, record, { maxBytes = CRASH_LOG_MAX_BYTES, rotations = CRASH_LOG_ROTATIONS } = {}) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const line = JSON.stringify(record) + '\n';
  const lineBytes = Buffer.byteLength(line, 'utf8');

  try {
    const st = fs.statSync(filePath);
    if (st.size + lineBytes > maxBytes) {
      for (let i = rotations; i >= 1; i--) {
        const src = i === 1 ? filePath : `${filePath}.${i - 1}`;
        const dst = `${filePath}.${i}`;
        if (fs.existsSync(src)) {
          fs.renameSync(src, dst);
        }
      }
    }
  } catch (e) {
    if (e?.code !== 'ENOENT') throw e;
  }

  const fd = fs.openSync(filePath, 'a', 0o600);
  try {
    fs.writeSync(fd, line, null, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
  try { fs.chmodSync(filePath, 0o600); } catch { /* ignore if unsupported */ }
}

async function pingPool(poolObj, timeoutMs = 1500) {
  if (!poolObj || !poolObj.connected) return false;
  let timer = null;
  try {
    const q = poolObj.request().query('SELECT 1 AS ok');
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('db_ping_timeout')), timeoutMs);
    });
    const res = await Promise.race([q, timeout]);
    return Boolean(res && (!res.recordset || res.recordset.length >= 1));
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function buildMallCatalogFromItemsDoc(doc) {
  if (!isPlainObject(doc) || !isPlainObject(doc.itemMall) || !Array.isArray(doc.itemMall.tabs)) {
    return null;
  }
  const itemsRaw = doc.items;
  const itemsMap = isPlainObject(itemsRaw)
    ? itemsRaw
    : (Array.isArray(itemsRaw)
        ? Object.fromEntries(itemsRaw.filter((x) => isPlainObject(x) && typeof x.id === 'string').map((x) => [x.id, x]))
        : {});

  const tabs = [];
  const defs = {};
  for (const tab of doc.itemMall.tabs) {
    if (!isPlainObject(tab) || typeof tab.name !== 'string') continue;
    const items = [];
    for (const entry of Array.isArray(tab.items) ? tab.items : []) {
      if (!isPlainObject(entry) || typeof entry.itemId !== 'string') continue;
      const itemId = entry.itemId;
      const def = itemsMap[itemId];
      const jade = Number(entry.jade);
      if (!def || !Number.isFinite(jade) || jade < 0) continue;
      const rawQty = Number(entry.qty);
      const qty = Number.isFinite(rawQty) && rawQty >= 1 ? Math.floor(rawQty) : 1;
      items.push({ itemId, jade: Math.floor(jade), qty });
      if (!defs[itemId]) {
        defs[itemId] = {
          id: itemId,
          name: typeof def.name === 'string' ? def.name : itemId,
          type: typeof def.type === 'string' ? def.type : 'consumable',
          slot: typeof def.slot === 'string' ? def.slot : null,
          icon: typeof def.icon === 'string' ? def.icon : null,
          visuals: isPlainObject(def.visuals) ? def.visuals : null,
          stackMax: Number.isFinite(Number(def.stackMax)) && Number(def.stackMax) >= 1 ? Math.floor(Number(def.stackMax)) : 1,
          reqLevel: Number.isFinite(Number(def.reqLevel)) && Number(def.reqLevel) >= 1 ? Math.floor(Number(def.reqLevel)) : 1,
          desc: typeof def.desc === 'string' ? def.desc : null,
        };
      }
    }
    tabs.push({ name: tab.name, items });
  }

  const premium = Array.isArray(doc.premium?.tiers)
    ? doc.premium.tiers
        .filter((t) => isPlainObject(t) && typeof t.tier === 'string')
        .map((t) => ({
          tier: t.tier,
          label: typeof t.label === 'string' ? t.label : t.tier,
          priceJade: Number.isFinite(Number(t.priceJade)) ? Math.floor(Number(t.priceJade)) : 0,
          durationDays: Number.isFinite(Number(t.durationDays)) ? Math.floor(Number(t.durationDays)) : 0,
          xpSpBonusPct: Number.isFinite(Number(t.xpSpBonusPct)) ? Number(t.xpSpBonusPct) : 0,
          borderColor: typeof t.borderColor === 'string' ? t.borderColor : null,
          nameColor: typeof t.nameColor === 'string' ? t.nameColor : null,
          features: Array.isArray(t.features) ? t.features.filter((f) => typeof f === 'string') : [],
        }))
    : [];

  return { tabs, defs, premium };
}

export function createClientEndpoints({
  logDir,
  dataDir = null,
  mallItemsFile = 'items.json',
  crashFileName = 'client-crashes.jsonl',
  sqlEnabled = () => false,
  getShardPool = () => null,
  getWebPool = () => null,
  isWsReady = () => false,
  getPopulation = () => 0,
  channelName = 'Channel 1',
  healthCacheMs = 5_000,
  pingTimeoutMs = 1_500,
  rateLimits = null,
  crashLogMaxBytes = CRASH_LOG_MAX_BYTES,
  crashLogRotations = CRASH_LOG_ROTATIONS,
  nowFn = () => Date.now(),
  log = () => {},
} = {}) {
  if (!logDir) throw new Error('logDir is required');
  const crashFilePath = path.join(logDir, crashFileName);
  const checkCrashRate = createCrashRateLimiter(rateLimits, nowFn);

  let healthCache = { at: 0, value: null };
  let healthInFlight = null;
  let mallCache = { mtimeMs: -1, size: -1, value: null };
  const mallItemsPath = dataDir ? path.join(dataDir, mallItemsFile) : null;

  function loadMallCatalog() {
    if (!mallItemsPath) return null;
    try {
      const st = fs.statSync(mallItemsPath);
      if (mallCache.value && mallCache.mtimeMs === st.mtimeMs && mallCache.size === st.size) {
        return mallCache.value;
      }
      const doc = JSON.parse(fs.readFileSync(mallItemsPath, 'utf8'));
      const catalog = buildMallCatalogFromItemsDoc(doc);
      if (!catalog) return null;
      mallCache = { mtimeMs: st.mtimeMs, size: st.size, value: catalog };
      return catalog;
    } catch {
      return null;
    }
  }

  async function computeHealth() {
    const wsOk = Boolean(isWsReady());
    const useSql = Boolean(sqlEnabled());
    let dbOk = true;

    if (useSql) {
      const shardPool = getShardPool();
      const webPool = getWebPool();
      if (!shardPool?.connected || !webPool?.connected) {
        dbOk = false;
      } else {
        const [sOk, wOk] = await Promise.all([
          pingPool(shardPool, pingTimeoutMs),
          pingPool(webPool, pingTimeoutMs),
        ]);
        dbOk = sOk && wOk;
      }
    }

    const ok = wsOk && dbOk;
    return {
      ok,
      checks: {
        ws: wsOk,
        db: dbOk,
      },
    };
  }

  async function getHealthSnapshot() {
    const now = nowFn();
    const useSql = Boolean(sqlEnabled());
    // Never mask an immediately disconnected pool or stopped WS listener behind cache.
    const quickDisconnected = !isWsReady() || (useSql && (!getShardPool()?.connected || !getWebPool()?.connected));
    if (!quickDisconnected && healthCache.value && now - healthCache.at < healthCacheMs) {
      return healthCache.value;
    }
    if (!healthInFlight) {
      healthInFlight = computeHealth()
        .then((val) => {
          healthCache = { at: nowFn(), value: val };
          return val;
        })
        .finally(() => {
          healthInFlight = null;
        });
    }
    return healthInFlight;
  }

  function sendJsonOrHead(req, res, send, code, body, extraHeaders = null) {
    const headers = { 'cache-control': 'no-store', ...(extraHeaders || {}) };
    if (req.method === 'HEAD') {
      res.writeHead(code, {
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET,HEAD,POST,DELETE,OPTIONS',
        ...headers,
      });
      res.end();
      return true;
    }
    send(res, code, body, 'application/json', headers);
    return true;
  }

  async function handle(req, res, pathname, send) {
    if (pathname === '/api/v1/public/health') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        send(res, 405, { error: 'method_not_allowed' }, 'application/json', { 'cache-control': 'no-store', allow: 'GET, HEAD' });
        return true;
      }
      const snap = await getHealthSnapshot();
      const code = snap.ok ? 200 : 503;
      const payload = {
        status: snap.ok ? 'ok' : 'degraded',
        checks: snap.checks,
      };
      return sendJsonOrHead(req, res, send, code, payload);
    }

    if (pathname === '/api/v1/public/mall') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        send(res, 405, { error: 'method_not_allowed' }, 'application/json', { 'cache-control': 'no-store', allow: 'GET, HEAD' });
        return true;
      }
      const catalog = loadMallCatalog();
      if (!catalog) {
        send(res, 503, { error: 'mall_catalog_unavailable' }, 'application/json', { 'cache-control': 'no-store' });
        return true;
      }
      return sendJsonOrHead(req, res, send, 200, catalog);
    }

    if (pathname === '/api/v1/channels') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        send(res, 405, { error: 'method_not_allowed' }, 'application/json', { 'cache-control': 'no-store', allow: 'GET, HEAD' });
        return true;
      }
      const snap = await getHealthSnapshot();
      const rawPop = Number(getPopulation());
      const population = Number.isFinite(rawPop) && rawPop >= 0 ? Math.floor(rawPop) : 0;
      const chOk = Boolean(snap.ok);
      const payload = {
        kanallar: [
          {
            id: 1,
            name: channelName,
            kind: 'normal',
            population,
            ok: chOk,
            canli: chOk,
            full: false,
          },
        ],
        oneri: chOk ? 1 : 0,
      };
      return sendJsonOrHead(req, res, send, 200, payload);
    }

    if (pathname === '/api/v1/client/crash') {
      if (req.method !== 'POST') {
        send(res, 405, { error: 'method_not_allowed' }, 'application/json', { 'cache-control': 'no-store', allow: 'POST' });
        return true;
      }
      const ip = extractClientIp(req);
      const rl = checkCrashRate(ip);
      if (!rl.ok) {
        send(res, 429, { error: 'rate_limited' }, 'application/json', {
          'cache-control': 'no-store',
          'retry-after': String(rl.retryAfterSec),
        });
        return true;
      }

      const ct = String(req.headers?.['content-type'] || '').toLowerCase();
      if (!ct.includes('application/json')) {
        req.resume();
        send(res, 415, { error: 'unsupported_media_type' }, 'application/json', { 'cache-control': 'no-store' });
        return true;
      }

      const parsed = await readJsonWithLimit(req, CRASH_MAX_BYTES);
      if (!parsed.ok) {
        if (parsed.status === 413) {
          res.on('finish', () => { try { req.destroy(); } catch { /* ignore */ } });
        }
        send(res, parsed.status, { error: parsed.error }, 'application/json', { 'cache-control': 'no-store' });
        return true;
      }

      const valid = validateCrashPayload(parsed.value);
      if (!valid.ok) {
        send(res, 400, { error: valid.error }, 'application/json', { 'cache-control': 'no-store' });
        return true;
      }

      const record = sanitizeCrashPayload(parsed.value);
      try {
        appendCrashRecord(crashFilePath, record, {
          maxBytes: crashLogMaxBytes,
          rotations: crashLogRotations,
        });
        log(`[client-crash] recorded id=${record.id} reason=${record.reason || 'unknown'} scene=${record.scene || 'unknown'} lines=${record.lines?.length ?? 0}`);
      } catch (e) {
        log(`[client-crash] write failed: ${String(e?.code || e?.message || 'io_error').slice(0, 64)}`);
        send(res, 500, { error: 'storage_unavailable' }, 'application/json', { 'cache-control': 'no-store' });
        return true;
      }

      send(res, 202, { ok: true, id: record.id }, 'application/json', { 'cache-control': 'no-store' });
      return true;
    }

    return false;
  }

  return { handle, crashFilePath, getHealthSnapshot };
}
