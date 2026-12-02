# FP-003 — برنامهٔ مهاجرت NestJS با Fastify Adapter

**پروژه:** FRANCHISE PLUS
**وضعیت تصمیم معماری:** مصوب Product Owner طبق دستور FP-003
**وضعیت این مأموریت:** فقط برنامه‌ریزی؛ **هیچ کدی تغییر نکرده است**
**مخزن بررسی‌شده:** `/home/user/franchise-plus-platform`، شاخهٔ `phase2/auth-ui`، HEAD=`87608295f408e29c341665820db9f7be623e3a60`
**مبنای تحلیل:** working tree محلی موجود، شامل تغییرهای commit‌نشدهٔ قبلی؛ این برنامه آن تغییرها را تأیید، commit یا reset نمی‌کند.

> این سند تنها خروجی FP-003 است. در این مأموریت package نصب/حذف نشد، فایل موجودی تغییر نکرد، Schema یا migration ایجاد/اجرا نشد، endpoint/Frontend دست‌کاری نشد و هیچ تست یا build جدیدی اجرا نشد. اجرای مهاجرت تا تأیید کتبی CTO ممنوع است.

## ۱. تصمیم معماری مصوب

معماری مقصد طبق دستور CTO/Product Owner:

- **Backend framework:** NestJS
- **HTTP platform:** Fastify درون NestJS با `FastifyAdapter`؛ Fastify مستقل، root application نخواهد بود.
- **ORM:** Prisma
- **Database:** PostgreSQL
- **API:** REST، پایهٔ `/api/v1`
- **Pattern:** Modular Monolith؛ یک سرویس/API با مرزهای ماژولی روشن، نه مجموعهٔ microserviceها
- **Frontend:** Next.js + React + TypeScript فعلی؛ خارج از اجرای این برنامه

دستور FP-003 جایگزین انتخاب Fastify مستقل به‌عنوان چارچوب اصلی Backend است؛ **Fastify به‌عنوان adapter و موتور HTTP باقی می‌ماند**. این مصوبه انتخاب میزبان، Redis، SMS provider، فضای ذخیره‌سازی، CI، ساختار monorepo، تغییر سیاست OTP/session، یا مجوز انتشار نیست.

## ۲. وضعیت واقعی کد و اسناد بررسی‌شده

### ۲.۱ فایل‌های اجرایی و داده

| فایل/مسیر بررسی‌شده | واقعیت فعلی و نکتهٔ مهاجرت |
|---|---|
| `api/server.js` | سرویس مستقل Fastify 5.12.8؛ `createServer()`، `preHandler` احراز نشست، handler خطا و پنج route محلی Auth. `main()` فقط `NODE_ENV=development` را می‌پذیرد و روی `127.0.0.1` گوش می‌دهد؛ `createServer()` نیز فقط development/test را می‌پذیرد. درون‌کدهای route، تراکنش‌های Prisma، OTP، کوکی و audit با هم آمیخته‌اند و باید به Controller/Service/Guard منتقل شوند. |
| `api/authz.js` | `authorize()` مستقل از Nest است؛ از `request.auth` و `request.server.prisma` استفاده می‌کند، نقش/permission، مالکیت و تخصیص کارشناس را می‌سنجد. permissionها برای پنج نقش در `DEFAULT_ROLE_PERMISSIONS` ثابت‌اند. نگاشت به Guard/Policy لازم است؛ dynamic model lookup و تفاوت 403/404 با قراردادها باید بررسی شود. |
| `api/audit.js` | `writeAuditEvent(tx, request, event)`؛ نوشتن رکورد در همان transaction، هش SHA-256 برای IP و شناسهٔ نشست، ثبت actor/action/entity/result و before/after/changedFields. این مرز transaction و append-only باید حفظ شود؛ به AuditService وابسته به Auth تبدیل نشود. |
| `api/sms-adapter.js` | فقط adapter صریح `mock-only`؛ پیام‌ها و OTP را در حافظه نگه می‌دارد و SMS ارسال نمی‌کند. مدل port/provider برای DI قابل استفاده است؛ این adapter نباید در production قابل انتخاب باشد. |
| `api/auth.test.js` | ۱۴ آزمون Node `node:test` با PostgreSQL واقعی و `Fastify.inject`; DB نام‌گذاری‌شده با suffix `_test` اجباری، migration set و نقش‌های seeded را کنترل می‌کند. این suite characterization مهم است؛ نباید حذف یا تعداد/رفتارش در سکوت کم شود. |
| `lib/api.ts` | Client فعلی با `NEXT_PUBLIC_API_BASE` و `credentials: 'include'`; مسیرهای unversioned، JSON مستقیم، فیلدهای camelCase و شکل پاسخ فعلی را انتظار دارد. اعتبارسنجی پاسخ و `ApiError`/Retry-After دارد. Frontend در این مأموریت تغییر نمی‌کند؛ نسخه‌بندی API باید compatibility را صریحاً پوشش دهد. |
| `prisma/schema.prisma` | ۸ مدل: `User`, `Role`, `UserRole`, `Session`, `OtpChallenge`, `AuditEvent`, `Industry`, `SupportCase`. PostgreSQL، tokenHash، role فعال، challenge hash/attempts و audit append-only را پشتیبانی می‌کند. این مدل foundation/auth است، نه full business schema مستندات. |
| `prisma/migrations/` | چهار migration موجود: `20261121000000_phase2_foundation`, `20261121120000_auth_api_slice`, `20261121130000_auth_rbac_cases`, `20261121140000_seed_system_roles`. Migration اول قیدها و trigger append-only audit را می‌سازد؛ دو migration بعدی فیلدهای auth/RBAC و `support_cases` را اضافه می‌کنند؛ آخری نقش‌های سیستمی را seed می‌کند. FP-003 هیچ migration تازه‌ای نمی‌سازد یا اجرا نمی‌کند. |
| `package.json` | `fastify: 5.12.8`, `@prisma/client/prisma: 6.19.3`, Next/React/TypeScript، Vitest/Testing Library و `tsx` حاضرند. `@nestjs/*`, `@nestjs/platform-fastify`, `@nestjs/config`, `@nestjs/testing`, Swagger، Redis client و Playwright در manifest فعلی نیستند؛ `engines` نیز تعریف نشده است. نسخه و سازگاری پکیج‌های مقصد باید در اجرای مجاز جداگانه بررسی و سپس lockfile تغییر کند. |

### ۲.۲ رفتار فعلی که باید قبل از port characterization شود

- **OTP:** شش رقم با `crypto.randomInt`; HMAC-SHA256 برای `codeHash`; مقایسهٔ زمان‌ثابت؛ challenge به شماره/هدف مقید؛ انقضای فعلی ۵ دقیقه؛ حداکثر پنج تلاش؛ درخواست تازه challenge قبلی را در transaction باطل می‌کند؛ PostgreSQL advisory lock درخواست‌های هم‌زمان را serial می‌کند؛ verify با compare-and-set فقط یک‌بار challenge را مصرف می‌کند.
- **راز HMAC OTP:** `otpSecret` فعلاً به‌طور پیش‌فرض با `crypto.randomBytes(32)` در هر process ساخته می‌شود. برای بیش از یک replica، چالشی که process A ساخته، در process B با secret دیگری قابل verify نخواهد بود. در مقصد secret ثابت/نسخه‌دار از Config/Secret Store لازم است؛ این نکته blocker امنیتی پیش از هر اجرای چندپردازه است.
- **Rate limit فعلی:** `Map` در حافظهٔ همان process؛ window پیش‌فرض ۶۰ ثانیه؛ limitهای پیش‌فرض pair(IP+phone)=۵، phone=۵ و IP=۲۰. `Retry-After` از counterها ساخته می‌شود. restart یا replica دیگر این شمارنده‌ها را نمی‌بیند؛ نرخ عملیاتی واقعی با تعداد replica تغییر می‌کند.
- **اختلاف سیاست نرخ/OTP:** `SECURITY_AND_ACCESS_CONTROL.md` و `API_SPECIFICATION.md` سقف‌های ساعتی را پیشنهاد/قرارداد می‌کنند، اما کد فعلی پنجرهٔ یک‌دقیقه‌ای دارد. TTL کد در کد ۵ دقیقه است، در سند امنیت ۱۲۰ ثانیه پیشنهاد شده؛ resend UI برابر ۶۰ ثانیه است. این‌ها را بدون تصمیم CTO/مالک یکسان فرض نکنید.
- **نشست:** raw token تصادفی ۳۲ بایتی در کوکی `fp_session`; فقط SHA-256 tokenHash در DB؛ expiry فعلی ۱۲ ساعت؛ middleware فعلی session، user status، expiry/revocation و عضویت نقش فعال را از DB دوباره می‌خواند. Cookie فعلی `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=12h` دارد؛ `Secure` فقط وقتی `NODE_ENV=production` افزوده می‌شود، اما API production را اصلاً اجرا نمی‌کند. سیاست Security doc (`__Host-fp_sid`, idle/absolute متفاوت) با رفتار جاری یکی نیست.
- **ساخت حساب/نقش:** پس از verify شمارهٔ ناشناس، کد فعلی `APPLICANT` می‌سازد و حساب را فعال می‌کند؛ حساب تک‌نقشی همان نقش را فعال می‌کند؛ چندنقشی با activeRole خالی شروع می‌شود. API Spec در مقابل `POST /auth/register` با role/name/terms دارد؛ ثبت‌نام و auto-provision رفتارهای همسان/جایگزین فرض نمی‌شوند.
- **انتخاب نقش:** `POST /api/me/active-role`; فقط عضویت معتبر و revokeنشده پذیرفته می‌شود؛ تغییر session در transaction و audit می‌شود؛ انتخاب نقش تکراری 409 است. این endpoint در جدول مسیرهای Auth سند API Spec ثبت نشده است.
- **خروج:** revoke سروری در DB، ثبت audit و پاک‌کردن cookie؛ همان کوکی پس از خروج باید 401 بگیرد. خطای audit موجب rollback عملیات و پاک‌کردن cookie با پاسخ 503 می‌شود.
- **RBAC:** نقش فعال از session/DB می‌آید؛ permission، owner و expertAssignment در helper بررسی می‌شوند. برای owner/assignment نامعتبر، helper فعلی 403 می‌دهد؛ API Spec برای منبع خارج از دامنهٔ مشاهده 404 را مقرر می‌کند. تست‌های فعلی به helper روی `support_cases` وصل‌اند؛ API کسب‌وکار کامل هنوز وجود ندارد.
- **Audit:** eventهای OTP fail/lock، login، تغییر active role و logout در transaction نوشته می‌شوند. migration قید append-only دارد. هش IP فعلی SHA-256 ساده است؛ برای threat/privacy و هم‌خوانی با سیاست امنیت، تصمیم دربارهٔ HMAC/کلید و نگهداشت لازم است.

