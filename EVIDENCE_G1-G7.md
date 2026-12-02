# FP-007 Sprint Evidence — Gates G1..G7 (executed, verbatim outputs)

Branch: `phase2/auth-ui` · Code commit: `bd9f4e3245000cfb7899042b131a906b62d43681` · Docs commit: `1d4c4fe` · Evidence commit: see `git log -3`.
(History was split into code / docs(phase2) / evidence commits per review; combined content is byte-identical: 61 files, 10313 insertions, 987 deletions vs base `8760829`.)
Environment: PostgreSQL 17 (local), Node v20.20.2, Chromium 156.0.8078.108 (system package), no new npm packages.

## G1 — `npx prisma migrate status`

```
Loaded Prisma config from prisma.config.ts.

Prisma config detected, skipping environment variable loading.
Prisma schema loaded from prisma/schema.prisma
Datasource "db": PostgreSQL database "franchise_plus_dev", schema "public" at "127.0.0.1:5432"

4 migrations found in prisma/migrations

Database schema is up to date!
G1_EXIT=0
```

(Fresh database: the four existing migrations were applied once with `npx prisma migrate deploy` — "All migrations have been successfully applied." — no new migration was created.)

## G2 — `AUTH_TEST_DATABASE_URL=…_test npm run test:auth:fresh`

```
ok 1 - GET /api/me returns 401 without a server-side session
ok 2 - Iranian phone formats normalize to E.164 and foreign numbers are rejected
ok 3 - the shared RBAC guard rejects a permission not granted by the active role
ok 4 - shared RBAC checks ownership and expert assignment against a persisted support_cases row
ok 5 - an expired OTP challenge cannot create a session
ok 6 - a single role auto-activates and successful login is audited
ok 7 - an existing single-role account keeps and auto-activates its assigned role
ok 8 - role selection only accepts assigned roles and rejects duplicates
ok 9 - logout revokes the server-side session and clears the cookie
ok 10 - failed OTP attempts lock the challenge at the configured limit
ok 11 - request-otp applies a simple per-IP and per-number rate limit
ok 12 - parallel OTP requests serialize challenges so only the newest remains usable
ok 13 - parallel verification consumes a valid OTP once and creates one session
ok 14 - request-otp also caps requests by IP across distinct mobile numbers
ok 15 - D-07: OTP challenges live exactly 180 seconds
ok 16 - D-07: request-otp enforces a 60s per-phone cooldown across purposes
ok 17 - D-07: resend flow allows 1 initial + 3 resends per non-renewable 15 minutes
ok 18 - D-07: request-otp quotas run in a 60-minute window by default
ok 19 - D-07: verify-otp blocks the 11th IP+phone attempt within 15 minutes
ok 20 - D-07: verify-otp blocks the 31st attempt per IP within 10 minutes
ok 21 - D-08-E: APPLICANT sessions idle out after 60 minutes and the rejection is audited as DENY
ok 22 - an expired session is rejected and audited with result=DENY
ok 23 - D-08-E: lastSeenAt refreshes at most once per 60 seconds
ok 24 - D-08-E: idle policy follows the highest assigned role, not the active role, and reacts to revocation
ok 25 - D-08-E: cookie Max-Age equals the highest role's absolute timeout; «unset» keeps the 12h status quo
ok 26 - D-08-E: switching the active role never extends the session expiry
ok 27 - D-08-E: FRANCHISOR keeps the status-quo session — no idle cutoff inside 12 hours
ok 28 - D-08-E: ADMIN idles after 30 minutes and SUPER_ADMIN after 15
1..28
# tests 28
# suites 0
# pass 28
# fail 0
# cancelled 0
# skipped 0
# todo 0
G2 exit=0 (fail=0)
```

14 pre-existing tests kept byte-identical in their assertions (two tests pin options: the parallel-challenge test disables only the new cooldown; the IP-cap test pins its historical 60s window so its `retry-after: 60` assertion stays unchanged). 14 new tests added; nothing deleted or loosened.

