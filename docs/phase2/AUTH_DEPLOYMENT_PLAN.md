# Phase 2 Auth UI — production deployment plan (proposal only)

**Status:** planning document only. No production API settings, CORS rules, cookie attributes, DNS, or public services were changed. The current Fastify service must remain local-only until a separate approval and deployment review.

## 1. Current boundary

- The UI is a static Next.js export. `NEXT_PUBLIC_API_BASE` is compiled into browser JavaScript at build time and must contain only a public API origin, never a credential.
- The auth API currently binds to `127.0.0.1`, refuses `NODE_ENV=production`, and uses a mock-only SMS adapter. It is not deployable as-is.
- The API currently uses an ephemeral process-local OTP HMAC key and in-memory rate-limit buckets. Restarting the local API invalidates pending OTPs; this is acceptable only for local development.
- No OTP, API secret, or database URL may be included in the frontend bundle or a Pages artifact.

## 2. Domain and routing options

### Preferred: same-origin API path

Serve the static site on a custom HTTPS domain and route `/api/*` through a trusted edge proxy/reverse proxy to a private API service. The browser then calls the same origin, avoiding browser CORS and third-party-cookie dependencies. GitHub Pages itself does not provide an `/api` reverse proxy; this option needs an edge worker or a static host that supports rewrites/proxying.

### Compatible with GitHub Pages: custom frontend domain plus API subdomain

- Frontend: `https://www.<brand-domain>` (custom domain mapped to GitHub Pages).
- Backend: `https://api.<brand-domain>` on a separately operated service.
- These are different origins but normally the same site when scheme and registrable domain match. Set `NEXT_PUBLIC_API_BASE=https://api.<brand-domain>` at build time.
- The API must allow only the exact frontend origin, set `Access-Control-Allow-Credentials: true`, return `Vary: Origin`, and expose `Retry-After` if the browser should read that header. Never combine credentialed requests with `Access-Control-Allow-Origin: *`.
- Keep the session cookie host-only for the API host, `Secure`, `HttpOnly`, and preferably `SameSite=Lax` for this same-site arrangement. Verify the actual browser behavior and scheme in staging before production.

### Avoid: default `*.github.io` frontend with an unrelated API domain

That is cross-site for cookie purposes. `SameSite=None; Secure` would be required, but third-party-cookie blocking can still break sessions and CSRF risk increases. Prefer a custom domain or same-origin edge proxy instead. No such cookie change is authorized or made here.

## 3. PostgreSQL and API runtime

1. Run a separately reviewed production API behind HTTPS termination and a private network boundary; only the trusted proxy may reach the application. Do not simply remove the current local-only guard.
2. Use managed PostgreSQL 17 or a supported managed version in a private subnet, TLS certificate verification (`sslmode=verify-full`), least-privilege application credentials, connection pooling, automated encrypted backups, and point-in-time recovery.
3. Run committed Prisma migrations as a controlled release step using a migration identity separate from the runtime identity. Keep production and test databases isolated.
4. Trust forwarded client IP headers only from explicit proxy addresses; otherwise IP-based controls can be spoofed. Add health checks, structured redacted logs, rate-limit metrics, alerting, and rollback procedures.

## 4. OTP signing key and SMS delivery

- Generate an independent 256-bit random key per environment using a cryptographically secure generator. Store it in a managed secret store/KMS (for example, an encrypted secret manager or Vault) and inject it only into the API process identity at runtime.
- Do not put the key in `NEXT_PUBLIC_*`, source control, CI logs, static output, screenshots, support bundles, or a checked-in `.env` file. Never log OTPs, HMAC keys, raw session tokens, or SMS provider credentials.
- Keep HMAC-SHA-256 for OTP digests and use a key dedicated to OTP hashing—not the session-signing key or database password. Do not generate the production key on process startup; all replicas must use the same active key.
- Before enabling production, add a key-version identifier to the persisted challenge/digest format (a schema/API implementation change still requiring review). Rotation should issue with the new key and permit verification with the previous key only for the maximum challenge TTL, then retire it. Document compromise rotation and invalidate outstanding challenges when necessary.
- Integrate a contracted Iranian SMS provider through a production adapter only after provider due diligence. Use an outbox/idempotency design so DB commit and provider delivery do not create duplicate or stale codes. Verify callbacks/signatures, apply provider quotas, and keep the existing mock adapter inaccessible outside local tests.

## 5. OTP and session abuse controls

- The current local API now serializes challenge replacement per normalized phone/purpose in PostgreSQL, uses conditional atomic challenge consumption/attempt increments, and applies bounded in-process limits by IP, phone, and pair.
- Those local limits are not shared across replicas and are not a production abuse barrier. Production should use a distributed limiter (for example Redis atomic scripts) with independent phone, IP, and pair limits, a memory/TTL bound, provider spend caps, alerting, and a policy for trusted proxy IPs.
- Keep short OTP TTL, attempt ceiling, one usable challenge per phone/purpose, constant-time digest comparison, generic account-enumeration-resistant responses, and atomic one-time consumption. Add concurrency and load testing against the production datastore/limiter before launch.
- Continue to use server-side sessions with random high-entropy tokens stored only as hashes, `HttpOnly`/`Secure` cookies, server-side revocation, and rotation at authentication. Avoid tokens in local storage.

## 6. CORS, CSRF, and cookie review required before production

No settings have been changed. A production security review must:

- Allow only explicitly listed frontend origins, credentialed requests, required methods/headers, and `Vary: Origin`; deny unknown origins.
- Validate `Origin` (and where appropriate `Referer`) for state-changing cookie-authenticated requests. Use a CSRF token/custom request header in addition to SameSite where the deployment permits cross-site requests. Do not treat CORS as CSRF protection.
- Prefer a same-site custom-domain deployment with `SameSite=Lax`; if a reviewed architecture truly requires `SameSite=None`, require `Secure`, an anti-CSRF mechanism, exact CORS allowlists, and browser testing for third-party-cookie restrictions.
- Set HTTPS-only transport, HSTS after domain validation, secure cookie lifetime/path, request body limits, and redacted error/log behavior.

## 7. Release gates

1. Decide the domain/proxy option and obtain DNS/TLS ownership.
2. Provision private PostgreSQL, secret manager access, API runtime, and an SMS provider sandbox; do not publish a mock service.
3. Implement and independently review production key injection/versioning, distributed rate limiting, provider outbox, CORS/CSRF/cookie policy, and trusted-proxy handling.
4. Run auth, concurrency, security, browser, accessibility, and static-export tests in a private staging environment.
5. Obtain explicit approval before lifting local-only restrictions, applying production settings, or deploying.

Until those gates are approved, the real API connection remains an open item; this plan does not authorize production configuration changes.