### ۲.۳ ده سند اصلی بررسی‌شده و وضعیت کلی

1. `docs/PROJECT_MASTER.md`
2. `docs/PROJECT_ROADMAP.md`
3. `docs/TECHNICAL_ARCHITECTURE.md`
4. `docs/DATABASE_SCHEMA.md`
5. `docs/API_SPECIFICATION.md`
6. `docs/SECURITY_AND_ACCESS_CONTROL.md`
7. `docs/UI_UX_DESIGN_SYSTEM.md`
8. `docs/TESTING_AND_ACCEPTANCE.md`
9. `docs/DEVELOPER_EXECUTION.md`
10. `docs/DEPLOYMENT_AND_OPERATIONS.md`

نکته‌های مرجع: `TECHNICAL_ARCHITECTURE.md` در بخش‌های ۵–۶ مرزبندی ماژولار و NestJS را می‌گوید؛ `API_SPECIFICATION.md` در بخش‌های ۲–۳ `/api/v1`, envelope, error codes, pagination, idempotency و مسیرهای Auth را تعریف می‌کند؛ `SECURITY_AND_ACCESS_CONTROL.md` بخش‌های ۷ و ۱۲–۱۳ نشست، CSRF، OTP، Rate Limit و secrets را پوشش می‌دهد؛ `DEPLOYMENT_AND_OPERATIONS.md` بخش ۸ مسیرهای `/health/live` و `/health/ready` را تعریف می‌کند. همهٔ statusهای «هیچ API/تستی وجود ندارد» در اسناد با working tree کنونی به‌روز نیستند؛ برنامهٔ تطبیق در بخش ۹ است.

## ۳. قابل‌استفادهٔ مجدد و نیازمند بازطراحی

| جزء | قابل‌استفادهٔ مجدد | بازطراحی/بازبینی لازم |
|---|---|---|
| قواعد OTP | نرمال‌سازی خالص شماره، digest HMAC، compare زمان‌ثابت، expiration/attempts، advisory lock و consume اتمیک؛ به‌عنوان رفتار مرجع | انتقال route handlerها به `OtpService`; secret مشترک و پیکربندی امن؛ توزیع Rate Limit؛ سیاست TTL/limits/anti-enumeration طبق قرارداد مصوب |
| Sessions/Cookie | مدل `Session`, token hash، lookup/revoke، پاک‌کردن cookie و تست‌های revoke | `SessionService`, Guard و `FastifyReply` cookie helper؛ تعیین `__Host`/`Secure`/SameSite/CSRF و lifetime پیش از تغییر قرارداد |
| Roles/RBAC | membership check، single-role auto activation، multi-role selection، default permission behavior به‌عنوان characterization | Nest Guards/Policies; خروج از generic dynamic Prisma lookup به policy/queryهای دامنه‌ای؛ permission vocabulary و status 403/404 باید هم‌راستا شوند |
| Audit | مدل `AuditEvent`, event shape، hash fields، append-only trigger و transaction semantics | `AuditService` با `Prisma.TransactionClient`; مدیریت خطای audit و request id در contract؛ hash IP و retention باید بازبینی شود |
| SMS | interface رفتاری و mock-only adapter | DI token/provider با mock فقط dev/test؛ هیچ SMS واقعی یا provider در این مهاجرت بدون تأیید وارد نشود |
| Database | Schema/migrations فعلی و `PrismaClient` تولیدشده | lifecycle مدیریت‌شده با `PrismaService`; هیچ field/table migration تا تصمیم و مجوز جدا لازم نیست |
| Tests | ۱۴ assertion/سناریوی API و ۱۷ تست UI به‌عنوان regression baseline | ساخت test application با Nest + `FastifyAdapter`; حفظ guard DB `_test`; افزودن browser/contract/cluster tests |
| API/Frontend | `ApiError`, parse Retry-After و اعتبارسنجی محلی پاسخ در `lib/api.ts` | path/version, DTO snake_case، envelope، error codes و CSRF bootstrap با Next هماهنگ شود؛ این تغییر در FP-003 اجرا نمی‌شود |
| Framework lifecycle | Fastify به‌عنوان HTTP engine و PostgreSQL/Prisma integration | `Fastify()` standalone, hooks و `reply` handlerها به Nest Controller/Service/Guard/Filter/Interceptor/DI تبدیل شوند؛ middleware Express استفاده نشود |

## ۴. ساختار مقصد NestJS

### ۴.۱ جای فایل‌ها

برای کاهش دامنه و حفظ Next.js در ریشه، **پیشنهاد اولیه** این است که Backend ابتدا در `api/src/` ساخته شود؛ انتقال کل repo به `apps/api`/`apps/web`، پکیج‌سازی monorepo و تغییر basePath پروژهٔ وب، موضوع جدا و نیازمند تأیید است. معماری منطقی همچنان Modular Monolith است؛ مسیر پوشه به‌تنهایی مرز ماژول محسوب نمی‌شود.

```text
api/
  src/
    main.ts
    app.module.ts
    config/
      configuration.ts
      validate-env.ts
    common/
      dto/
      decorators/
      filters/api-exception.filter.ts
      interceptors/response-envelope.interceptor.ts
      interceptors/request-id.interceptor.ts
      security/csrf/
      security/cookies/
    database/
      database.module.ts
      prisma.service.ts
    modules/
      auth/
      otp/
      sessions/
      users/
      roles/
      audit/
      health/
  test/
    auth.e2e-spec.ts
    api-contract.e2e-spec.ts
```

در هر ماژول دامنه، ساختار پیشنهادی سند معماری حفظ شود: `api/` برای Controller/DTO/mapper، `application/` برای use case، `domain/` برای قواعد، `infra/` برای Prisma/adapters، و `public.ts` تنها سطح import بین ماژول‌ها. قاعدهٔ dependency یک‌طرفه باشد؛ Audit به Auth import نکند، و هیچ ماژولی به جدول مالک ماژول دیگر مستقیماً query نزند.

### ۴.۲ ماژول‌ها، مسئولیت و تست

| ماژول | مسئولیت و Controllerها | Service/Guard/DTO | Prisma و وابستگی‌ها | تست لازم |
|---|---|---|---|---|
| `AppModule` | root composition؛ Controller تجاری ندارد | import ماژول‌ها؛ global prefix `/api/v1`; global `ValidationPipe`, exception filter و request-id | وابسته به Config/Database و تمام ماژول‌های محلی؛ بدون منطق کسب‌وکار | bootstrap، ثبت providerها، منع module cycle، مسیرهای global |
| `ConfigModule` | پیکربندی startup؛ Controller ندارد | `ConfigService`, env schema/validator؛ فهرست صریح config؛ fail-fast در env ناقص | `@nestjs/config` نامزد است ولی در manifest نیست؛ secrets از env/Secret Store، نه log | missing/invalid vars رد؛ `DEV_OTP`/mock در production رد؛ env واقعی چاپ نشود |
| `DatabaseModule` | persistence و چرخهٔ اتصال؛ Controller ندارد | `PrismaService` و unit-of-work/transaction boundary | Prisma 6.19.3 موجود؛ PostgreSQL؛ moduleها repository/adapter مالک خود را export کنند | connect/disconnect، transaction rollback، فقط DB `_test`; schema/migration status |
| `AuthModule` | `AuthController`: مسیرهای فعلی/مصوب OTP request, OTP verify, logout و session read | `AuthService` برای orchestration؛ `SessionAuthGuard`; `RequestOtpDto`, `VerifyOtpDto`; mapper از domain به API | از Otp/Sessions/Users/Roles/Audit APIهای public را مصرف کند؛ transaction واحد را صریح پاس دهد | 401/201-202 parity، verify→session، suspended/closed، cookie، OpenAPI |
| `OtpModule` | در برش فعلی Controller جدا ندارد؛ endpointها در AuthController طبق قرارداد | `OtpService`, `IranianMobileNormalizer`, `OtpRateLimitService`, `SmsSender` token, `MockSmsAdapter`; DTOهای OTP در Auth API | `OtpChallenge` از Prisma؛ Config برای pepper; Audit و RateLimit provider; SMS provider فقط mock | normalization، digest/timing-safe، expiry، lock، consume-once، concurrent request/verify، cross-replica secret |
| `SessionsModule` | برای برش فعلی Controller مستقل لازم نیست؛ مدیریت endpointهای sessions API Spec deferred | `SessionService`, `CookieManager`, `SessionAuthGuard`; revoke/lookup/expiry | `Session`, `User`, `UserRole`, `Role`; وابسته به Database/Roles/Audit؛ از cache برای session validity استفاده نشود مگر invalidation فوری اثبات شود | token hash، invalid/expired/revoked، multi-role session، logout، session fixation policy |
| `UsersModule` | API Spec مسیر read account را `GET /auth/session` می‌نامد؛ در برش اولیه projection از AuthController فراخوانی می‌شود؛ Controller مستقل فقط با route contract جدا | `UsersService`, `UserRepository`, response projection؛ `SessionAuthGuard` | `User`/`UserRole`; ورودی identity از session، نه `user_id` بدنه | ناشناس 401، projection allowlist، suspended/deleted، هیچ فیلد حساس خارج از DTO |
| `RolesModule` | candidate controller برای انتخاب role فعال؛ مسیر جدید هنوز در API Spec نیست و تا تصمیم CTO ثبت‌نشده می‌ماند | `RolesService`, `ActiveRoleGuard`, `PermissionGuard`; DTO پیشنهادی `role_code` فقط پس از approval | `Role`, `UserRole`, `Session`; `activeRoleId` در DB حقیقت؛ Audit برای تغییر؛ permission map فعلی فقط parity | فقط نقش واگذار‌شده، duplicate/current، revoke در میانهٔ درخواست، concurrency و audit |
| `AuditModule` | در برش فعلی write-only داخلی؛ Controller خواندن admin audit در آینده و scope جدا | `AuditService.append(tx,event)`؛ ساخت audit context؛ بدون controller برای Auth | `AuditEvent`; `Prisma.TransactionClient` را از caller بگیرد تا business change و audit atomic باشند؛ هیچ import به Auth | eventهای 14-test، failure rollback، append-only trigger، no secrets/OTP/token، concurrent events |
| `HealthModule` | `GET /health/live` و `GET /health/ready`، خارج از `/api/v1` مطابق deployment doc | `HealthService`; لایونِس بدون وابستگی؛ readiness probe | `live` بدون DB؛ `ready` ابتدا PostgreSQL؛ Redis/S3 فقط بعد از تصمیم و فعال‌شدن موردنیاز بررسی شوند | healthy/unavailable، timeout، payload بدون DSN/secret/library version، readiness behavior |