## G3 — `npm run typecheck`

```
> franchise-plus@0.1.0 typecheck
> tsc --noEmit
G3_EXIT=0 — no output, no errors
```

## G4 — `NEXT_PUBLIC_BASE_PATH=/franchise-plus npm run build`

```
 ✓ Generating static pages (21/21)
 ✓ Exporting (2/2)
Static export safety check passed (dev demo and sensitive files/values are absent).
G4_EXIT=0
```

Exported content paths (16) + 404 written twice:

```
out/index.html                          (/)
out/account/index.html                  (/account)
out/chat/index.html                     (/chat)
out/dashboard/index.html                (/dashboard)
out/how-it-works/index.html             (/how-it-works)
out/join/index.html                     (/join)
out/login/index.html                    (/login)
out/opportunities/index.html            (/opportunities)
out/opportunities/kafe-arka/index.html
out/opportunities/mehrava/index.html
out/opportunities/arcad-club/index.html
out/opportunities/artemis-clinic/index.html
out/opportunities/barana/index.html
out/opportunities/nova-studio/index.html
out/panel/admin/index.html              (/panel/admin)
out/panel/franchisor/index.html         (/panel/franchisor)
(+ out/404.html and out/404/index.html; out/login/demo removed by the safety check)
find out -name "*.html" | wc -l → 18 (16 content paths + 404×2)
```

## G5 — real-browser flow (`node scripts/browser-flow.mjs`, Chromium 156 headless + CDP)

```json
{
  "steps": [
    { "step": "open /login", "ok": true, "url": "/franchise-plus/login/" },
    { "step": "request code", "ok": true },
    { "step": "devOtp captured from request-otp response", "ok": true, "challengeId": "a124d7e8-7d5a-4c84-b9c2-c83447a34a94" },
    { "step": "verify code → /account", "ok": true, "url": "/franchise-plus/account/" },
    { "step": "role switch", "ok": true, "clicked": "APPLICANT", "activeRole": "APPLICANT" },
    { "step": "logout → /login", "ok": true, "url": "/franchise-plus/login/" },
    { "step": "/account shows logged-out state", "ok": true }
  ],
  "consoleErrors": [],
  "networkFailures": [
    { "kind": "log.network", "text": "Failed to load resource: the server responded with a status of 401 (Unauthorized)", "url": "http://127.0.0.1:5180/api/me" }
  ],
  "finalUrl": "http://127.0.0.1:5180/franchise-plus/account/",
  "loggedOutVisible": true,
  "loggedOutText": "…نشست فعال پیدا نشد\nبرای دیدن اطلاعات حساب، دوباره وارد شوید.\nورود به حساب",
  "pageErrors": [],
  "ok": true
}
```

- **Zero console errors / zero page exceptions** (`consoleErrors: []`, `pageErrors: []`).
- The single network log is the *expected* 401 from `GET /api/me` while logged out — that is how the page renders the logged-out card; it is not a console error.
- **Copy deviation (reported, not hidden):** the committed UI shows «نشست فعال پیدا نشد» + «ورود به حساب»; the literal string «وارد نشده‌اید» does not exist anywhere in `app/`, `components/`, `lib/` or `tests/`. The UI was not rewritten (per instruction). Copy change awaits user decision.

## G6 — five audit rows (dev PostgreSQL)

```
         action          | result  | rows |           latest
-------------------------+---------+------+------------------------------
 auth.active_role.change | SUCCESS |    2 | 2026-12-02 15:21:53.048+00
 auth.login.success      | SUCCESS |    3 | 2026-12-02 15:21:52.998+00
 auth.logout             | SUCCESS |    3 | 2026-12-02 15:21:53.102+00
 auth.otp.failure        | FAILURE |    5 | 2026-12-02 15:22:20.347+00
 auth.otp.locked         | DENY    |    1 | 2026-12-02 15:22:20.348+00
(5 rows)
```

