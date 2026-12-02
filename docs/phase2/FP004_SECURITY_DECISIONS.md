# FP-004 — تصمیم‌های امنیتی پیشنهادی

**وضعیت:** Planning؛ وضعیت CTO جاری در `docs/phase2/FP004_CTO_REVIEW_RESOLUTION.md` است. D-11 تأیید؛ D-09 مشروط؛ D-07 منتظر تصمیم مالک محصول؛ D-08 مشروط و گزینه‌های نشست هنوز انتخاب نشده‌اند.
**مراجع:** `docs/phase2/NESTJS_MIGRATION_PLAN.md` §§۲،۵،۷،۱۱؛ `docs/SECURITY_AND_ACCESS_CONTROL.md`؛ `docs/API_SPECIFICATION.md` به‌عنوان draft تا بستن D-02.
**محدودیت:** این سند صرفاً design record است؛ هیچ کنترل اجرایی، package، secret، schema، migration یا سرویس خارجی در FP-004.1 ایجاد نشده است. پیشنهادهای عددی OTP/session، مصوبهٔ مالک محصول نیستند.

## ۱. اصل‌های نهایی پیشنهادی

- رفتار Auth فعلی فقط تا parity و در legacy حفظ شود؛ هیچ hardening behavior در cutover بی‌تصویب/بی‌تست انجام نشود.
- هدف v1: session سروری با cookie؛ token خام هیچ‌وقت در JSON/localStorage/log نیست؛ every request مجوز را سمت Backend دوباره بررسی می‌کند.
- Rate limiting و OTP anti-abuse در production باید بین processها مشترک باشد؛ `Map` فعلی production-safe نیست.
- درخواست‌های حساس و Audit در یک PostgreSQL transaction اتمیک؛ شکست Audit برای مسیر حساس fail-closed.
- خطاها، log، health و audit projectionها allowlist باشند؛ هیچ OTP، session token، شمارهٔ کامل یا Secret بیرون نرود.
- وضعیت تصمیم‌ها یکسان نیست: D-11 تأیید شده؛ D-09 مشروط است؛ D-07 نیازمند Product Owner؛ D-08 مشروط و نیازمند انتخاب Owner است؛ D-10 معماری shared limiter تأیید شده ولی خرید/فعال‌سازی مجاز نیست. برای سایر وضعیت‌ها به resolution file رجوع شود.

## ۲. ماتریس تصمیم‌های امنیتی