**Fastify/Nest bootstrap:** در اجرای مجاز، Nest با `FastifyAdapter` ساخته می‌شود؛ cookie/security plugins باید قبل از آماده‌شدن routeها ثبت شوند و از middlewareهای Express (`cookie-parser`, Express-specific middleware) استفاده نشود. `FastifyAdapter` و pluginهای انتخابی باید با Fastify 5.12.8 و نسخه‌های هم‌قفل `@nestjs/core/common/platform-fastify` سازگاری‌سنجی شوند؛ نسخهٔ package تا قبل از آن حدس زده یا نصب نمی‌شود. `bodyLimit` فعلی 16 KiB باید به config/DTO محدودیت‌ها منتقل شود، مگر آن‌که contract فایل/پیام دیگری اجازه دهد.

### ۴.۳ کاتالوگ کامل ماژول‌های Modular Monolith

مرز و مالکیت ماژول‌های زیر از `docs/TECHNICAL_ARCHITECTURE.md`، §۵ آمده است؛ جهت وابستگی فقط جایی قطعی ذکر شده که همان سند مشخص کرده است. برای موارد فاقد dependency صریح، تصمیم‌سازی/آزمون معماری در مرحلهٔ طراحی لازم است و این برنامه dependency تازه‌ای را به‌عنوان واقعیت جا نمی‌زند. آزمون‌های آیندهٔ جدول، **پیشنهاد پذیرش** هستند و وجود پیاده‌سازی/تست فعلی را ادعا نمی‌کنند. ماژول‌های M02–M13 و زیرساخت‌های outbox/idempotency بیرون از Auth slice این FP هستند و هرکدام scope، schema/migration، privacy review و approval جدا می‌خواهند.

| شناسه / ماژول | مسئولیت و مالکیت داده طبق معماری | وابستگی/جهت مجاز ثبت‌شده | آزمون و معیار پذیرش پیشنهادی |
|---|---|---|---|
| M00 `Platform` | پیکربندی، سلامت، outbox، idempotency؛ مالک planned `outbox_events` و `idempotency_keys` (این جدول‌ها در Prisma فعلی نیستند) | سرویس زیرساختی؛ نباید به منطق دامنه وابسته شود؛ dependency داخلی دقیق نیازمند design است | تراکنش دامنه و outbox اتمیک؛ مصرف/retry بدون گم‌شدن؛ key تکراری با body یکسان/متفاوت؛ health بدون افشای secret؛ concurrent requests |
| M01 `Identity & Access` | حساب، نقش، نشست و OTP؛ `users`, `roles`, `user_roles`, `sessions`, `otp_challenges` | Auth slice به Platform/Database تکیه می‌کند؛ dependencyهای دامنه‌ای دیگر در سند مشخص نشده‌اند | ۱۴ سناریوی موجود Auth حفظ شود؛ OTP/session/revocation/CSRF/RBAC منفی و multi-instance طبق §§۵،۷،۸؛ عدم پذیرش role spoof |
| M02 `Profiles` | پروندهٔ گیرنده، سازمان/اعضای آن، پروندهٔ واگذارکننده و مناطق هدف | dependency صریح در سند ثبت نشده؛ شناسه/سطح public API با M01/M03 پیش از اجرا تثبیت شود | owner/member boundary، دسترسی cross-user/organization، validation فیلد و PII masking؛ هیچ query مستقیم از ماژول دیگر |
| M03 `Verification & Documents` | پرونده و شواهد احراز، مدارک و دسترسی به فایل؛ مالک دسترسی فایل | فایل خصوصی را فقط از boundary عمومی خود ارائه کند؛ M05 به این ماژول وابسته است؛ جهت‌های دیگر نیازمند design | نقش/تخصیص مجاز، دسترسی به مدرک کاربر دیگر رد شود، signed URL کوتاه‌عمر، MIME/size، audit و حذف URL/PII از log |
| M04 `Taxonomy` | صنایع و مناطق (`industries`, `regions`) | M05 و M07 از public API آن مصرف می‌کنند؛ dependency خروجی دیگری ثبت نشده | hierarchy/reference integrity، فیلتر و pagination؛ code ناشناخته کنترل‌شده و بدون شکستن client |
| M05 `Brand Catalog` | برند رسمی، پیشنهاد برند، فرصت، version و publication event | وابسته به M04 و M03؛ هر دسترسی فقط از public API؛ publication فقط توسط نقش مصوب | proposal/review/publish lifecycle، unauthorized publish ممنوع، نسخه‌گذاری، فقط `PUBLISHED` در API عمومی، فیلد خصوصی حذف |
| M06 `Applications` | درخواست همکاری، تاریخچهٔ وضعیت و outcome | وابسته به M05 و M02 | state transition معتبر، یکتایی/Idempotency طبق قرارداد، owner isolation، event/audit اتمیک، outcome فقط با مجوز |
| M07 `Matching` | پیکربندی، اجرا و نتیجهٔ تطبیق | وابسته به M06، M05، M02 و M04 | اجرای تکرارپذیر روی config version، reason/explanation trace، عدم دسترسی به رکورد/فیلد غیرمجاز، stale inputs و concurrency |
| M08 `Messaging & Negotiation` | گفتگو، شرکت‌کنندگان، پیام/پیوست، جلسه و قرارداد | وابسته به M06؛ بازشدن گفتگو تابع outcome/پذیرش مصوب است | فقط شرکت‌کنندگان مجاز، گفتگو پیش از acceptance بسته، IDOR/پیوست خصوصی رد، message idempotency و audit |
| M09 `Billing` | invoice/lines، payment attempts، refunds، reconciliation و ledger | از M06 فقط event `application.outcome_recorded` و public API؛ **خواندن مستقیم** `applications` یا `outcomes` ممنوع | callback تکراری، مبلغ ناهم‌خوان، verify/timeout، idempotency، double-entry/ledger reconciliation و rollback تراکنش |
| M10 `Revenue Products` | subscription, consulting, ad slots/campaigns | وابسته به M09؛ وابستگی مستقیم بیرونی دیگر ثبت نشده | تغییر وضعیت subscription/booking/campaign، billing events، منع حدس price، idempotency و مرز دسترسی نقش مالی |
| M11 `Staff & Audit` | تخصیص کارشناس، مجوز موردی و `audit_events` | به ماژول‌های دارای پرونده نیاز دارد؛ دسترسی از public API/event، نه query به جداول داخلی دیگر | assignment/access-grant expiry/revoke، separation of duties، audit append-only، rollback یکپارچهٔ operation+audit، no sensitive payload |
| M12 `Notifications` | اعلان درون‌برنامه و پیامک (`notifications`) | مصرف‌کنندهٔ رخدادهای ماژول‌ها؛ نباید writer مستقیم جداول دامنه شود | outbox delivery/retry/deduplication، recipient privacy، suppression و عدم وجود OTP/token در log؛ SMS provider فقط با approval جدا |
| M13 `CMS` | صفحهٔ محتوا، revision و block | جهت وابستگی ماژولی در سند تعیین نشده؛ قبل از اجرا مرزش با وب/Platform تثبیت شود | draft/publish/revision، sanitization، فقط محتوای منتشرشده به public API، حذف اطلاعات/لینک خصوصی |