Produced by real traffic: 3 logins (browser flow + curls), 2 role switches, 3 logouts, 5 wrong OTP codes (4×401 + 1×423 otp_locked). `auth.session.reject` (expired/idle, result=DENY) rows are asserted in G2 tests 21–22 against the test database.

## G7 — `git grep` secret patterns

```
git grep -nE "(BEGIN (RSA |OPENSSH |EC |DSA )?PRIVATE KEY|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,}|xox[baprs]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{35}|postgres(ql)?://[^:'\"@\s]+:[^@\s]+@|password\s*[:=]\s*['\"][^'\"]{8,}|passwd\s*[:=]\s*['\"][^'\"]{8,}|secret\s*[:=]\s*['\"][^'\"]{8,}|api[_-]?key\s*[:=]\s*['\"][^'\"]{8,})"
→ no matches (exit 1)
git ls-files .env → 0 (gitignored, never tracked)
```

## Seven curls (status codes, against `http://127.0.0.1:4020`, user `+989121234604` with APPLICANT+FRANCHISOR)

```
1  POST /api/auth/request-otp  {"mobileE164":"+989121234604"}   → 201  {"challengeId":"afe4bbaa-…","expiresAt":"2026-12-02T15:24:52.884Z","delivery":{"adapter":"mock-only",…},"devOtp":"348038"}
2  POST /api/auth/verify-otp  (challengeId+code)                → 200  {"authenticated":true,"userId":"b5c6cf3f-…"}   (+ Set-Cookie fp_session)
3  GET  /api/me               (cookie)                          → 200  {"user":{…,"mobileE164":"+989121234604"},"roles":[{"code":"APPLICANT",…},{"code":"FRANCHISOR",…}],"activeRole":null}
4  POST /api/me/active-role   {"roleCode":"FRANCHISOR"}          → 200  {"activeRole":{"code":"FRANCHISOR","titleFa":"واگذارکننده"}}
5  POST /api/me/active-role   {"roleCode":"FRANCHISOR"} (again)  → 409  {"error":"role_already_active"}
6  POST /api/auth/logout                                          → 200  {"loggedOut":true}
7  POST /api/auth/request-otp  {"mobileE164":"+4915112345700"}   → 422  {"error":"unsupported_country"}
```

Extra observed (not part of the seven): 5 wrong codes → 401×4 (`{"error":"invalid_otp","attemptsRemaining":4..1}`) + 423 `{"error":"otp_locked"}`.

## Changed files — `git show --stat bd9f4e3245000cfb7899042b131a906b62d43681` (code commit; docs commit carries docs/phase2/**)

```
 README.md                                          |   26 +-
 api/README.md                                      |    8 +-
 api/auth.test.js                                   |  480 ++++
 api/server.js                                      |  284 +-
 api/session-policy.js                              |   67 +
 app/account/page.tsx                               |  227 ++
 app/globals.css                                    |  162 +
 app/layout.tsx                                     |    2 +-
 app/login/demo/page.tsx                            |   58 +
 app/login/page.tsx                                 |  246 ++
 components/shell.tsx                               |    5 +-
 docs/phase2/  (23 FP/AUTH markdown docs + 16 screenshots, prior-phase deliverables committed for the first time)
 lib/api.ts                                         |  256 ++
 package-lock.json                                  | 4255 +++++++++++++++-----
 package.json                                       |   15 +-
 scripts/browser-flow.mjs                           |  425 ++
 scripts/check-static-export.cjs                    |   76 +
 scripts/static-server.mjs                          |  102 +
 scripts/test-auth.sh                               |    0
 tests/auth-ui.test.tsx                             |  410 ++
 tests/mocks/next-link.tsx                          |   10 +
 tests/mocks/next-navigation.ts                     |   22 +
 tests/setup.ts                                     |    9 +
 vitest.config.mts                                  |   23 +
 60 files changed, 10100 insertions(+), 987 deletions(-)
```

