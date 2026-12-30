# Nginx Hardening Proposal (Deferred — Approval Required)

**Status:** Proposal only. **Zero Nginx changes were made in Phase A or Phase B.**

## Observed Current Configuration (`location /ws` & HTTP)
- `client_max_body_size 50m;`
- `location /ws`: `proxy_read_timeout 3600s;`, no `limit_req`, no `limit_conn`.

## Proposed Additive Tightening (After Node.js Phase C Soak Test)

1. **WebSocket connection cap per real client IP** (`http {}` + `location /ws`):
   - Define `limit_conn_zone $http_cf_connecting_ip zone=ws_ip:10m;` (only when origin restricts traffic to Cloudflare / loopback; fallback to `$binary_remote_addr`).
   - Apply `limit_conn ws_ip 12;` (safe for mobile CGNAT / home Wi-Fi households with multiple phones).
   - Start with `limit_conn_dry_run on;` first to observe legitimate peaks.
2. **Auth & crash endpoint burst protection** (`location /api/v1/auth/` & `/api/v1/client/crash`):
   - Use `limit_req_zone` with generous burst (`rate=30r/m burst=20 nodelay`) aligned above `routes_auth.js` limits so Nginx catches abusive floods before Node.js JSON parsing.
3. **Request body cap:**
   - Reduce global `client_max_body_size` from `50m` to `10m` (check admin upload paths first; keep `4m` limit enforced in Node.js `readBody(req, res)`).
4. **TLS & headers verification:**
   - Confirm `TLSv1.2`/`TLSv1.3` only, HSTS, `X-Content-Type-Options: nosniff`, and origin firewall restricting port 80/443 strictly to Cloudflare ranges if desired.

## Rollback Plan
- Always keep timestamped backup of site config before `nginx -t && systemctl reload nginx`.
- Revert to backup and reload (`< 5s`) if any legitimate mobile CGNAT or WebSocket reconnect drops occur.
