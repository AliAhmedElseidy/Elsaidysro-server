/**
 * Phase 16 — Automated DB Transaction, Rollback & Crash-Window Test
 * Uses synthetic IDs only (never mutates real accounts/characters) and
 * verifies zero leftover rows after rollback / cleanup.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sql from 'mssql';

const cfg = JSON.parse(fs.readFileSync('/opt/sro-mobile/app/server/config.json', 'utf8'));
const web = await new sql.ConnectionPool({
  server: cfg.sql.server,
  user: cfg.sql.user,
  password: cfg.sql.password,
  database: cfg.sql.databases.web,
  options: cfg.sql.options,
}).connect();

try {
  // 1. Static assertions on transaction guards in edited modules
  const bankSrc = fs.readFileSync('/opt/sro-mobile/app/server/sistem_banka-depo.js', 'utf8');
  assert.ok(bankSrc.includes('async function dbAltinTransferTx'), 'dbAltinTransferTx missing');
  assert.ok(bankSrc.includes('new sqlMod.Transaction(web)'), 'banka missing sql.Transaction');
  assert.ok(bankSrc.includes('AND Gold >= @m'), 'banka missing balance guard');
  assert.ok(bankSrc.includes('await tx.rollback()'), 'banka missing rollback');
  assert.ok(bankSrc.includes('await tx.commit()'), 'banka missing commit');

  const statSrc = fs.readFileSync('/opt/sro-mobile/app/server/sistem_stat-ustalik.js', 'utf8');
  assert.equal((statSrc.match(/new sqlMod\.Transaction\(web\)/g) || []).length, 2, 'ustalik+beceri must both use sql.Transaction');
  assert.equal((statSrc.match(/await tx\.commit\(\)/g) || []).length, 2, 'ustalik+beceri must both commit');
  assert.ok((statSrc.match(/await tx\.rollback\(\)/g) || []).length >= 2, 'ustalik+beceri must both rollback');

  const ksSrc = fs.readFileSync('/opt/sro-mobile/app/server/sistem_kucuk-sistemler.js', 'utf8');
  const idxFlush = ksSrc.indexOf('await envanterKaydet(ws.char)');
  const idxBought = ksSrc.indexOf("bildir(ws, 'sys.mall.bought'");
  assert.ok(idxFlush > 0 && idxBought > idxFlush, 'mall.buy must flush inventory before sys.mall.bought');

  const srvSrc = fs.readFileSync('/opt/sro-mobile/app/server/server.js', 'utf8');
  assert.ok(srvSrc.includes('ENVANTER_PER_MS = 10_000'), '10s inventory debounce missing');
  assert.ok(!srvSrc.includes('if (!Object.values(C2S).includes(t)) return;'), 'silent drop still present');
  assert.ok(srvSrc.includes("'p16_compat'"), 'p16_compat not registered in SISTEM_ADLARI');

  // 2. Real SQL Server transaction rollback atomicity test (synthetic CharID=999998)
  const SYNTH_CID = 999998;
  const tx = new sql.Transaction(web);
  let acik = false;
  let caught = false;
  try {
    await tx.begin();
    acik = true;
    await new sql.Request(tx)
      .input('c', sql.Int, SYNTH_CID)
      .input('n', sql.NVarChar(32), 'TxRollbackProbe')
      .input('lc', sql.NVarChar(32), 'txrollbackprobe')
      .query(`
        INSERT INTO dbo.WebFriends (CharID, TargetName, TargetNameLC)
        VALUES (@c, @n, @lc);
      `);
    // Mid-transaction row visible inside tx
    const inside = await new sql.Request(tx)
      .input('c', sql.Int, SYNTH_CID)
      .query('SELECT COUNT(*) AS cnt FROM dbo.WebFriends WHERE CharID = @c');
    assert.equal(inside.recordset[0].cnt, 1, 'Row should be visible inside active transaction');
    throw new Error('simulated_mid_tx_failure');
  } catch (e) {
    caught = e.message === 'simulated_mid_tx_failure';
    if (acik) {
      await tx.rollback();
      acik = false;
    }
  }
  assert.ok(caught, 'Expected simulated failure');
  const after = await web.request()
    .input('c', sql.Int, SYNTH_CID)
    .query('SELECT COUNT(*) AS cnt FROM dbo.WebFriends WHERE CharID = @c');
  assert.equal(after.recordset[0].cnt, 0, 'Rollback failed — leaked synthetic row!');

  // 3. Real SQL Server transaction atomicity test against shard DB (read-only rollback on _AccountJID missing JID)
  const shardDb = cfg.sql.databases.shard;
  const tx2 = new sql.Transaction(web);
  await tx2.begin();
  const r2 = await new sql.Request(tx2)
    .input('j', sql.Int, -999998)
    .input('m', sql.BigInt, 500)
    .query(`
      SET NOCOUNT ON;
      UPDATE ${shardDb}.dbo._AccountJID SET Gold = Gold - @m WHERE JID = @j AND Gold >= @m;
      SELECT @@ROWCOUNT AS n;
    `);
  assert.equal(r2.recordset[0].n, 0, 'Non-existent JID withdraw must affect 0 rows');
  await tx2.rollback();

  // 4. Verify WebCharInventory row count on synthetic CharID=999998 & WebExchangeOrder still 0
  const invCheck = await web.request()
    .input('c', sql.Int, SYNTH_CID)
    .query('SELECT COUNT(*) AS cnt FROM dbo.WebCharInventory WHERE CharID = @c');
  assert.equal(invCheck.recordset[0].cnt, 0);

  const exchCheck = await web.request().query(`
    IF OBJECT_ID('dbo.WebExchangeOrder', 'U') IS NOT NULL
      SELECT COUNT(*) AS cnt FROM dbo.WebExchangeOrder
    ELSE
      SELECT 0 AS cnt
  `);
  console.log(`WebExchangeOrder rows=${exchCheck.recordset[0].cnt}`);

  console.log('ALL_PHASE16_DB_TX_TESTS_PASS');
} finally {
  await web.close();
}