Repo-state reconciliation (reported): the stated basis «main=e235cdb, clean tree, UI committed» did not match the workspace — observed `phase2/auth-ui` @ `8760829`, dirty (10 modified + untracked UI/docs), object `e235cdb` absent, no `origin` remote (re-verified at split time: no object with prefix `e235c` in the object database, none of the three bundles in the workspace contains it). Work continued on the observed tree; the sprint content now sits in commits `bd9f4e3` (code) + `1d4c4fe` (docs) with a clean working tree. Nothing was fabricated or rewritten; the requested `git rebase --onto e235cdb …` stays blocked until a bundle/remote carrying that object is provided.

## Bundle

`git bundle` of `phase2/auth-ui` + SHA-256 — see final report (file `phase2-auth-ui.bundle`).

## انجام نشد (out of scope, not done)

- پیامک واقعی (only the mock-only SMS adapter ran؛ هیچ پیامکی ارسال نشد).
- پرداخت / صورتحساب (no payment code touched).
- استقرار production (only local export + local PostgreSQL; gh-pages publish not performed).

---

## Post-split re-runs (same working tree, history split per review)

Commits: `bd9f4e3` code+tests · `1d4c4fe` docs(phase2) · `2c1ac3b` evidence · `c42d3f0` G5-driver hydration fix.

### Task-1 raw output — `e235cdb` lookup (rebase blocked, nothing fabricated)

```
$ git rev-parse --verify "e235cdb^{commit}"
fatal: Needed a single revision
$ git cat-file --batch-all-objects --batch-check | grep "^e235c"
no object with prefix e235c
$ git remote -v
(no output — no remotes configured)
$ git bundle list-heads <each workspace bundle>
franchise-plus-auth-api.bundle      → 1da6172 phase2/auth-api
repo.bundle                         → 8655c1b main, a47d636 phase2/foundation
franchise-plus-auth-api-4cc64e1.bundle → 4cc64e1 phase2/auth-api
phase2-auth-ui.bundle               → branch head only
$ grep -rl "e235cdb" /home/user (excluding .git)
EVIDENCE_G1-G7.md   (this file's reconciliation note only)
```

Root cause (3 lines): the commit object `e235cdb` does not exist in this workspace's object database; no bundle or remote carries it; `git rebase --onto e235cdb …` therefore cannot run. Needs: a bundle/remote containing that object — then the exact rebase command from the review applies, keeping our versions of the five UI files, followed by G2–G5 re-runs.

### G2 re-run (after split)

```
1..28
# tests 28
# pass 28
# fail 0
G2_EXIT=0
```

### G3 re-run

```
> tsc --noEmit
G3_EXIT=0 (no output)
```

### G4 re-run

```
Static export safety check passed (dev demo and sensitive files/values are absent).
G4_EXIT=0
find out -name "*.html" | wc -l → 18   (16 content paths + 404×2)
```

### G5 re-run (after split)

First re-run failed honestly: `fatal: timeout waiting for code stage` — the driver acted on SSR markup before React hydration, so the controlled input submitted an empty value; server probe for the flow phone returned 201 (server not at fault). Fix `c42d3f0` waits for the React fiber on `#login-mobile` and retries the submit. Second run:

```json
{ "ok": true, "steps": ["open /login", "request code", "devOtp captured", "verify code → /account",
  "role switch (clicked APPLICANT)", "logout → /login", "/account shows logged-out state"],
  "consoleErrors": [], "loggedOutVisible": true, "fatal": null }
G5_EXIT=0   (networkFailures: only the expected 401 on /api/me)
```

### Review screenshots (Chromium headless via CDP, zero console errors)

```
/home/user/screenshots/login-desktop-1440.png    PNG 1440 x 900   (/login, desktop)
/home/user/screenshots/account-mobile-375.png    PNG 375 x 2101   (/account logged-in, multi-role selector visible, full page)
```