**هماهنگی فنی:** در برش Auth، `ConfigModule` و `HealthModule` اجزای اجرایی Platform هستند؛ `AuditModule` boundary فنی‌ای برای append داخلی است و مالکیت نهایی `audit_events` در معماری با M11 `Staff & Audit` می‌ماند. هنگام رشد Staff، مالکیت/سطح public به M11 همگرا شود؛ جدول یا writer موازی نسازید. M01 به‌واسطهٔ این boundary audit event ثبت می‌کند، نه این‌که ماژول Auth مالک audit شود. M00/M11/M12 و هر event consumer باید بعداً با transaction/outbox طرح §۸ `TECHNICAL_ARCHITECTURE.md` هم‌راستا شوند؛ outbox در schema فعلی وجود ندارد.

### ۴.۴ نقشهٔ انتقال فایل‌ها و مرز کد

این جدول مقصد طراحی‌شده را نشان می‌دهد، نه حرکت فایل انجام‌شده. برای cutover Auth code تا زمان parity فایل‌های Fastify فعلی حذف یا بازنویسی یک‌مرحله‌ای نمی‌شوند؛ adapters قدیمی و Nest جدید نباید business logic موازی داشته باشند.

| مبدأ فعلی | مقصد/تفکیک پیشنهادی در NestJS | اقدام آتی و مرز |
|---|---|---|
| `api/server.js` — bootstrap، `createServer`, Prisma lifecycle | `api/src/main.ts`, `app.module.ts`, `database/prisma.service.ts`, `config/` | راه‌اندازی Nest از `FastifyAdapter`; تنظیم lifecycle و env؛ دیگر `Fastify()` standalone/root نباشد. |
| `api/server.js` — `POST /api/auth/request-otp`, `POST /api/auth/verify-otp` و route validation | `modules/auth/api/auth.controller.ts`; `modules/otp/application/otp.service.ts`; DTO/domain normalizer | Controller فقط transport/mapping؛ use case در service؛ routeهای legacy در `legacy-auth.controller.ts` تا پایان deprecation. |
| `api/server.js` — `preHandler`, cookie parse، session load/revoke، `GET /api/me` | `modules/sessions/{session.service,session-auth.guard,cookie-manager}.ts`; `modules/auth/api`; `modules/users` | تفکیک session authentication از user projection؛ Fastify request/reply types و cookie plugin، نه Express middleware. |
| `api/server.js` — `POST /api/me/active-role` | `modules/roles/api/roles.controller.ts`, `roles.service.ts`, guards/policy | انتقال فقط پس از ثبت مسیر canonical در API Spec؛ transaction/membership/audit حفظ شود. |
| `api/server.js` — `setErrorHandler` و پاسخ‌های ad-hoc | `common/filters/api-exception.filter.ts`, DTO validation, optional response interceptor | قرارداد status/error/envelope از OpenAPI؛ map legacy جدا، Nest/Fastify default error بیرون نرود. |
| `api/server.js` — `createRateLimiter()` و OTP counters | `modules/otp/application/otp-rate-limit.service.ts` + shared `RateLimitStore` | semantics ابتدا characterization؛ Redis/shared store یا جایگزین فقط با تصمیم/مجوز. |
| `api/authz.js` | `modules/auth`/`roles` guards و domain policy؛ ownership در repository/use case مالک منبع | `authorize()` generic Fastify helper را adapter-driven به Guard/Policy تبدیل کنید؛ entityهای domain با Prisma dynamic lookup از یک ماژول دیگر خوانده نشوند. |
| `api/audit.js` | `modules/audit` (boundary آیندهٔ M11 `Staff & Audit`) | `writeAuditEvent(tx, request, event)` به `AuditService.append(tx, event, requestContext)`؛ transaction caller، append-only و hashing بررسی/حفظ. |
| `api/sms-adapter.js` | `modules/otp/infra/sms/sms-sender.port.ts`, `mock-sms.adapter.ts` | adapter از DI token؛ mock فقط test/dev؛ provider واقعی نیازمند vendor/security approval و خارج از Auth port خودکار است. |
| `api/auth.test.js` | `api/test/auth.e2e-spec.ts` یا suite جدا با Node test runner | ۱۴ regression scenario به test Nest module + Fastify inject؛ test DB guard `_test` و PostgreSQL واقعی حفظ؛ حذف suite فعلی پس از parity و approval. |
| `prisma/schema.prisma` و `prisma/migrations/*` | ابتدا در همان مسیر؛ دسترسی از `DatabaseModule` و repositoryهای مالک | مدل و migrationهای فعلی فقط baseline؛ در گام Auth port schema-neutral بماند مگر تصمیم جدا، migration تازه ممنوع تا scope/schema approval. |
| `package.json`, lockfile | scripts/dependencies API در همین workspace یا layout مصوب monorepo | فقط بعد از approval نسخه‌های Nest/FastifyAdapter/plugin و CI packages را pin کنید؛ در FP-003 دست‌نخورده. |
| `lib/api.ts` و صفحات `app/login`, `app/account` | در مهاجرت API فعلاً خارج از backend؛ در client cutover versioned wrapper/DTO mapper در همین Frontend | فایل/Frontend فعلی حفظ؛ نسخه، envelope، CSRF و error mapping فقط در change جدا پس از contract approval. |

## ۵. برنامهٔ انتقال Auth با تطبیق رفتار

| قابلیت | محل فعلی | مقصد NestJS | رفتار لازم برای حفظ | تست قبل/بعد و ریسک |
|---|---|---|---|---|
| درخواست OTP | `api/server.js` route `POST /api/auth/request-otp` | AuthController → `OtpService.request()` | شمارهٔ معتبر، purpose، challenge تازه، قبلی‌سازی challenge فعال، SMS mock، `no-store`; رفتار enumeration و status فقط پس از contract signoff تغییر کند | موجود: تست normalization/foreign rejection و rate/concurrency. بعد: همان‌ها از Nest Fastify `inject` + contract tests. ریسک: shape/status فعلی با `/auth/otp/request` متفاوت؛ آزمون anti-enumeration |
| تأیید OTP | `api/server.js` `POST /api/auth/verify-otp` | AuthController → `OtpService.verify()` و `AuthService.login()` | HMAC + timing-safe compare، expiry/lock، consume یک‌باره، transaction و ساخت session؛ auto-create APPLICANT فعلی تغییر نکند مگر تصمیم جدا | موجود: expiry, attempts, concurrent verify, login/audit. بعد: همان‌ها + cross-replica. ریسک بالا: pepper فعلی process-local؛ باید secret مشترک امن/نسخه‌دار شود |
| نرمال‌سازی شمارهٔ ایرانی | `normalizeIranianMobile` در `api/server.js`; مشابه در `lib/api.ts` | pure domain function در `OtpModule` + DTO transformation | ارقام فارسی/عربی/لاتین، 09، `+98`, `0098`, حذف فاصله/خط تیره/پرانتز؛ فقط الگوی E.164 ایران؛ رفتار backend مرجع بماند | موجود: `Iranian phone formats...`; بعد: unit + route validation با همهٔ representationها و foreign numbers. ریسک: دو پیاده‌سازی drift نکنند |
| Rate limit درخواست | `createRateLimiter()` در `api/server.js`, حافظهٔ یک process، pair/phone/IP | `OtpRateLimitService` روی `RateLimitStore` مشترک؛ Redis atomic script نامزد پیشنهادی | ابتدا exact current semantics/limits/headers را در compatibility behavior نگه‌دار؛ تغییر window/counters نیازمند تصمیم است | موجود: per-IP+phone و IP across numbers. بعد: آزمون چند Fastify/Nest instance، atomic burst/race, TTL, `Retry-After`, Redis failure. ریسک: process-local limiter قابل bypass؛ policy docs با کد اختلاف دارد |
| نشست سمت سرور | Fastify `preHandler` در `api/server.js`؛ `Session` و `UserRole` در schema | `SessionService` + `SessionAuthGuard` | raw token فقط در cookie، DB tokenHash، expiry/revocation/user status و role assignment از DB در هر request؛ نقش حذف‌شده نباید فعال بماند | موجود: unauthorized, login, role, logout, concurrent verify. بعد: expired/revoked/unknown session + second app instance. ریسک: session TTL و idle policy با سند امنیت متفاوت |
| Cookie security | `setSessionCookie`, `clearSessionCookie`, `readCookie` در `api/server.js` | `CookieManager` با `FastifyRequest/FastifyReply` و cookie plugin سازگار | HttpOnly, SameSite, Path, Max-Age, clear on logout و Secure در HTTPS؛ در dev/test نیز production-only flag فعال نشود | موجود: cookie parse/HttpOnly/SameSite/clear. بعد: header tests و HTTPS browser test. ریسک: نام فعلی `fp_session` در برابر `__Host-fp_sid` مستند؛ Secure/CSRF و lifetime نیازمند تصمیم |
| دریافت حساب/نقش‌ها | `GET /api/me` در `api/server.js`; type guard در `lib/api.ts` | `AuthController` → `UsersService` + `RolesService`; candidate canonical `GET /api/v1/auth/session` طبق API Spec | user/roles/active role فقط از session و DB؛ خروجی allowlist‌شده و `no-store` | موجود: 401 no-session, single/multi-role response. بعد: contract, membership revoke, projection/no sensitive fields. ریسک: API Spec از `actor/roles/permissions/profiles` می‌خواهد و current از `user/roles/activeRole`؛ سازگاری کلاینت لازم |
| نقش‌های واگذارشده | `request.auth.roles`; `DEFAULT_ROLE_PERMISSIONS` در `api/authz.js`; role seeds migration | `RolesService`, `PermissionGuard`, `ActiveRoleGuard` | assigned roles فقط از membership revokeنشده؛ هیچ role از body/header برای authorization پذیرفته نشود؛ single-role auto-activation حفظ شود | موجود: single role، existing role، unassigned role denied، permission denied. بعد: matrix role × permission + role revoke concurrency. ریسک: permission codes در کد با security/API spec یکسان نیستند؛ جدول role_permissions وجود ندارد |
| انتخاب نقش فعال | `POST /api/me/active-role` در `api/server.js`; type client در `lib/api.ts` | candidate `RolesController`/`RolesService`; route canonical باید پیش از اجرا در API Spec تصویب شود | membership verification در transaction، optimistic update session، duplicate=409، before/after audit؛ active role server-side | موجود: `role selection only accepts assigned roles and rejects duplicates`. بعد: concurrent role change, revoked membership, session-expired, API contract. ریسک: endpoint رسمی فعلی در API Spec وجود ندارد |
| خروج و لغو نشست | `POST /api/auth/logout` | AuthController → `SessionService.revokeCurrent()` | revoke فقط session current، audit در همان transaction، cookie clear حتی در مسیر خطای audit طبق رفتار characterization؛ پس از خروج همان token=401 | موجود: logout revokes session/cookie/audit + no-session logout. بعد: repeated/concurrent logout, replay old cookie. ریسک: current `200 {loggedOut:true}` در برابر spec `204` |
| Audit Event | `api/audit.js`; فراخوانی از OTP, login, role change, logout | `AuditModule`؛ caller transaction را به `append(tx,event)` می‌دهد | event و data shape، actor role، request purpose، before/after/changedFields؛ no OTP/raw token; audit failure باید transaction semantics حفظ کند | موجود: audit assertions در login, role, logout, failed/locked OTP. بعد: transaction rollback when audit fails; DB trigger rejects update/delete/truncate. ریسک: hash سادهٔ IP، audit details PII/retention؛ تصمیم امنیت لازم |
| RBAC، مالکیت و تخصیص | `api/authz.js`; تست‌های helper + persisted `support_cases` | SessionAuthGuard → ActiveRole/Permission guards؛ ownership check در repository/use case مربوط به هر domain؛ policyهای case-specific | deny-by-default؛ role permission، owner و expert assignment مستقل؛ DB query هم در scope بازیگر محدود شود؛ کنترل UI مرجع امنیت نیست | موجود: permission denied و owner/expert assignment. بعد: endpoint-level RBAC-negative, no cross-user record, no bytes/fields leak. ریسک: helper فعلی 403 برای foreign owner و API Spec 404؛ رفتار تا تصمیم حفظ و سپس تغییر نسخه‌دار شود |