| موضوع | وضع فعلی مشاهده‌شده | پیشنهاد برای هدف | Schema/Migration | تأیید و هزینه |
|---|---|---|---|---|
| OTP HMAC secret | `otpSecret` به‌صورت پیش‌فرض در هر process با `randomBytes(32)` ساخته می‌شود؛ challenge بین replicaها verify نمی‌شود | D-11 تأیید: `OTP_HMAC_KEY` مشترک، حداقل ۳۲ بایت CSPRNG، current+previous و constant-time؛ production بدون secret fail-fast؛ هیچ default random در production | خیر در مدل دوکلیدی؛ `pepper_key_id` در صورت نیاز به key-id persisted migration می‌خواهد | روش فنی تأیید؛ Secret Manager/KMS، provider و هزینه هنوز تصمیم/خرید نشده |
| Rate limiting مشترک | سه `Map` محلی برای IP/phone/pair؛ reset با restart و مستقل برای هر replica | D-10 shared rate-store architecture تأیید است؛ Redis 7.x candidate با counterهای atomic + TTL، phone-key به‌شکل HMAC/opaque و proxy IP limit مکمل؛ OTP در unavailable بودن store با 503 fail-closed | Redis: خیر؛ PostgreSQL fallback: جدول/ایندکس جدید لازم | معماری CTO-approved؛ خرید/provider/budget و هزینهٔ جاری هنوز مجاز/تصمیم‌گیری نشده |
| Redis یا جایگزین | dependency و service در repo نیست؛ provider/plan انتخاب نشده | D-10 معماری shared limiter را تأیید کرده است؛ Redis گزینهٔ architecture، نه منبع حقیقت business/session؛ PostgreSQL atomic upsert فقط جایگزین بعد از load/performance/schema approval | Redis خیر؛ PG counter بله | فقط cost drivers و وابستگی‌ها ثبت می‌شوند؛ خرید/انتخاب provider نیاز به approval جداگانه دارد |
| OTP policy | TTL 300s، پنج تلاش؛ request thresholds محلی 5/5/20 در 60s؛ UI resend=60s؛ verify per-IP shared limiter در کد مشاهده نشد | گزینهٔ غیرنهایی Security doc: TTL 120s، پنج تلاش/challenge، resend 60s، request 5/h/phone و 20/h/IP، verify 30/IP/10min؛ 202 عمومی | D-07 منتظر تصمیم Product Owner؛ `expiresAt/attempts/lockedAt` موجود؛ shared store جداگانه | فقط گزینه‌ها/آثار ثبت شود؛ SMS و shared store هزینه‌محرک دارند |
| Session lifetime | cookie `fp_session` و عمر مطلق 12h؛ DB فقط `tokenHash=SHA-256(raw token)` دارد؛ `lastSeenAt`/`expiresAt` موجود، اما request hook جاری `lastSeenAt` را در هر درخواست update نمی‌کند | D-08 مشروط است؛ گزینهٔ سند امنیت (60m idle/7d absolute برای مشتری؛ 20m/8h کارمند؛ 15m/4h Super Admin) فقط یکی از گزینه‌هاست، نه تصمیم. ابتدا مالک گزینهٔ زمان/remember-me را انتخاب کند | ستون لازم هست؛ idle enforcement نیازمند تغییر service/write throttling و load test است، نه migration قطعی | آثار تجاری/UX را مالک انتخاب کند؛ DB writes/latency هزینهٔ عملیاتی‌اند |
| Cookie security | `fp_session`, HttpOnly/Lax/Path=/, Max-Age=12h؛ Secure فقط با NODE_ENV=production، اما API فعلی production startup را رد می‌کند | D-08 مشروط: parity اولیه همان نام/attributes را نگه می‌دارد؛ `__Host-fp_sid` و staff cookie فقط گزینه‌اند و rename/forced re-auth انتخاب نشده | نام در DB نیست؛ cookie rename به‌تنهایی migration نمی‌خواهد | اثر re-login/UX و secure host باید پس از تصمیم Owner/CTO بررسی شود؛ HTTPS/host هزینه دارد |
| CSRF | client header ندارد؛ API token/Origin validation ندارد؛ cookie `fp_session` دارای `tokenHash` SHA-256 در DB و raw token فقط در cookie است؛ CSRF hash field وجود ندارد | D-09 مشروط: candidate stateless از raw cookie+کلید مستقل HMAC؛ **نه** از DB `tokenHash`. Keyring current/previous و overlap با D-08/client refresh بسته شود. جایگزین stored token باید hash جدید در Session بخواهد. Public OTP header ندارد ولی Origin/rate controls لازم دارد | HMAC-derived: خیر؛ synchronizer token ذخیره‌شده: migration برای `csrfTokenHash` | شرط نهایی CTO نامشخص؛ client rollout لازم. secret key/provider هنوز انتخاب نشده |
| RBAC/Permission Catalog | `DEFAULT_ROLE_PERMISSIONS` در کد و پنج role؛ API/Security catalogs و role codes هم‌راستا نیستند | D-05 static/typed catalog و deny-by-default در شروع تأیید شده؛ role/permission wire-code mapping باید صریح در D-02/OpenAPI ثبت شود؛ DB فعلاً assignment/active role | Static: خیر؛ dynamic role editor: `permissions`, `role_permissions`, migration/seed/audit بله | dynamic editor/DB permission model در تأیید D-05 نیست؛ هزینهٔ توسعه/ممیزی |
| IDOR | `authorize()` dynamic model lookup می‌کند و foreign/missing را 403 می‌دهد؛ API Spec out-of-scope را 404 می‌خواهد | D-06 تأیید: query-scoped ownership/assignment؛ absence/out-of-scope=404؛ visible/action forbidden=403؛ legacy فعلی تا نسخه‌دار شدن contract حفظ می‌شود | خیر؛ query/policy/test | تصمیم فنی CTO تأیید؛ تست/بازبینی هزینهٔ زمان توسعه دارد |
| Audit Log | `AuditEvent` در همان transaction و migration append-only دارد؛ `requestId` ستون موجود ولی writer فعلی آن را set نمی‌کند؛ `ipHash` SHA-256 بدون key | `AuditService.append(tx,event,requestContext)`؛ event و mutation atomic؛ populate requestId؛ allowlist before/after؛ append-only trigger حفظ؛ HMAC-SHA256 IP با key version؛ هیچ OTP/token/full PII در log/audit | requestId نه؛ `ip_hash_key_id` additive field برای Session/Audit پیشنهاد می‌شود؛ schema change پیش از production | CTO/security و Product/legal برای retention؛ هزینهٔ log/WORM/backup ممکن |
| Secret rotation | OTP secret در صورت نبود config به‌صورت process-local random ساخته می‌شود؛ challenge در DB فقط HMAC digest دارد و KID ندارد؛ Secret Store تولیدی انتخاب نشده | D-11 تأیید: OTP key مشترک بین replicaها؛ current+previous، verify هر دو constant-time؛ تا تصمیم D-07 overlap حداقل TTL فعلی 300s + rollout/clock skew؛ emergency بدون previous یعنی challengeها reissue شوند | بدون KID migration ندارد؛ ذخیرهٔ KID روی challenge migration می‌خواهد | key custody/provider/بودجه هنوز جدا باز است؛ Secret Manager خرید/فعال نشده |
| Error/log/health privacy | API error handler فعلی `internal_error`/`invalid_request`; route errors مستقیم string؛ no prod logger؛ provider واقعی نداریم | global exception filter با stable envelope؛ 5xx فقط code/message/request_id؛ redaction از request body/cookie/header/SQL; health sanitized; audit و app logs جدا؛ retryAfter محفوظ | خیر | CTO؛ monitoring/log retention ممکن است هزینه داشته باشد |

