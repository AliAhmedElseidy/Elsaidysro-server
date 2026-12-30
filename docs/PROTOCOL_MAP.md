# Protocol Map (`PROTO=10`)

## Wire Format
- Transport: `JSON` over `wss://hag.elsaidy.org/ws` (`PROTO=10`) + HTTPS REST `/api/v1/*`.
- Authoritative schemas: `server/data/schemas.json` (`196` entries: `102` `c2s`, `89` `s2c`, `5` other, `13` rate classes) & `server/protocol.js`.
- **Zero Joymax binary opcodes** are used on the wire.

## Coverage Summary
- **Matched baseline WS messages:** `83` (`LIVE`)
- **Added in Phase 16:** `23` of `67` unmatched (`+ unique.status.close`) — `pvp.cape.{on,off,revive,state}`, `inv.{autostack,sell,drop}`, `shop.info`, `friend.*`, `block.*`, `party.{resync,assist}`, `unique.status.{open,close}`, `rank.list`, `settings.save`, `view.players`, `world.logout.cancel`, `client.diag`, `world.ready` (`LIVE`).
- **Deferred (logged cleanly at `server.js:3395`):** `44` messages — Job/Caravan (`15`), Market v2 (`8`), Events/CTF (`4`), Auto-Walk/Trace (`4`), Avatar/Devil/Hwan (`5`), Loadouts (`3`), Misc (`3`: `unique.goActivity`, `guildboss.join`, `silk.redeem`).
- **REST `/api/v1/`:** `16` live (`auth/*`, `characters/*`, `public/health`, `channels`, `public/mall`, `public/security-questions`, `client/crash`, `bug-reports`, `feature-requests`); `3` missing (`captcha`, `forgot/email`, `password/request` — no SMTP).

## Affected Files
- `server/protocol.js`, `server/data/schemas.json`, `server/server.js`, `server/sistem_*.js`, `server/client_endpoints.js`, `server/routes_auth.js`.
- Full table: [docs/reports/PHASE18_PLATFORM_ARCHITECTURE/07_PROTO10_MESSAGE_REGISTRY.md](reports/PHASE18_PLATFORM_ARCHITECTURE/07_PROTO10_MESSAGE_REGISTRY.md).

## Tests & Unverified Items
- Live WS/WSS smoke (`hello proto:10`, `ERR_AUTH` on bad token) and `test_p16_compat.mjs` (`15/15`) PASS.
- Real-device `SM-A165F` end-to-end verification of Phase 16 handlers remains pending.

## Next Engineering Decision
Next zero-APK handlers after `M0`/`M1`: `chest.{list,claim}` (`ui/chest_window.gd`), then `market.*` (`ui/market_window.gd`), then `job.*`/`caravan.*` (carefully disambiguating caravan `trade.*` from P2P `trade.*`).