### ۵.۱ رفتارهایی که نباید در port مخفیانه عوض شوند

- OTP TTL فعلی، تعداد تلاش، cooldown و rate-limit thresholdها؛ باید ابتدا parity ثابت شود؛ اختلافشان با اسناد به‌عنوان تصمیم جدا ثبت می‌شود.
- ساخت خودکار Applicant در verify؛ افزودن نقش‌های دیگر، رفتار register و terms consent با API Spec یکی نیست.
- Cookie name/lifetime و پاسخ/خطاهای فعلی؛ تصمیم دربارهٔ استاندارد جدید باید از مسیر versioned API یا deprecation اعلام شود.
- خطای 403/404 مالکیت و permission/error codes؛ هیچ تغییر امنیتی یا قراردادی در legacy routes بدون تأیید CTO انجام نشود.
- Fail-closed در صورت خرابی Audit/OTP persistence و اتمیک بودن challenge/session/audit.

## ۶. استانداردسازی API و سازگاری Frontend

### ۶.۱ قرارداد مرجع و اختلاف‌های موجود

`API_SPECIFICATION.md` پایهٔ `/api/v1`، JSON، نام‌گذاری `lower_snake_case`, `X-Request-Id`, success envelope با `data`, pagination و error envelope با `error.code/message/fields/request_id` را توصیف می‌کند؛ API فعلی مسیرهای unversioned، body/responseهای camelCase و پاسخ مستقیم دارد. `TECHNICAL_ARCHITECTURE.md` در بخش ۸.۵ نمونهٔ error/meta دیگری (`meta.requestId`) می‌آورد؛ این نمونه باید با قرارداد API Spec یکسان شود، نه این‌که دو قالب هم‌زمان پیاده‌سازی شوند.

### ۶.۲ نگاشت پیشنهادی مسیرها (نیازمند تصویب contract)

| مسیر فعلی | مسیر v1 مطابق سند API | نکتهٔ قرارداد و ناسازگاری |
|---|---|---|
| `POST /api/auth/request-otp` | `POST /api/v1/auth/otp/request` | Spec ورودی `phone`, `purpose`, `challenge_id?`; کد فعلی `mobileE164`, `purpose`. Spec پاسخ `202`, `challenge_id`, `expires_in`, `resend_after`; کد فعلی `201`, `challengeId`, `expiresAt`, `delivery` و فقط development `devOtp`. |
| `POST /api/auth/verify-otp` | `POST /api/v1/auth/otp/verify` | Spec ورودی `challenge_id`, `code`, پاسخ verify کاربر/نقش/`session_expires_at` با cookie؛ کد فعلی `challengeId`, `code` و `{authenticated,userId}`. error codeهای `invalid_otp`/`otp_locked`/`invalid_or_consumed_challenge` باید به vocabulary مصوب نگاشت شوند. |
| `POST /api/auth/logout` | `POST /api/v1/auth/logout` | path تقریباً یکی؛ Spec `204`، فعلی `200 {loggedOut:true}` و 401 در نشست غایب. Alias قدیمی باید پاسخ فعلی را حفظ کند تا client مهاجرت کند. |
| `GET /api/me` | `GET /api/v1/auth/session` | Spec پاسخ `data.actor/roles/permissions/profiles/session_expires_at`; فعلی `data` envelope ندارد و `user/roles/activeRole` می‌دهد. سطح فیلد و active role نیازمند قرارداد صریح است. |
| `POST /api/me/active-role` | **در API Spec مسیر تعیین‌شده ندارد**؛ گزینهٔ پیشنهادی برای بررسی: `POST /api/v1/auth/active-role` | نام، DTO (`role_code` در برابر `roleCode`)، status و response باید پیش از پیاده‌سازی به OpenAPI اضافه و تأیید شوند؛ این جدول مسیر را مصوب اعلام نمی‌کند. |

API Spec مسیرهای `register`, `logout-all`, session listing/deletion, staff login, password/phone change را نیز مستند می‌کند که در کد فعلی نیستند. صرف حضورشان در سند به‌معنای scope مجاز مهاجرت Auth نیست؛ هر endpoint غیرموجود، نیازمند scope/gate جدا است. `/api/health` در تست ممیزی قبلی 404 داده بود؛ مقصد عملیاتی مستند `/health/live` و `/health/ready` است، خارج از `/api/v1`.

### ۶.۳ پاسخ، خطا، status و validation

- **موفق:** طبق API Spec، پاسخ‌های دارای body در `{ "data": ..., "meta": ... }`; فهرست‌ها `meta.pagination`; عملیات no-content از `204` فقط وقتی spec مصوب همان را می‌گوید. درخواست باید `X-Request-Id` پایدار/قابل ردیابی بگیرد؛ در error envelope `request_id` باشد.
- **خطا:** Nest exception handler واحد، internal stack/table/secret را حذف کند و کدهای پایدار را به شکل API Spec با پیام فارسی و در صورت validation، `fields[]` برگرداند. `Fastify` یا Nest default error body نباید بی‌واسطه بیرون برود.
- **HTTP status conflict:** current request OTP `201` در برابر spec `202`; current logout `200` در برابر spec `204`; current foreign owner `403` در برابر contract doc `404`; current role duplicate `409` و unassigned `403`. این‌ها را در Legacy alias حفظ کنید؛ وضعیت canonical v1 فقط بعد از تصویب behavior map عوض شود.
- **Validation:** DTOهای versioned با strict whitelist/forbid unknown fields؛ نرمال‌سازی در server domain؛ field path در خطا بر اساس نام wire snake_case. route فعلی که فیلد ناشناخته را خاموش نادیده می‌گیرد، فقط در alias قدیمی همان رفتار را حفظ کند.
- **Authentication:** `SessionAuthGuard` از cookie/Session DB؛ هیچ bearer/localStorage token جدید ساخته نشود. Auth public routes فقط OTP request/verify و registration اگر در scope جدا تأیید شود.
- **Authorization:** `ActiveRoleGuard`/`PermissionGuard` بر مبنای نقش فعال معتبر در DB؛ policy مالکیت/تخصیص در query/use case دامنه؛ client نمی‌تواند `role`, `owner_id`, `status` را تعیین کند.
- **Pagination:** برای list endpoints جدید، از API Spec پیروی شود: offset=`page/per_page` یا cursor=`limit/cursor`; ترکیب رد شود. هیچ pagination جدیدی روی Auth singleton routes لازم نیست.
- **Idempotency:** API Spec الزام هدر `Idempotency-Key` را برای listed business transitions می‌دهد. جدول `idempotency_keys` در Schema فعلی نیست؛ OTP request/verify semantics هم idempotent contract ندارند (verify single-consume با 409). افزودن persistent idempotency table یا تغییر OTP semantics scope/Schema/approval جدا می‌خواهد.
- **OpenAPI:** `docs/API_SPECIFICATION.md` قرارداد `docs/api/openapi.v1.yaml` و CI validation را وعده می‌دهد؛ فایل فعلاً حاضر نیست. در اجرای مجاز باید OpenAPI از DTO/controller contract تولید/اعتبارسنجی و تست route/status/body از آن مشتق شود. نسخهٔ OpenAPI و ابزار باید با package set Nest مصوب شود.