## ۳. OTP و Secret handling — طرح عملی پیشنهادی

### ۳.۱ Secret issuance و دسترسی

- `OTP_HMAC_KEY_CURRENT` حداقل ۳۲ بایت تصادفی از CSPRNG؛ value در Git، Docker image، `NEXT_PUBLIC_*`, DB یا فایل نمونه نوشته نشود.
- مقدار production فقط از secret store یا runtime environment محدودشده به process API/worker برسد؛ local/test secret کاملاً جدا باشد.
- startup در production بدون key یا با key کوتاه/غلط fail-fast؛ `DEV_OTP=1`, mock SMS و test bypass در production fail-fast reject شوند.
- IP address و phone در Redis key به‌شکل HMAC/pseudonymous؛ OTP code، raw session token و complete phone هیچ‌وقت در metric label یا log key نشوند.

### ۳.۲ Rotation بدون schema change

`OtpChallenge.codeHash` فقط digest ۶۴-hex دارد و KID ندارد. D-07 هنوز open است؛ TTL واقعی کد ۳۰۰ ثانیه است و ۱۲۰ ثانیه فقط گزینهٔ محصولی/امنیتی است. پس rotation باید بر اساس حداکثر TTL فعال واقعی و rollout skew طراحی شود:

1. همهٔ replicaها ابتدا به نسخه‌ای برسند که دو key را verify می‌کند، ولی generation هنوز با K1 است؛ K2 به‌عنوان accepted secondary روی همهٔ replicaها توزیع و sync آن تأیید شود.
2. پس از آماده‌بودن کل fleet، `CURRENT=K2`, `PREVIOUS=K1` شود؛ challenge جدید فقط با CURRENT ساخته شود و verify هر دو را constant-time بسنجد. Instanceهای با key acceptance ناسازگار هم‌زمان اجرا نشوند.
3. پس از rollout امن و حداکثر TTL چالش‌های K1 + clock/deployment skew، PREVIOUS حذف شود.
4. اگر rotation اضطراری بدون overlap لازم شد، challengeهای active با K1 invalidate می‌شوند و باید reissue شوند؛ اثر UX ثبت شود.

این روش فقط current+one-previous را پشتیبانی می‌کند. اگر چندنسخه‌ای/rotation خودکار مستقل از TTL خواسته شود، field `pepper_key_id` و migration لازم است. در این سند آن field به‌عنوان تغییر اجراشده معرفی نمی‌شود.

### ۳.۳ Session token و cookie

