# Phase 18 — 04. Standard Module Contract Specification

**Date:** 2026-12-30  
**Goal:** Replace the implicit `kur(ctx) => { mesaj(ws, t, d) }` convention incrementally with a strict, error-isolated lifecycle contract — **without** rewriting existing working modules upfront.

---

## 1. Standard Module Interface

```ts
interface PlatformModule {
  readonly name: string;            // unique kebab-case or snake_case id, e.g. 'chest_rewards'
  readonly version: string;         // semver, e.g. '1.0.0'
  readonly dependencies: string[];  // explicit module names resolved topologically before register()

  /**
   * Called once in topological dependency order (and cleanly idempotent on config reload).
   * Must NOT start raw setInterval/setTimeout or mutate global maps directly.
   */
  register(ctx: ModuleContext): Promise<void> | void;

  /**
   * Non-destructive liveness/readiness check aggregated by /api/v1/public/health.
   */
  healthCheck(): Promise<{ status: 'ok' | 'degraded' | 'down'; details?: Record<string, unknown> }>;

  /**
   * Reverse-dependency-order graceful teardown (flush queues, release locks, unsubscribe).
   */
  shutdown(): Promise<void> | void;
}
```

### `ModuleContext` Surface (Injected per Module)
- `ctx.protocol.on(msgType, handler, { auth: true, rateClass, requireAlive?, owner })` — duplicate `msgType` registration **throws at boot** (prevents silent shadowing like the old `revive.respond` bug!).
- `ctx.events.on(eventName, fn)` / `ctx.events.emit(eventName, payload)` — automatically tagged with `owner = module.name` and torn down on `shutdown()`.
- `ctx.scheduler.every(jobId, ms, fn)` / `ctx.scheduler.at(jobId, epochMs, fn)` — overlap-protected, tagged with `owner`, cancelled on `shutdown()`.
- `ctx.config.get(section, schema)` — validates types/bounds at boot; fails fast with descriptive error if invalid (never silently defaults security flags off!).
- `ctx.db` (`withTx`, `shard`, `web`, `account` repositories), `ctx.logger` (scoped child logger with redaction), `ctx.sessions`, `ctx.character`, `ctx.world`, `ctx.combat`, `ctx.inventory`, `ctx.permissions`.

---

## 2. Lifecycle Guarantees

1. **Module Enable / Disable:** Central `config.modules.<name>.enabled` boolean (default `true` for core/legacy). Disabled modules skip `register()` and log cleanly at boot.
2. **Dependency Resolution:** Kahn topological sort over `dependencies`. Missing dependency or cycle **aborts boot with exact cycle path** instead of failing silently at runtime.
3. **Duplicate Registration Protection:**
   - Duplicate `module.name` → fatal boot error.
   - Duplicate `protocol.on(msgType)` → fatal boot error (explicit `priority` + `claim()` only via named migration adapter, e.g., `yerinde-dirilis` vs `dirilis-unique`).
4. **Error Isolation:**
   - Every message handler, EventBus listener, and Scheduler job runs inside `try/catch` (and `Promise.catch`). One module throwing logs structured error + returns `ERR_INTERNAL`/`ERR_VALIDATION` without crashing `server.js` or killing the `10 Hz` world loop.
5. **Graceful Shutdown:** On `SIGINT`/`SIGTERM`, stop accepting new WS connections → run `shutdown()` in **reverse** topological order with per-module timeout (`5s`) → flush dirty character/inventory queues → close SQL pools.
6. **File Naming Rule (Lesson from Phase 16!):** Registry derives module ID directly from file manifest / exported `name` (never silent skip on hyphen vs underscore mismatch like `'p16-compat'` vs `sistem_p16_compat.js`!).

---

## 3. Gap Analysis: Proposed Contract vs Current `sistem_*.js` `[VERIFIED]`

| Capability | Current `sistem_*.js` (`kur(ctx)`) | Target Contract | Minimum Compatible Change |
|---|---|---|---|
| `name` / `version` | Inferred from `SISTEM_ADLARI` string | Explicit exported fields | Wrap legacy modules via `legacyAdapter(name, mod)` |
| `dependencies` | Manual array order in `server.js:2463` | Explicit array + topo sort | Keep legacy array as sequential fallback chain |
| Handler registration | Imperative `mesaj(ws, t, d) => bool` | Declarative `ctx.protocol.on()` | Adapter checks `legacy.mesaj()` ONLY when no declarative handler matched |
| Duplicate guard | None (first `true` silently wins!) | Boot-time conflict error | Enforce on all new modules immediately |
| Filename mismatch check | Silent skip (`server.js:2461`) | Explicit boot error | Fail/warn loudly when listed module file is missing |
| `healthCheck()` | None | Standard method | Default `{ status: 'ok' }` in legacy adapter |
| `shutdown()` | Only `sistem_kucuk-sistemler._durdur()` ad-hoc | Standard reverse-order hook | Call `_durdur?.()` inside legacy adapter |
| EventBus / Scheduler | Raw `setInterval` + `LOOP.olumKancasiEkle` | Scoped `ctx.events` & `ctx.scheduler` | Introduce alongside existing hooks without breaking callers |