### ۶.۴ سازگاری موقت مسیرهای قدیمی

پیشنهاد: در cutover اولیه، `LegacyAuthController` بسیار نازک و فقط adapter به همان Serviceها باشد؛ duplicate business logic ممنوع. مسیرهای فعلی با body/status/response/cookie behavior فعلی موقتاً باقی بمانند تا `lib/api.ts` و deployment proxy به v1 تغییر کنند. Legacy routeها فقط به همان Nest serviceها ختم می‌شوند؛ دو writer مستقل یا دو DB رفتار متفاوت ساخته نشود. پس از v1 acceptance، برای legacy `Deprecation`/`Sunset` اعلام شود؛ API Spec حداقل ۹۰ روز notice را مقرر می‌کند. حذف route قدیمی فقط پس از client inventory، صفر/پایان مصرف در بازهٔ مصوب و تأیید کتبی CTO/مالک.

برای حفظ UI فعلی در اولین API cutover می‌توان old route adapter را نگه داشت؛ نسخه‌دارکردن `lib/api.ts`, snake_case mapping, envelope/errors و CSRF header، تغییر Frontend جداگانه و ممنوع در FP-003 است.

## ۷. امنیت در معماری جدید

| حوزه | طرح مقصد و قاعده | وضعیت/تصمیم لازم |
|---|---|---|
| RBAC | SessionAuthGuard، ActiveRoleGuard و PermissionGuard؛ deny-by-default؛ permission از catalog مصوب؛ role فعال فقط از Session/عضویت DB | map فعلی static است و با vocab اسناد تفاوت دارد؛ catalog و 403/404 با CTO/مالک تثبیت شود |
| مالکیت پرونده | domain repository query با owner/assignee قیدشده در `where`; عدم دسترسی بدون بازگرداندن رکورد/فیلد؛ audit برای اقدام حساس | `SupportCase` فعلی فقط fixture است؛ دامنه‌های تجاری و 403/404 نیازمند contract/gate |
| Session | DB session، 256-bit token، hash ذخیره‌شده، expiry/revoke/status در هر request، revoke فوری؛ عدم ذخیره token در localStorage/log | TTL current 12h در برابر session policy Security doc؛ تصمیم دربارهٔ idle timeout، rotation و cookie name لازم |
| CSRF | synchronizer token مقید به session در `X-CSRF-Token`, Origin allowlist, JSON-only writes, SameSite; GET بدون اثر جانبی | API فعلی CSRF token/Origin check ندارد؛ frontend `lib/api.ts` header نمی‌فرستد؛ issuance/bootstrap و rollout باید تصویب شود |
| XSS | API فقط JSON؛ DTO output allowlist؛ متن plain text/escaped، عدم HTML rendering؛ CSP/security headers روی web/reverse proxy؛ هیچ error یا audit detail به HTML تبدیل نشود | این مهاجرت API به‌تنهایی مشکل XSS سمت UI را حل نمی‌کند؛ CSP Next/deploy جدا بررسی شود |
| Rate limiting | proxy coarse limits + API domain limits روی shared Redis store؛ Redis Lua/atomic operation برای pair/phone/IP و TTL؛ phone key در Redis به‌صورت HMAC/opaque key تا PII خام در key/metrics نباشد | Redis package/service/host هنوز انتخاب/تأیید نشده. پیشنهادِ پیروی از `SECURITY_AND_ACCESS_CONTROL.md`؛ اگر Redis رد شود، PostgreSQL atomic counter راهکار جایگزین اما نیازمند schema و performance test است. OTP با unavailable store fail-closed (`503`), نه bypass؛ این policy باید تأیید شود. |
| Validation | global strict ValidationPipe؛ DTOهای whitelist شده؛ محدودیت حجم بدنه و طول فیلد؛ نرمال‌سازی phone در server؛ عدم mass assignment | `class-validator`/`class-transformer` در package فعلی نیستند؛ نصب در آینده نیازمند مجوز اجرای مهاجرت |
| Cookie | `HttpOnly`, `Secure` در HTTPS، `Path=/`, عدم `Domain`, `SameSite` مطابق نقش؛ Fastify cookie plugin؛ clear با attributes دقیقاً همسان | Security doc پیشنهاد `__Host-fp_sid`; current `fp_session`; session lifetime/SameSite و dual-cookie انتقال نیازمند تصمیم. production فعلی قابل اجرا/تست نیست. |
| Audit | AuditService فقط append؛ همان Prisma transaction؛ token/OTP/PII خام ممنوع؛ DB trigger موجود حفظ شود؛ قبل/بعد حداقل و field allowlist | تصمیم دربارهٔ hash IP ساده vs HMAC، requestId و retention؛ Read endpoint فقط با scope جدا |
| Secrets | ConfigModule validate required vars هنگام startup؛ OTP pepper ثابت/مشترک بین replicas؛ DB/Redis/session keys فقط env/Secret Store؛ redaction در logs/health/errors؛ rotation با کلید نسخه‌دار | `otpSecret` فعلی process-local تصادفی و production API gated است؛ Secret Store/پیکربندی تولید انتخاب نشده |
| فایل خصوصی | ماژول آیندهٔ Documents با bucket خصوصی، authorization قبل از signed URL، کوتاه‌عمر، MIME/size validation، malware scan/audit؛ URL/bytes از log حذف | هیچ S3 client/bucket/document model/runtime فعلی وجود ندارد؛ فایل‌محوری در scope Auth نیست و provider به تأیید مالک نیاز دارد |
| Availability | DB readiness مستقل از liveness؛ Redis/S3 فقط پس از انتخاب، با failure policy مشخص؛ health خروجی sanitized | طبق Deployment doc: `/health/live` بدون dependency و `/health/ready` با dependencyهای mandatory |

### ۷.۱ خطرهای امنیتی/رفتاری که باید قبل از cutover بسته شوند

1. **Pepper per process:** OTP cross-replica fail می‌شود؛ secret مشترک لازم است.
2. **Rate limit per process:** با چند replica/startup reset دور زده می‌شود؛ Redis/DB shared store لازم است.
3. **CSRF/Origin:** کنترل فعلی وجود ندارد، ولی API Spec آن را الزام می‌کند؛ با Client فعلی تغییر API/frontend لازم است.
4. **Session/cookie policy:** عمر، cookie name و Secure behavior با سند امنیت اختلاف دارد؛ سیاست نهایی و compatibility plan لازم است.
5. **API behavior drift:** status، body casing، error code و role endpoint بین code/API Spec اختلاف دارند؛ کد نباید به‌صورت ضمنی contract انتخاب کند.
6. **RBAC catalog/IDOR:** static permission map، generic model lookup و 403/404 mismatch؛ تست endpoint-level و تصمیم policy لازم است.
7. **Signup semantics:** code در login موفق user ناشناس می‌سازد و APPLICANT می‌دهد؛ API Spec registration/name/terms مسیر دیگری دارد.
8. **Audit privacy/integrity:** trigger append-only موجود است؛ آستانهٔ failure و retention باید حفظ/مصوب شود، hash IP بازبینی امنیتی می‌خواهد.
9. **Version compatibility:** تغییر response shape بدون compatibility alias، UI فعلی را می‌شکند.
10. **Deploy boundary:** Nest+Fastify migration به‌معنای production approval نیست؛ API فعلی local-only است و هیچ host/TLS/Redis/SMS real selection انجام نشده.

## ۸. برنامهٔ تست و معیار پذیرش

### ۸.۱ حفظ regression suite موجود

- `npm run test:ui`: ۱۷ تست فعلی باید بدون کاهش/حذف حفظ شود؛ Auth API changes باعث mock کردن response API در Frontend نشود.
- `npm run test:auth:fresh`: ۱۴ سناریوی فعلی باید به test application Nest + `FastifyAdapter` منتقل/بازاجرا شوند؛ DB guard `_test`, بررسی migrationها و seed roles حفظ شود. Test semantics ثابت‌اند، نه الزام به همان `require('./server')` harness.

۱۴ سناریوی baseline: (۱) GET me/logout بدون نشست 401؛ (۲) phone normalization و foreign rejection؛ (۳) permission denied؛ (۴) persisted owner/expert assignment؛ (۵) expired OTP؛ (۶) single-role auto-activation + login audit؛ (۷) existing single role؛ (۸) role selection/unassigned/duplicate/unique assignment؛ (۹) logout revoke + cookie + audit؛ (۱۰) attempt lock + audit؛ (۱۱) per-IP/per-number limiter؛ (۱۲) parallel request challenge serialization؛ (۱۳) parallel verify consumes once; (۱۴) IP quota across distinct numbers + Retry-After.

### ۸.۲ تست‌های جدید اجباری