- واقعیت: token تصادفی ۲۵۶-bit؛ raw token فقط در HttpOnly cookie `fp_session`; DB فقط SHA-256 hash در `Session.tokenHash`; lookup سروری هر request با hash, expiry/revoke/status/membership. Token JWT یا HMAC-signed نیست.
- `Session` فعلی `lastSeenAt` و `expiresAt` دارد، اما preHandler جاری در هر request `lastSeenAt` را به‌روز نمی‌کند؛ تنها logout آن را تغییر می‌دهد. بنابراین idle timeout، refresh cadence و DB-write load باید طراحی/آزموده شوند؛ وجود فیلد به‌معنای policy فعال نیست.
- در schema فعلی `csrfTokenHash` وجود ندارد. اگر روش D-09 پذیرفته شود، CSRF HMAC باید از raw cookie همان request و **کلید مستقل** مشتق شود، بعد از احراز session با DB؛ هرگز از `Session.tokenHash` مشتق یا با raw token در DB ذخیره نشود. روش ذخیرهٔ synchronizer token نیازمند ستون hash و migration است.
- فرمول candidate: `base64url(HMAC-SHA-256(CSRF_HMAC_KEY, "csrf:v1\\n" + raw_fp_session_cookie))`. Rotation نیز دو مرحله‌ای باشد: ابتدا همهٔ replicaها dual-verify capable و K2 پذیرفته شود؛ سپس current=K2/previous=K1؛ پس از overlap مصوب، K1 حذف. Overlap با D-08 و client refresh هماهنگ شود؛ اگر کلاینت token قدیمی نگه داشته باشد، بعد از حذف K1 باید `GET session` کند؛ migration DB در روش stateless لازم نیست.
- `SESSION_SECRET` در Deployment doc نباید به‌معنای امضای token خوداتکا/JWT تعبیر شود؛ credential/session persistence در DB می‌ماند. CSRF و OTP keyها جدا باشند.
- Cookie Secure فقط روی HTTPS؛ `__Host-` فقط وقتی `Secure`, `Path=/`, بدون `Domain` برقرار است. D-08 مشروط است؛ تغییر نام cookie/lifetime هنوز انتخاب نشده و با Nest cutover مخفیانه ترکیب نشود.

## ۴. Redis و شکست امن rate limit

**ساختار پیشنهادی:** keyها با namespace و version؛ phone pseudonym با HMAC؛ IP فقط بعد از trust boundary؛ window/timestamp TTL؛ عملیات چند-bucket در script اتمیک تا race باعث overshoot نشود. `Retry-After` از همان store محاسبه شود.

| موقعیت | رفتار پیشنهادی |
|---|---|
| Redis healthy | شمارندهٔ per-phone/per-IP/pair و per-challenge مشترک بین replicaها |
| Redis unavailable برای OTP request | `503 service_unavailable`; SMS dispatch نشود و fail-open نکنید |
| Redis unavailable برای public reads | مسیر بر اساس policy لبه می‌تواند سالم بماند؛ هیچ auth control bypass نشود |
| Redis restart/eviction | alert، TTL/eviction config و health؛ reset counter به‌عنوان security guarantee پذیرفته نشود |
| trustProxy نامعتبر | IP از هدر clientی پذیرفته نشود؛ فقط CIDR/address proxy مورداعتماد؛ با دو replica آزمون شود |

### گزینهٔ PostgreSQL

اگر هزینه/دسترسی Redis مانع باشد، جدول `rate_limit_buckets(subject_hash, bucket, window_start, count, expires_at)` با upsert/unique constraint و cleanup دوره‌ای قابل بررسی است. مزیت: service جدید ندارد و transaction DB؛ عیب: migration، write amplification، hot-row lock، پیچیدگی bucket/retention و فشار بر همان DB که login به آن وابسته است. `Map` در multi-instance production جایگزین قابل قبول نیست.

## ۵. Permission Catalog و جلوگیری از IDOR

- Role identity از `Session.activeRoleId` و `UserRole.revokedAt` می‌آید؛ بدنهٔ درخواست، UI و query parameter نقش authorization تعیین نمی‌کنند.
- اول catalog در کد typed، codeهای یکتا، deny-by-default و version-controlled؛ تست ماتریسی role × permission. API role codes و DB codes mapping آشکار/allowlist داشته باشند؛ اگر mapping `APPLICANT` به `franchise_receiver` تأیید نشد، آن‌ها را برابر فرض نکنید.
- Guard فقط coarse permission را اعمال کند؛ مالکیت/تخصیص در query دامنه constrain شود، مثلاً `where: {id, ownerUserId: actorId}` یا شرط assignment. Query generic بر اساس model string از helper فعلی به policy صریح domain تبدیل شود.
- v1 برای منبعی که وجود ندارد یا خارج scope است 404 یکسان؛ 403 فقط وقتی actor منبع را می‌تواند ببیند ولی action مجاز نیست. Legacy 403 فعلی در دوران deprecation ثابت بماند.
- Permission array در response صرفاً UI hint؛ هر request policy را Backend دوباره اجرا می‌کند.

## ۶. Audit، privacy و پایش

### ۶.۱ Audit

