# Database Map

## Databases (SQL Server 2022)
1. **`SRO_VT_ACCOUNT`** — Account credentials & GM flags (`TB_User`).
2. **`SRO_VT_SHARD`** — Legacy vSRO character/world tables (`_Char`, `_CharSkill`, `_CharSkillMastery`, `_Inventory`, `_Items`, `_InventoryForAvatar`, `_AccountJID.Gold`, `_CharQuest`, `_RefLevel`, `_RefSkill`, `_RefObjCommon`).
3. **`SRO_WEB_GAME`** — `42` project tables & `42` stored procedures (auth/session, wallet/premium, bank, guild, party match, inventory backup/extras, friends/blocks/settings, unique kills, auction, exchange, gm/bug/feature logs).

## Owned SQL Files Imported
- `DATABASE/QUERY/01_web_veritabani.sql` through `08_gm_yetki_ornekleri.sql`
- `server/sistem_lonca_sema.sql`
- **Excluded:** `DATABASE/03_SRO_WEB_GAME.bak`, `backups/SRO_VT_ACCOUNT.bak`, `backups/SRO_VT_SHARD.bak` (NEVER uploaded to Git).

## Transaction Hardening (Phase 16)
- `sistem_banka-depo.js` (`dbAltinTransferTx`): `_AccountJID.Gold` (`WHERE Gold >= @m`) + `_Char.RemainGold` in one `sql.Transaction`.
- `sistem_stat-ustalik.js`: `ustalik()` & `beceri()` wrapped in `sql.Transaction`.
- `sistem_kucuk-sistemler.js`: `mallAl()` awaits `envanterKaydet()` before emitting `sys.mall.bought`.

## Tests & Results
- `server/test_p16_db_tx.mjs`: live SQL rollback tests PASS (`0` leaked rows, `WebExchangeOrder rows=0`).
- `iBallo` (`CharID=3`) Lv 80 Wiz/Cleric commit & rollback script verified (`Elsaidy` unchanged).

## Not Yet Verified / Open
- `_InventoryForAvatar` migration remains pending isolated staging test (avatars currently fall back safely to `WebCharInventory`).
- Full multi-party SQL tx for `sistem_ticaret.js` and persistent `lockedGold` escrow for `sistem_borsa.js` are planned (see `docs/reports/PHASE18_PLATFORM_ARCHITECTURE/06_DATABASE_OWNERSHIP_MATRIX.md`).

## Next Engineering Decision
Introduce numbered additive migrations (`sql/migrations/001_*.sql`) + `dbo.WebSchemaVersion` starting in `M3`/`M4` (`WebEventLog`, `WebCharChest`, `WebDailyLogin`).