| سطح | سناریو | معیار پذیرش |
|---|---|---|
| Nest/PostgreSQL integration | `@nestjs/testing` module، FastifyAdapter، DB واقعی `_test`؛ migrationهای repo و role seed | route از Nest DI اجرا شود؛ نه mock کامل DB؛ ۰ اتصال به DB توسعه/عملیاتی |
| OTP/session | request → verify → session cookie → `/auth/session`; expired, locked, consumed, suspended, invalid cookie | status/body v1 مطابق OpenAPI؛ token خام نه DB/log/JSON؛ one-time consume اتمیک |
| Role switching | assigned role OK; unassigned/revoked role reject; duplicate/current behavior; concurrent requests | activeRole فقط در session DB؛ audit same transaction؛ پاسخ Frontend قراردادی |
| Logout/session revocation | logout current, expired, revoked, repeated/concurrent; replay old cookie | revoke persisted، cookie attributes clear، old session 401؛ rollback/audit semantics ثابت |
| RBAC منفی | anonymous; wrong role; no permission; own vs other; assigned vs unassigned expert; role spoof | هیچ فیلد/رکورد شخص دیگر افشا نشود؛ expected 403/404 طبق decision ثبت‌شده |
| Multi-process Rate Limit | دو Nest app instance با Redis مشترک؛ burst هم‌زمان برای phone, IP و pair | محدودیت سراسری، atomic، `Retry-After` پایدار؛ no bypass با restart/replica |
| OTP secret multi-process | OTP در instance A صادر، در B verify شود | یک secret/config policy مشترک و verified; missing/invalid secret باعث startup fail |
| API contract/OpenAPI | همهٔ auth route/status/header/body/error; unknown fields; version paths; deprecated legacy | schema validator سبز؛ DTO و OpenAPI drift صفر؛ request ID حاضر |
| Browser → API | local real Next build + Nest API/DB test; mock SMS adapter; no route interception | 17 UI tests preserved; OTP/account/roles/logout/401 flows end-to-end واقعی |
| Migration fresh | dedicated PostgreSQL test DB; `prisma migrate deploy/status`; seed roles | تمام migrationهای repository موفق؛ migration order و schema snapshot ثبت شود |
| Rollback | app rollback و DB restore strategy روی DB clone آزمایشی | نسخهٔ قبلی روی schema سازگار بالا بیاید؛ restore smoke موفق؛ destructive action فقط test clone |
| Build/Typecheck | Next `npm run build`, current `npm run typecheck` و API TypeScript build/typecheck | همه exit 0؛ static export check هنوز pass؛ test/dev-only routes/secrets در artifact نباشند |
| Security regression | CSRF/Origin, cookie flags, headers, secret redaction, audit append-only | deny-by-default؛ 0 OTP/token/DSN در پاسخ/لاگ؛ production mode بدون mock/test secrets |

**Runner:** `api/auth.test.js` از Node test runner و Fastify inject استفاده می‌کند؛ `@nestjs/testing` اضافه نشده. پیشنهاد این است که در اجرای مجاز Node test runner حفظ و با Nest test module وصل شود، تا framework migration با مهاجرت ناخواستهٔ test runner یکی نشود. Playwright و OpenAPI validator dependencyهای جدید احتمالی‌اند و در FP-003 نصب نمی‌شوند.

### ۸.۳ معنای Rollback

چهار migration فعلی forward-only هستند و فایل `down.sql` در migration tree دیده نشد؛ Prisma Migrate rollback خودکارِ عمومی فراهم نمی‌کند. برای Auth code-only cutover، rollback اولویتاً بازگرداندن artifact/entrypoint قبلی روی همان schema سازگار است. برای تغییر schema آینده، باید قبل از اجرا یکی از این دو تعریف تأیید شود: (الف) migration reverse دستی، review و فقط روی clone/دادهٔ disposable آزمون شود؛ یا (ب) restore از backup snapshot پیش از migration، سپس smoke. Rollback نباید با `migrate reset` روی DB غیرتستی شبیه‌سازی شود. اجرای FP-003 هیچ‌کدام را انجام نمی‌دهد.

## ۹. هم‌راستاسازی ده سند — فقط برنامه، نه ویرایش

| سند | بخش‌های پیشنهادی برای ویرایش پس از مجوز | افزوده/منسوخ | تصمیم/مالک |
|---|---|---|---|
| `docs/PROJECT_MASTER.md` | جدول تصمیم/پیشنهاد در §11 و وضعیت واقعی/شواهد §13؛ خط خلاصهٔ مدیریتی | NestJS + FastifyAdapter, Prisma/PG, REST `/api/v1`, Modular Monolith را از پیشنهاد به معماری مصوب FP-003 ارتقا دهد؛ متن «هیچ API/DB/Auth پیاده نشده» با snapshot واقعی جایگزین شود | ثبت provenance/تاریخ تصمیم؛ تأیید هزینه/دامنهٔ Redis، میزبان، SMS، storage همچنان مالک |
| `docs/PROJECT_ROADMAP.md` | وضعیت شروع و Phase 2 در §2.2/§4.2، تصمیم‌های باز §6، شواهد §9 | وضعیت local Auth، 14 تست، Nest migration planning را از کد جدا کند؛ Auth/UI یا این برنامه را full Phase 2 acceptance نخواند؛ Phase 3 همچنان gated بماند | مالک scope MVP و acceptance Phase 2 را جداگانه تأیید کند |
| `docs/TECHNICAL_ARCHITECTURE.md` | وضعیت امروز §1، architecture decision §2، component view §4، modules/dependencies §5، stack §6، request path/error §8، auth/session §10، Redis/deploy/health §§9/12/14 | NestJS + FastifyAdapter را به‌جای Fastify standalone درج؛ ساختار `api/src`, Config/Database/Auth modules، shared limiter و health mapping؛ Nest error envelope را با API Spec یکی کند | تصمیم repo layout (`api/` در برابر `apps/api`), Redis, topology, CSRF/cookie details باقی برای approval |
| `docs/DATABASE_SCHEMA.md` | وضعیت اجرا ابتدای سند، §1 implementation, §12 mapping, §13 migration sequence, §14 open decisions | هشت مدل واقعی و چهار migration موجود، Auth-only scope و عدم وجود business schema را دقیق ثبت کند؛ هیچ جدول planned را implemented نشان ندهد | `role_permissions`, csrf/session field, distributed rate counter یا idempotency table فقط پس از approval schema/migration |
| `docs/API_SPECIFICATION.md` | §1.3 status; §2 common rules/errors/versioning; §3 Auth; §13 acceptance; OpenAPI/changelog | status پنج route موجود را ثبت؛ body/status/error map را با code تطبیق دهد؛ active-role API و session response فعلی را وارد قرارداد کند؛ `docs/api/openapi.v1.yaml` را در مرحلهٔ اجرا ایجاد/CI validate کند | تصمیم دربارهٔ route فعال‌سازی نقش، signup semantics، `201/202`, `200/204`, 403/404، CSRF/bootstrap و legacy window باید CTO تصویب کند |
| `docs/SECURITY_AND_ACCESS_CONTROL.md` | §1 implementation snapshot؛ §§7.1–7.7 نشست/OTP/Rate Limit؛ §§11–13 Audit/secrets/checklist | موارد واقعاً پیاده و تست‌شده را با حدود مشخص درج؛ process-local limiter/pepper، نبود Origin/CSRF، cookie و policy drift را ثبت؛ distributed limiter را تعریف کند | policy OTP TTL/limit, cookie name/lifetime, IP hash, Redis failure mode, secret source/rotation، MFA future نیازمند CTO/مالک |
| `docs/UI_UX_DESIGN_SYSTEM.md` | دامنه/وضعیت ابتدا، نقشهٔ صفحات/Auth states و flowهای runtime | login/account با API session را از mock-only Phase1 جدا کند؛ بدون تغییر visual spec؛ CSRF token bootstrap/errors/loading و role choice را برای client قرارداد دهد | هر تغییر UI/flow و طراحی فراتر از تطبیق API نیازمند scope/مالک جدا |
| `docs/TESTING_AND_ACCEPTANCE.md` | خلاصه و ابزار §1/§4، §§6–8، RBAC §14، acceptance §15، test data/CI §§17–18 | ثبت 17 UI و 14 Auth baseline؛ Nest/PostgreSQL/browser/contract/distributed limiter/rollback acceptance؛ اصلاح «هیچ تستی نیست» | CI provider/هزینه و browser/OpenAPI test dependencies نیازمند تأیید فنی/مالک |
| `docs/DEVELOPER_EXECUTION.md` | status §2، pre-req/setup §§3–4، tree §5، coding/deps §§6، Done §8، FP2 order §9 | Fastify standalone را با Nest Adapter migration steps عوض کند؛ `api/src` و scripts/tests را فقط پس از تصویب layout درج؛ actual Node/package versions را از proposal تفکیک کند | Node support matrix، Nest/Fastify/plugin versions، root repo در برابر monorepo، CI و Redis package needs تصویب شوند |
| `docs/DEPLOYMENT_AND_OPERATIONS.md` | topology §5، env §6، backup/rollback §7، health/log §8، rollback §9، pre-release §10 | `api` سرویس Nest+Fastify Adapter؛ Config/DB lifecycle، `/health/live`/`ready`, Redis shared rate limit و rollout/rollback روشنی داشته باشند | host/TLS/proxy/CORS/SMS/Redis/storage/secret store/backup policy خرید یا اجرا فقط با مجوز مالک؛ هیچ release در FP-003 |

**هم‌راستاسازی فقط پس از implementation review:** اسناد فعلی بعضاً می‌گویند «هیچ endpoint/test وجود ندارد»؛ migration plan این عبارت را به‌تنهایی جایگزین نمی‌کند. در update آینده، در هر سند تاریخ/commit/worktree status و boundary production باید ثبت شود. تاریخ‌های سندی که از audit date جلوترند نیز باید از صاحب سند تأیید شوند.

## ۱۰. ترتیب اجرای پیشنهادی مهاجرت و gateهای مرحله‌ای

تخمین‌ها effort خام developer-days برای **Auth slice + Nest bootstrap** هستند؛ ±۵۰٪، نه برنامهٔ تقویمی/تعهد. انتظار تأییدها، انتخاب و خرید سرویس، CI، host و کل زیرسیستم‌های تجاری در آن نیست. ساخت زیرسیستم‌های تجاری خارج از تخمین و خارج از FP-003 است.

