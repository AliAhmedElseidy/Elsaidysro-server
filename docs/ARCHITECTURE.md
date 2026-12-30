# Architecture

## Implemented Baseline
ELSAIDY SRO uses a single-process **Modular Monolith** backend with an Android-first Godot `4.7.2` client:

```text
Godot 4.7.2 ARM64 (v8 APK)
   |  HTTPS REST + WSS JSON (PROTO=10)
Cloudflare + Nginx TLS (hag.elsaidy.org)
   |
Node.js Authoritative Server (PM2: sro-mobile, 10 Hz world loop)
   ├── Core: server.js, routes_auth.js, client_endpoints.js, protocol.js,
   │         world.js, terrain.js, nav.js, gameloop.js, combat.js, kalicilik.js
   ├── Gameplay: 20 SISTEM_ADLARI modules + sistem_pvp.js (+ staging/phase17)
   └── Admin: admin*.js
   |
SQL Server 2022 (SRO_VT_ACCOUNT / SRO_VT_SHARD / SRO_WEB_GAME)
```

## Key Decisions (Phase 18)
- **No microservices:** Current scale runs cleanly in 1 process (`~787 MiB` RSS, `0%` idle CPU).
- **No Joymax binary protocol:** Strictly JSON/WSS `PROTO=10`.
- **Single DB write owner per table** + explicit `sql.Transaction` on multi-step gold/item/SP mutations.
- **Additive PCK delivery:** Keep base APKs small (`34 MiB`); serve immutable `.pck` packs (`990.30 MiB` total) over CDN with `manifest.json` (`no-store`).

## Affected Files
- Full design specs: [docs/reports/PHASE18_PLATFORM_ARCHITECTURE/](reports/PHASE18_PLATFORM_ARCHITECTURE/) (`01`–`10`).

## Tests & Unverified Items
- Live server architecture verified (PID `2510009`, `0 B` error log).
- Target `legacyAdapter` / `EventBus` / `Scheduler` shim (`M2`) is designed but **not yet implemented**.

## Next Engineering Decision
Complete `M0` (`SM-A165F`) → `M1` (promote `staging/phase17/p17_security_guard.mjs` + enable `hizSiniri` log-only warmup) → `M2` (module loader shim).
