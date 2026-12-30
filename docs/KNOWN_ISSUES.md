# Known Issues

## Active / Open
1. **Real-device `SM-A165F` acceptance pending:** Phase 16 (`20.6 KB` PCK, `move.json` water/ice parity, `pvp.cape`, `inv.*`, `friend/block`, `rank.list`), `v8` background-pause crash fix, and `iBallo` Lv 80 Wizard/Cleric casting have NOT yet been tested on the physical device.
2. **WS rate limiting observe-only:** `server.js` `hizSiniri` defaults to `GOZLEM` because `server/data/sunucu-ayarlari.json` has no `hizSiniri` thresholds yet.
3. **`44` deferred `PROTO=10` WS messages:** Logged at `server.js:3395` (`Job/Caravan` `15`, `Market v2` `8`, `Events/CTF` `4`, `Auto-Walk/Trace` `4`, `Avatar/Devil/Hwan` `5`, `Loadouts` `3`, `unique.goActivity`, `guildboss.join`, `silk.redeem`).
4. **3 missing auth REST routes (`404`):** `/api/v1/auth/captcha`, `/forgot/email`, `/password/request` (SMTP not configured).
5. **RAM escrow & avatar fallback:** `sistem_borsa.js` uses RAM escrow (`WebExchangeOrder rows=0`); `kalicilik.js` writes avatars to `WebCharInventory` pending `_InventoryForAvatar` staging migration.
6. **VPS disk headroom:** `/dev/sda1` is `95%` used (`12G` free). Off-VPS encrypted backups and pruning old staging builds (`~4.2 GB`) are recommended.
7. **GitHub Releases API absent on VPS:** `gh` CLI and `GITHUB_TOKEN` are not configured, so APK binary uploads to GitHub Releases and GitHub Actions Secrets setup must be completed by the repo owner.
8. **`iBallo` Cleric weapon:** Active Cleric skills require equipping a Cleric Rod (`eu_staff`) in-game (starter inventory holds `ITEM_EU_TSTAFF_01_A` only; no items were granted).
9. **Design gap noted in bootstrap `PROJECT_STATUS.md`:** `server/sistem_npc-yasam.js` load path needs explicit check before `M2` loader migration.

## Resolved Recently (Phase 16–17)
- `pvp.cape.*`, `inv.{autostack,sell,drop}`, `shop.info`, `friend/block`, `rank.list`, `p16_compat` filename mismatch (`'p16-compat'` → `'p16_compat'`), `mall.buy` 10s crash window, `move.json` ice filtering, Nginx `changelog/index.json` `immutable` bug.