- `AuditEvent` owner در architecture، M11 `Staff & Audit`; Auth فقط از public append boundary استفاده می‌کند.
- Mutation + `AuditService.append(tx, event)` در یک transaction؛ failure باید rollback کند. Trigger append-only update/delete/truncate موجود حفظ و در test clone assert شود.
- `requestId` در Audit schema موجود است: Nest request context را آنجا بنویسد. Event allowlist: actor, role snapshot, action, entity, outcome, changed field names. نه OTP، raw token، full phone، national ID، message/file text، signed URL یا request body.
- `ip_hash` فعلی SHA-256 ساده است و در مدل session/audit ذخیره می‌شود؛ این pseudonymization برگشت‌پذیری حدس‌پذیر دارد. پیشنهاد: HMAC-SHA-256 با key جدا و `ip_hash_key_id` version. چون `ip_hash` همچنان ۶۴ hex می‌ماند، فقط key id column جدید لازم است؛ برای `sessions` و `audit_events` additive migration. رکوردهای قدیمی را به‌صورت null/legacy class علامت بزنید؛ trigger append-only را دور نزنید و audit قدیمی را update نکنید.
- Retention، لنگر WORM، خروجی ممیزی و PII retention تصمیم حقوقی/مالک است؛ five-year retention در Security doc پیشنهاد است، نه policy مصوب این مرحله.

### ۶.۲ خطا، log و health

- خطای داخلی Nest/Fastify/Prisma به stable code map شود؛ stack trace فقط logger داخلی با redaction و محدودیت دسترسی. Client فقط فارسی عمومی + code + request ID دریافت کند.
- `Retry-After` به‌صورت seconds؛ body 429 نباید bucket/key یا شمارهٔ کامل را لو دهد.
- Log ساختاریافته: timestamp, service, env, request_id, route template, status, latency, error code. کوکی، `Set-Cookie`, OTP, `Authorization`, phone, challenge code, `DATABASE_URL`, SMS provider response و full DB exception redacted.
- `/health/live` بدون dependency؛ `/health/ready` فقط dependencyهای واقعاً mandatory و پاسخ sanitized؛ هیچ DSN/نسخهٔ دقیق کتابخانه/مسیر داخلی چاپ نشود.
- `no-store` برای OTP, session, logout, active-role؛ no-cache برای sensitive response و `Referrer-Policy`/security headers در proxy/web طبق architecture.

## ۷. مرز تأیید و پذیرش امنیتی

| Gate | شرط عبور قبل از production/cutover |
|---|---|
| Secret | key مشترک بین instanceها، no-default, rotation/incident procedure، test env جدا |
| OTP | anti-enumeration، one-time consume concurrent، cross-replica, locked/expired, no OTP in logs/JSON |
| Rate limit | multi-instance atomic, Redis outage=fail-closed، `Retry-After`, trusted proxy addresses |
| Session | cookie HTTPS flags، revoked/expired/status checks، replay after logout=401، idle/absolute policy |
| CSRF | no/mismatch token=403، invalid Origin=403، CORS exact origin، legacy window explicitly bounded |
| RBAC/IDOR | endpoint-level negative matrix، cross-user/role tests، query scope و 404/403 semantics |
| Audit | transaction rollback on audit failure، append-only trigger، request id، no secrets/PII |
| Errors/logs | 5xx generic، header/body redaction، no secrets in health, browser-facing client errors safe |
| Schema | هر migration additive, reviewed, fresh DB + restore clone؛ هیچ production `migrate reset` |

## ۸. وضعیت/موارد باز پس از CTO Review

- **تأییدشده:** D-11 OTP key rotation؛ D-10 shared rate-limit architecture فقط در سطح معماری و بدون مجوز خرید. Redis/Secret Manager همچنان انتخاب و provisioning نشده‌اند.
- **مشروط:** D-09 CSRF keying/Origin/client transition؛ شرط دقیق CTO هنوز ثبت نشده است. D-08 session/cookie policy نیز مشروط و وابسته به انتخاب مالک محصول است.
- **مالک محصول:** D-04 Option C (Register/Login مستقل) در FP-005 مصوب؛ implementation و profile/Terms/KYC fields هنوز gated. D-07 OTP TTL/resend/rate/verify/UX/SMS cost و D-08 session idle/absolute/remember-me/re-auth همچنان نیازمند تصمیم مالک محصول‌اند.
- **CTO/قرارداد:** D-02 API error catalog/version alignment؛ D-06 403/404 تأیید شده؛ D-05 static catalog تأیید شده، ولی هر wire-code mapping باید صریح ثبت شود.
- **زیرساخت/امنیت:** host/region، Secret Manager، TLS/proxy/CORS origins، backup/PITR/WORM، monitoring/log retention و actual provider هنوز انتخاب نشده‌اند؛ صرفاً cost/technical drivers‌اند.

تا زمان بسته‌شدن شروط/تصمیم‌ها و امضای مجوز اجرایی جداگانه، هیچ پیشنهاد این سند policy تولیدی یا مجوز package/schema/service تلقی نمی‌شود.