| گام | ترتیب و خروجیِ آتی | وابستگی | معیار عبور | تخمین خام |
|---|---|---|---|---:|
| 0. قرارداد و تصمیم | route/status/body/session/role/cookie/CSRF/OTP policy، Redis/failure policy و repo layout را در ADR/OpenAPI تثبیت کنید | تصمیم CTO و موارد مالک در §11 | سند قرارداد و ماتریس رفتار امضا/تأیید؛ ambiguity صفر برای Auth API | ۰٫۵–۱٫۵ روز |
| 1. Bootstrap/dependencies | پس از approval، نسخه‌های سازگار Nest core/platform-fastify/config را pin؛ FastifyAdapter entrypoint، ConfigModule، basic module tree، scripts جدا | گام 0؛ package install/change مجاز شود | API local/test بالا آید؛ production/test-only guard درست؛ Next files untouched | ۱–۲ روز |
| 2. Database/Health | PrismaService lifecycle، transaction boundary، HealthModule، health paths خارج prefix | گام 1؛ بدون schema migration در حالت پایه | connect/disconnect، live بدون dependency، ready بر مبنای DB؛ test DB فقط | ۰٫۵–۱ روز |
| 3. Auth port | Auth/Otp/Sessions/Users/Roles/Audit services, guards, DTOs, mock provider؛ `LegacyAuthController` به همان services | گام 0–2؛ pepper config approved | ۱۴ سناریوی موجود روی Nest/PG pass؛ endpointهای legacy رفتار موردانتظار را حفظ کنند | ۲–۴ روز |
| 4. Distributed protection | shared Redis rate limiter (یا alternative approved)، multi-instance tests، CSRF/Origin/security headers policy | گام 0; Redis/infra/service approval؛ client plan برای CSRF | counters اتمیک cross-instance؛ fail-closed برای OTP طبق approval؛ cookie/CSRF test سبز | ۱–۳ روز |
| 5. v1 contract + client compatibility | canonical versioned controllers/status/error envelope/OpenAPI؛ مسیرهای موقت legacy؛ در scope جدا تغییر `lib/api.ts` فقط پس از approval | گام 0, 3, 4; Owner/CTO contract approval | Nest contract tests سبز؛ Next calls v1 یا legacy با 17 UI tests intact؛ deprecation plan ثبت | ۱–۲ روز |
| 6. Migration/E2E/rollback evidence | fresh DB test، Nest real-browser flow، RBAC-negative/IDOR، contract, build/typecheck, artifact rollback/DB restore rehearsal روی clone | گام 1–5; Playwright/CI/backup availability approval | acceptance list در §8.2 همگی green و evidence ثبت؛ no production DB/SMS | ۲–۴ روز |
| 7. Documentation/cutover review | هم‌راستاسازی ده سند، runbook, migration/rollback evidence، CTO review | گام‌های بالا؛ docs update authorization | clean review package، explicit go/no-go CTO؛ cutover جدا | ۰٫۵–۱ روز |

**جمع خام:** حدود **۹–۱۹ روز کاری توسعه** برای scaffold/port Auth/API alignment/tests، بدون waiting/infra/provider/ریسک‌های حل‌نشده. این تخمین، پیاده‌سازی «تمام فرانچایز پلاس» نیست. بعد از گام 7 نیز production cutover/deploy فقط با تأیید جداگانهٔ CTO و مالک محصول مجاز است.

### Rollout و بازگشت در اجرای آینده

1. تا پایان parity، `api/server.js` و تست‌هایش حذف نشوند؛ Nest implementation روی port/test harness جدا و loopback اجرا شود.
2. همان DB/schema فقط زمانی بین implementationها مشترک باشد که هر دو رفتارهای نوشتن‌شان یکسان/سازگار باشد؛ از dual writer و OTP-secret تفاوت‌دار جلوگیری شود.
3. اولین migration framework بهتر است schema-neutral بماند. در این حالت rollback کد = بازگرداندن entrypoint/artifact قبلی؛ قبل از cutover verify شود old code schema را می‌فهمد.
4. اگر بعداً schema migration لازم شد، expand/contract و backup/restore یا down SQL reviewشده روی test clone؛ هیچ reset روی DB غیرتستی.
5. routeهای legacy تا تکمیل client cutover و deprecation window باز بمانند؛ پس از acceptance و حذف/کاهش traffic با approval حذف شوند.
6. هیچ staging عمومی، host، SMS پولی یا production deployment با FP-003 مجاز نیست.

## ۱۱. ریسک‌ها، وابستگی‌ها و موارد نیازمند تصمیم CTO/مالک

### تصمیم‌های CTO لازم برای اجرای بعدی

1. **Active-role contract:** مسیر canonical، request/response/status و جای activeRole در `GET /auth/session`; API Spec فعلی endpoint تغییر نقش ندارد.
2. **Contract conflict:** آیا v1 دقیقاً API_SPEC باشد؟ تصمیم دربارهٔ OTP request `201` در برابر `202`, logout `200` در برابر `204`, error codes و error envelope بین API Spec و Architecture draft.
3. **Legacy window:** آیا aliasهای `/api/auth/*` و `/api/me*` در Nest موقت حفظ شوند؟ sunset duration و منبع traffic proof.
4. **Signup semantics:** رفتار auto-create APPLICANT پس از verify فعلی حفظ شود یا به `/auth/register` با role/name/terms تبدیل شود؛ دومی تغییر product behavior است.
5. **Role permission model:** static permission map فعلی، catalog امنیت/API Spec، و نبود جدول `role_permissions` چگونه هم‌راستا شوند؟ Schema/migration approval اگر DB لازم شود.
6. **403/404 IDOR:** حفظ response فعلی در legacy و انتخاب 404/403 برای v1 طبق قرارداد/امنیت.
7. **OTP policy:** TTL، attempts، resend cooldown، per-phone/per-IP/pair thresholds و status/anti-enumeration؛ کد با اسناد هم‌خوان نیست.
8. **Cookie/session policy:** cookie name (`fp_session` یا `__Host-fp_sid`)، `Secure`, `SameSite`, idle/absolute lifetime، rotation و dual-cookie session rollout.
9. **CSRF:** روش صدور/تجدید synchronizer token و Frontend bootstrap/Origin allowlist; CSRF semantics public OTP routes در برابر authenticated write routes.
10. **Shared Rate Limit:** Redis نامزد پیشنهادی طبق اسناد امنیت/معماری؛ Redis service, cost, operational owner, atomic algorithm, key privacy, fail-closed; یا PostgreSQL alternative که schema/throughput لازم دارد.
11. **Shared OTP pepper:** source/rotation/versioning/availability secret برای همهٔ replicas و test separation.
12. **Package/runtime:** versions سازگار Nest core/platform-fastify با Fastify 5.12.8، cookie/helmet/swagger/config/testing packages، Node support matrix.
13. **Repo layout:** `api/` در ریشه (کم‌دامنه) یا `apps/api` monorepo؛ هیچ move تا تصمیم جدا.
14. **Rollback meaning:** آیا acceptance نیازمند down migration واقعی است یا code rollback + DB restore rehearsal؛ migrationهای فعلی down scripts ندارند.
15. **CI/OpenAPI:** انتخاب CI provider و approval برای dependencies/hosting/test browser; version رسمی OpenAPI و file location.

### تصمیم‌های مالک محصول/زیرساخت (جدا از مصوبهٔ NestJS)

- Redis hosting/cost, database host/location, DNS/TLS/reverse proxy, secret store/backup/restore target.
- SMS provider/fees and any real phone data; private S3-compatible storage provider.
- Legal/PII retention, production cookie/security policy, any actual KYC/real user records.

## ۱۲. محدودیت اجرای FP-003 و گزارش نهایی

- فایل تازهٔ برنامه‌ریزی: **`docs/phase2/NESTJS_MIGRATION_PLAN.md`**.
- فایل‌های مورد بررسی مستقیم: `api/server.js`, `api/authz.js`, `api/audit.js`, `api/sms-adapter.js`, `api/auth.test.js`, `lib/api.ts`, `prisma/schema.prisma`, چهار مسیر `prisma/migrations/*/migration.sql`, `package.json` و ده سند اصلی فهرست‌شده در §2.3.
- **معماری مقصد:** NestJS modular monolith + FastifyAdapter + Prisma/PostgreSQL + REST `/api/v1`, Next.js موجود بدون تغییر در FP-003.
- **قابل‌استفادهٔ مجدد:** قواعد OTP/نرمال‌سازی/transaction، token-hash session، role membership/active role، audit append-only logic، mock SMS port، Prisma schema/migrations فعلی و ۱۴ تست به‌عنوان baseline؛ نه route handlers standalone یا per-process infra.
- **مهم‌ترین ریسک‌ها:** OTP pepper و rate limit process-local؛ API/status/frontend contract drift؛ CSRF/session-cookie/policy mismatch؛ role permissions/403-vs-404؛ migrations و rollback بدون down script؛ Redis/host/CI هنوز انتخاب نشده‌اند.
- **تخمین مراحل:** ۹–۱۹ developer-days برای migration Auth + scaffolding/test/docs، وابسته به گام 0 و تصمیم‌های بند 11؛ زیرسیستم‌های کسب‌وکار خارج این تخمین‌اند.
- **وضعیت کار:** planning only؛ هیچ package، source، endpoint، frontend، Prisma schema/migration یا history تغییر نکرده و هیچ test/build/migration اجرا نشده است. تنها این سند مجاز به ایجاد بوده است.
- **گیت:** اجرای برنامه، حتی بعد از ایجاد این سند، تا **تأیید کتبی CTO** ممنوع می‌ماند؛ هرگونه production/service purchase/deploy نیز تأیید جداگانهٔ مالک محصول می‌خواهد.
