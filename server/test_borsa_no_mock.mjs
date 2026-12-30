/**
 * Security test verifying sistem_borsa.js blocks exch.mockDeposit / exch.mockWithdraw
 * even for GM accounts unless JOBSRO_ALLOW_MOCK_EXCHANGE=1 is explicitly enabled.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('./sistem_borsa.js', import.meta.url), 'utf8');
assert.ok(src.includes("process.env.JOBSRO_ALLOW_MOCK_EXCHANGE === '1'"), 'mock exchange guard missing');
assert.ok(src.includes('dbo.WebExchangeOrder'), 'real SQL WebExchangeOrder missing');
assert.ok(src.includes('dbo.WebExchangeTrade'), 'real SQL WebExchangeTrade missing');
assert.ok(src.includes('dbo.WebWallet'), 'real SQL WebWallet missing');
assert.ok(src.includes('dbo.WebStake'), 'real SQL WebStake missing');

// Verify default production env does NOT set JOBSRO_ALLOW_MOCK_EXCHANGE=1
delete process.env.JOBSRO_ALLOW_MOCK_EXCHANGE;
const { kur } = await import('./sistem_borsa.js');
const frames = [];
const mod = kur({
  frame: (_ws, t, d) => frames.push({ t, d }),
  log: () => {},
  web: null,
  sql: null,
});
const gmWs = { isAuthed: true, entityId: 1, zoneId: 'jangan_province', user: { JID: 1, sec_primary: 1, sec_content: 1 }, char: { id: 1, name: 'GM' } };
assert.equal(mod.mesaj(gmWs, 'exch.mockDeposit', { jadeUnits: 5000 }), true);
await new Promise((r) => setTimeout(r, 30));
assert.ok(frames.some((f) => f.t === 'err' && f.d.code === 'ERR_AUTH'), 'mockDeposit MUST reject with ERR_AUTH on prod');
frames.length = 0;
assert.equal(mod.mesaj(gmWs, 'exch.mockWithdraw', { jadeUnits: 100 }), true);
await new Promise((r) => setTimeout(r, 30));
assert.ok(frames.some((f) => f.t === 'err' && f.d.code === 'ERR_AUTH'), 'mockWithdraw MUST reject with ERR_AUTH on prod');

console.log('ALL_BORSA_NO_MOCK_SECURITY_TESTS_PASS');
process.exit(0);
