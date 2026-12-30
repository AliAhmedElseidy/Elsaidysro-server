/**
 * Phase 31 — Open-World PK & Karma Persistence Adapter (SRO_WEB_GAME.dbo.WebCharPK)
 *
 * Clean-room persistence mirroring the WebCharJob sibling pattern.
 * Does NOT alter SRO_VT_SHARD._Char or _EditCharPK (preserves vSRO shard rows untouched).
 * Column semantics mirror authentic vSRO 1.188 _Char fields:
 *   DailyPK (0..255), TotalPK (0..32767), PKPenaltyPoint (>=0), PenaltyForfeit (>=0)
 */

export function createPkStore({ web = null, sql = null, log = () => {} } = {}) {
  let pool = web;
  let sqlMod = sql;
  let schemaReady = false;
  let schemaPromise = null;

  function bindWeb(newPool, newSql = null) {
    if (newPool) pool = newPool;
    if (newSql) sqlMod = newSql;
    schemaReady = false;
    schemaPromise = null;
  }

  async function ensureSchema() {
    if (schemaReady) return true;
    if (!pool || !sqlMod) return false;
    if (schemaPromise) return schemaPromise;
    schemaPromise = (async () => {
      try {
        await pool.request().query(`
          IF OBJECT_ID('dbo.WebCharPK', 'U') IS NULL
          BEGIN
            CREATE TABLE dbo.WebCharPK (
              CharID         int         NOT NULL CONSTRAINT PK_WebCharPK PRIMARY KEY,
              DailyPK        int         NOT NULL DEFAULT 0,
              TotalPK        int         NOT NULL DEFAULT 0,
              PKPenaltyPoint int         NOT NULL DEFAULT 0,
              PenaltyForfeit int         NOT NULL DEFAULT 0,
              DailyResetDay  varchar(10) NOT NULL,
              UpdatedAt      bigint      NOT NULL
            );
          END
        `);
        schemaReady = true;
        return true;
      } catch (e) {
        log(`pk_store: schema init warning: ${String(e?.message ?? e).slice(0, 140)}`);
        schemaPromise = null;
        return false;
      }
    })();
    return schemaPromise;
  }

  async function loadChar(charId) {
    const cid = Number(charId);
    if (!Number.isFinite(cid) || cid <= 0) return null;
    if (!(await ensureSchema())) return null;
    try {
      const r = await pool.request()
        .input('cid', sqlMod.Int, cid)
        .query(`
          SELECT DailyPK, TotalPK, PKPenaltyPoint, PenaltyForfeit, DailyResetDay
          FROM dbo.WebCharPK WHERE CharID = @cid
        `);
      const row = r.recordset?.[0];
      if (!row) return null;
      return {
        dailyPk: Math.max(0, Math.min(255, Number(row.DailyPK ?? 0))),
        totalPk: Math.max(0, Math.min(32767, Number(row.TotalPK ?? 0))),
        penaltyPoint: Math.max(0, Math.trunc(Number(row.PKPenaltyPoint ?? 0))),
        penaltyForfeit: Math.max(0, Math.trunc(Number(row.PenaltyForfeit ?? 0))),
        dailyResetDay: String(row.DailyResetDay ?? ''),
      };
    } catch (e) {
      log(`pk_store: load warning: ${String(e?.message ?? e).slice(0, 140)}`);
      return null;
    }
  }

  async function saveChar(charId, rec, updatedAt = Date.now()) {
    const cid = Number(charId);
    if (!Number.isFinite(cid) || cid <= 0 || !rec) return false;
    if (!(await ensureSchema())) return false;
    try {
      await pool.request()
        .input('cid', sqlMod.Int, cid)
        .input('daily', sqlMod.Int, Math.max(0, Math.min(255, Math.trunc(Number(rec.dailyPk ?? 0)))))
        .input('total', sqlMod.Int, Math.max(0, Math.min(32767, Math.trunc(Number(rec.totalPk ?? 0)))))
        .input('pen', sqlMod.Int, Math.max(0, Math.trunc(Number(rec.penaltyPoint ?? 0))))
        .input('forf', sqlMod.Int, Math.max(0, Math.trunc(Number(rec.penaltyForfeit ?? 0))))
        .input('day', sqlMod.VarChar(10), String(rec.dailyResetDay ?? '').slice(0, 10))
        .input('upd', sqlMod.BigInt, String(Math.trunc(Number(updatedAt))))
        .query(`
          MERGE dbo.WebCharPK AS t
          USING (SELECT @cid AS CharID) AS s ON t.CharID = s.CharID
          WHEN MATCHED THEN UPDATE SET
            DailyPK = @daily,
            TotalPK = @total,
            PKPenaltyPoint = @pen,
            PenaltyForfeit = @forf,
            DailyResetDay = @day,
            UpdatedAt = @upd
          WHEN NOT MATCHED THEN INSERT
            (CharID, DailyPK, TotalPK, PKPenaltyPoint, PenaltyForfeit, DailyResetDay, UpdatedAt)
            VALUES (@cid, @daily, @total, @pen, @forf, @day, @upd);
        `);
      return true;
    } catch (e) {
      log(`pk_store: save warning: ${String(e?.message ?? e).slice(0, 140)}`);
      return false;
    }
  }

  return { bindWeb, ensureSchema, loadChar, saveChar };
}
