# FP-004 — بررسی زیرساخت و هزینه

**وضعیت:** Planning — فقط نیاز و cost drivers؛ D-10 معماری rate-limit تأیید شده ولی خرید ممنوع؛ D-12 version stack تأیید نشده؛ D-15 مشروط.
**مرجع وضعیت:** `docs/phase2/FP004_CTO_REVIEW_RESOLUTION.md`.
**مرجع فنی:** `docs/phase2/NESTJS_MIGRATION_PLAN.md`؛ `TECHNICAL_ARCHITECTURE.md`, `DEPLOYMENT_AND_OPERATIONS.md` و package lock.
**تاریخ بررسی:** ۲۰۲۶-۱۱-۲۱

## ۱. نتیجهٔ مدیریتی

اکنون قیمت ماهانهٔ قابل دفاعی نمی‌توان اعلام کرد. Backend تولیدی، region/provider، RPS/تعداد user، تعداد SMS، حجم فایل/retention، HA و RPO/RTO انتخاب یا اندازه‌گیری نشده‌اند؛ نرخ‌ها هم به ارز، مالیات، پرداخت از ایران و egress همان provider وابسته‌اند. هر عدد در این وضعیت حدس خواهد بود و ارائه نمی‌شود.

**این فهرست به‌جز تصویب معماری D-10، انتخاب/provider approval محسوب نمی‌شود؛ D-10 نیز مجوز procurement نیست. D-12 تأیید نشده است و runtime/Node انتخاب نمی‌شود.**

**پیشنهاد فنی مرحله‌ای برای بررسی CTO/مالک:**

1. در مهاجرت Auth، ابتدا سرویس Nest روی محیط staging/test با PostgreSQL جدا و دادهٔ ساختگی؛ هیچ سرویس تولیدی/شمارهٔ واقعی.
2. برای production candidate: API روی container/VM با Node پشتیبانی‌شده پشت reverse proxy/TLS؛ PostgreSQL 17.x به‌صورت مدیریت‌شده یا میزبان دارای backup/PITR و private network؛ Redis 7.x shared برای rate limit در صورت تأیید هزینه؛ Secret Store وابسته به provider.
3. SMS واقعی فقط پس از vendor selection، نرخ کتبی، sender/deliverability، سقف spend و approval مالک. اکنون adapter فقط mock است.
4. S3-compatible private storage در Phase مدارک و پس از privacy/retention/provider approval؛ در Auth slice خرید/ساخت bucket لازم نیست.
5. هیچ provider/plan در این سند انتخاب نشده؛ این‌ها فقط capability requirements هستند.

## ۲. وضعیت موجود — شواهد در دسترس

| جزء | وضعیت مشاهده‌شده | نتیجهٔ زیرساختی |
|---|---|---|
| Frontend | Next.js static export/Pages در baseline؛ API client از `NEXT_PUBLIC_API_BASE` استفاده می‌کند | static web به‌تنهایی Backend runtime، cookie/session یا API hosting نمی‌دهد |
| API | `api/server.js` Fastify 5.12.8؛ `NODE_ENV=development` only؛ bind به `127.0.0.1`; mock SMS | production host، public ingress و TLS نداریم/اثبات نشده |
| Runtime | هنگام بررسی local Node `20.20.2`; root `engines` ندارد | Node20 در تاریخ جاری EOL است؛ مقصد runtime باید با Nest/Fastify/Prisma و provider تطبیق یابد |
| Database | Prisma 6.19.3؛ PostgreSQL؛ آزمون FP-002 روی local PG `17.12`; چهار migration | این شاهد تست local است نه DB managed/production. هیچ location، HA یا paid DB انتخاب نشده |
| Redis | dependency، runtime URL یا service موجود نیست | shared limiter/queue نیاز احتمالی؛ انتخاب و hosting باز |
| SMS | `api/sms-adapter.js` صریحاً `mock-only`; پیام در حافظه، SMS واقعی ارسال نمی‌کند | SMS cost/vendor/real recipient صفر در baseline؛ ارسال واقعی فقط پس از approval |
| Storage | S3 client/bucket/runtime در Auth slice دیده نشد | مدارک خصوصی خارج از Auth scope؛ Phase جدا |
| Secrets | source با `dotenv` local configuration بار می‌کند؛ Secret Manager/production secret flow مشاهده نشد | هیچ secret واقعی یا Secret service در FP-004 استفاده نمی‌شود |
| Backup/monitoring/CI | اسناد معیارها و پیشنهادها دارند؛ provider فعال/تست بازیابی تولیدی مشخص نیست | restore، alert، CI vendor و هزینه نامعلوم |

## ۳. نیاز، گزینه و cost driver به تفکیک جزء

| جزء | نیاز عملیاتی پیش از production | گزینه‌ها/مقایسه | هزینهٔ مستقیم/مستمر | Schema/تغییر فنی در آینده | Approval |
|---|---|---|---|---|---|
| Backend hosting | container/VM پشتیبانی‌کنندهٔ Node target، outbound DB/Redis/SMS، TLS/proxy، health, logs, restart/rollout؛ private ingress برای DB | (A) یک VM و Docker: هزینهٔ سرویسی کمتر، اما single point/patch/backup/ops روی تیم. (B) API container/VM جدا + managed DB: هزینهٔ ماهانه بالاتر، عملیات DB کمتر. (C) serverless: فقط پس از آزمون cookie/connection limits/region؛ فعلاً فرض نمی‌شود | CPU/RAM-hours، disk/image registry، egress، IP/domain/TLS، backup، log/metrics، support، failover | Engine version pin؛ env/health/proxy config؛ schema ندارد | Owner باید محل داده/host/currency/بودجه را تأیید کند؛ CTO runtime/topology |
| PostgreSQL | persistent PG، TLS، private networking، automatic backups/PITR یا WAL export، restore rehearsal، role/credential rotation، migration window | **پیشنهاد baseline: PG17.12 یا آخرین minor 17.x مجاز در زمان انتخاب**؛ 17.12 هم قبلاً در local tests دیده شده. PG18 نیز پشتیبانی‌شده و قابل ارزیابی است؛ PG19 در ۱۹ نوامبر ۲۰۲۶ تازه منتشر شده و Prisma ORM v6 supported-database docs بررسی‌شده PG17/18 را فهرست می‌کنند (این صفحه به‌تنهایی سازگاری PostgreSQL 19 با Prisma `6.19.3` را اثبات نمی‌کند)؛ برای اولین rollout انتخاب نشود تا provider/Prisma qualification انجام شود. Self-host کنترل بیشتر اما عملیات/DR بیشتر؛ managed backup آسان‌تر اما region/egress/exit cost بررسی شود | DB compute/RAM/IOPS، storage و رشد، backup/WAL، HA/standby، connection pooler، snapshots, restore, egress, support | migrationهای آینده فقط additive؛ PG major upgrade backup/dump or `pg_upgrade` و rehearsal می‌خواهد؛ Auth migration بهتر است schema-neutral | Owner برای provider/location/PII/backup budget؛ CTO برای version/connection strategy |
| Redis | store مشترک atomic برای IP/phone/pair/challenge rate limits؛ private network, auth/TLS, alerts, maxmemory/eviction policy | **پیشنهاد Redis 7.x** طبق معماری. Managed: کم‌تر ops ولی recurring spend/provider dependency. Self-host: direct service cheaper possible, اما patching, failover, data/eviction incidents بر دوش team. PostgreSQL counters: Redis cost حذف اما table/index/cleanup/hot writes و DB contention ایجاد می‌کند | instance/HA, memory, network, backup/persistence اگر لازم شود, monitoring/egress. عدد نامعلوم | Redis ندارد؛ PG alternative migration لازم دارد؛ Redis route logic فقط در اجرای جدا | Owner برای budget/host؛ CTO برای fail-closed/fallback |
| SMS provider | API key/secret، sender، template فارسی، delivery receipt, sandbox، rate/anti-abuse و cap هزینه | Local Iranian vendors یا providerهای مجاز؛ vendor خاصی از این بررسی قابل تأیید نیست. انتخاب باید با coverage موبایل‌های هدف، sender/OTP template، latency, retry, data handling, sanctions/payment access و support سنجیده شود | معمولاً per-message/setup/sender/volume/failed delivery/contract؛ نرخ واقعی ارائه‌دهنده در دسترس نیست | SMS client/DI adapter؛ schema فقط اگر delivery ledger/event لازم شود | **Owner/Product/Finance الزاماً تأیید کند**؛ CTO security/adapter. هیچ پیام واقعی در FP-004 ارسال نمی‌شود |
| Private object storage | فقط هنگام مدارک: private bucket، TLS، server-side auth، signed URLs کوتاه، versioning/retention/backup, access logs | S3-compatible managed service vs self-host MinIO-like: managed direct cost/egress؛ self-host operations/storage durability. انتخاب منطقه و encrypted backup مهم | GB-month، PUT/GET، egress/download, versioning, backup, requests, malware scanning | فایل‌های `documents`/links در full schema هنوز پیاده نشده؛ جدول/permission/document migrations جدا | Owner/legal برای region/retention؛ CTO برای access model/provider. Auth slice نیاز ندارد |
| Secret management/KMS | production secrets جدا از source/image؛ least privilege, audit, versioning, rotation, recovery | Host secret manager/KMS، CI secrets برای pipeline، یا encrypted environment injection در host. Secret Manager مستقل قابل حمل‌تر؛ host secret facility کم‌ops؛ `.env` فقط local | Secret storage/KMS ops/access/audit/backup; بعضی hostها شامل طرح‌اند، نرخ مشخص نیست | معمولاً schema ندارد؛ key-id field فقط برای hash/encryption persistence use cases خاص | Owner برای vendor/budget; CTO/security برای key custody. هیچ secret واقعی به FP-004 داده نشد |
| Backup/DR | رمزنگاری‌شده، خارج از failure domain، PITR/WAL یا snapshot، restore drill، retention مشخص؛ read-only verification | Daily dump: ساده ولی RPO تا 24h و برای no-loss rollback کافی نیست. PITR/WAL + daily snapshot: recovery بهتر اما storage/ops/restore cost دارد. Geo-replica فقط بعد از region/legal/cost review | backup size, WAL retention, offsite storage, egress, restore compute, backup operator/on-call | schema change ندارد؛ migration rollback strategy و restore version matrix دارد | Owner برای RPO/RTO/retention/cost؛ CTO برای acceptance gate |
| CI/OpenAPI/Monitoring | typecheck, API contract tests, DB migration checks در clone, artifact/roll-back inventory, redacted logs/alert | GitHub Actions فقط candidate؛ repo remote/provider/permissions معلوم نیست. Alternative provider انتخاب نشده. CI usage/security storage plan ممکن است پولی شود | build minutes, artifact retention, secret scanning, monitoring ingestion/retention, alert channel | `docs/api/openapi.v1.yaml`/CI workflow future; schema ندارد | Owner for provider/plan/secrets; CTO for pipeline gates |
| Domain/TLS/Reverse Proxy | secure cookie requires HTTPS; exact web API origins, trusted proxy IP ranges, only proxy internet-facing | Host-managed TLS/ACME vs commercial certificate; reverse proxy on VM vs managed gateway | Domain renewal, IP/gateway, egress, WAF/DDoS protection, ops. Certificate may be free but feature/service isn't assumed | config only; cookie/CORS/trusted proxy tests | Owner DNS/region/payment; CTO trust boundary |

### Version notes for PostgreSQL/Node

- `TECHNICAL_ARCHITECTURE.md` و `DATABASE_SCHEMA.md` baseline را PostgreSQL 16 یا بالاتر می‌دانند؛ Prisma 6 supported database docs PG17 و PG18 را نشان می‌دهد. PG17.12 در FP-002 local tests استفاده شد. پیشنهاد می‌شود provider shortlist از 17.x شروع شود؛ provider لازم است current minor، patch policy، extension/backup support و Prisma adapter/version را تأیید کند.
- PostgreSQL Global Development Group نسخه‌های major را پنج سال نگه‌داری می‌کند؛ upgrade major به dump/reload یا `pg_upgrade` نیاز دارد. PG19 در تاریخ بررسی به‌تازگی released شده؛ برای اولین release روی آن نروید تا Prisma/provider/backup stack واقعاً qualify شود.
- Nest/Fastify/Prisma version matrix در `FP004_ARCHITECTURE_DECISIONS.md` D-12 است. Runtime محلی مشاهده‌شده Node20.20.2؛ نسخهٔ production نباید صرفاً از همین machine کپی شود. Node22.12+ حداقل runtime ثبت‌شده برای Nest12 و Prisma v7 است، اما برای Nest CLI/Schematics v12 کافی نیست: `nest new/generate/upgrade` به Node22.22.3+، یا 24.15+، یا 26+ نیاز دارد. Prisma ORM v6 برای خط Node22 حداقل 22.11+ می‌خواهد؛ v6 docs حداقل TypeScript 4.7+ را ذکر می‌کنند و نسخهٔ مخزن TS5.9.3 است. Node22 support runway تا ۲۰۲۷ کوتاه است؛ Node24/26 فقط پس از تأیید کامل support matrix و provider پذیرفته شود. حداقل runtime برنامه را از حداقل CLI و TypeScript peer requirement `@nestjs/schematics` v12 (TS6) جدا نگه دارید.

## ۴. معماری پیشنهادی و مسئولیت‌ها

### مرحلهٔ A — فقط Auth migration/staging (بدون real user/provider)

- API و DB clone/test جدا؛ mock SMS؛ Redis test/local یا fake test store فقط برای test, نه ادعای production readiness.
- Secretهای test مستقل و دور از production؛ production DB/host/SMS ندارد.
- Health `/health/live` و `/health/ready` طبق سند Deployment؛ readiness فقط dependencyهای mandatory واقعی را بررسی کند.
- هیچ دادهٔ حقیقی مشتری/KYC و هیچ تماس پیامکی بیرون از test/mock.

### مرحلهٔ B — production candidate پس از gateها

- TLS/reverse proxy تنها ingress عمومی؛ API، PostgreSQL و Redis روی private network.
- API در یک region تأییدشده اجرا شود؛ DB private، TLS, backup/PITR, current minor; Redis shared با TTL/atomic limits; secret source separate.
- Region باید از حداقل دو شبکهٔ ایران تست شود؛ location و data residency با مالک/حقوقی بررسی شود. این شرط در اسناد Deployment پیشنهاد شده، اما host انتخاب نشده است.
- S3 private صرفاً زمانی که Documents module و scope تأیید شد؛ API URL امضاشدهٔ کوتاه‌عمر برگرداند و هیچ ماژولی URL ذخیره‌سازی دائمی ندهد.
- SMS حقیقی بعد از sandbox delivery, rate cap, spend limit, privacy/log review و قطع/rotation آماده.

## ۵. برآورد هزینه بدون عدد ساختگی

هزینهٔ ماهانهٔ تقریبی باید پس از انتخاب provider و اندازه‌گیری این ورودی‌ها محاسبه شود:

```text
ماهانه = Backend compute + PostgreSQL compute/storage/IOPS
       + Redis (اگر انتخاب شود) + backup/WAL/PITR + egress/network
       + SMS_count × vendor_tariff + object_storage/requests/egress
       + secrets/KMS + logs/monitoring + CI/artifact/domain/support
```

**ورودی‌های گمشده:**

1. host/provider و region (ایران/خارج، availability و payment method)
2. میانگین و peak users، RPS/concurrency، تعداد instance و uptime/SLA
3. تعداد OTP در روز/ماه، هزینه/قیمت هر پیام، درصد retry/failure و sender fee
4. DB initial/growth/storage/IOPS/connection count، data retention و expected query load
5. مدارک GB/month، دانلود/egress، versioning/backup و legal retention
6. RPO/RTO، HA/standby، backup location/duration، restore test frequency
7. log/metric volume، monitoring retention، CI provider/build minutes/secrets
8. ارز صورت‌حساب، مالیات، هزینهٔ egress/backup/restore/exit و پرداخت از ایران

بدون این اعداد و quote رسمی، «هزینهٔ Redis» یا «هزینهٔ SMS/host» در واحد پولی مشخص اعلام نمی‌شود. حتی طرح رایگان یا پلن آزمایشی نیز برای production فرض نمی‌شود.

## ۶. معیار انتخاب provider — پیش از خرید

| معیار | شاهد موردنیاز |
|---|---|
| دسترسی از ایران | تست از حداقل دو ISP/اپراتور و ثبت DNS/TLS/latency/error؛ VPN معیار پذیرش نیست |
| محل و مالکیت داده | پاسخ کتبی region، backup region، subprocessors، retention و امکان حذف |
| PostgreSQL | managed backups/PITR، current minor، restore/export، private networking، TLS، connection limit، Prisma compatibility |
| Redis | atomic commands/script، TLS/private networking، auth/ACL، TTL، memory/eviction/alert، failure semantics، persistence option |
| SMS | sender/OTP template، delivery receipt، sandbox، نرخ قراردادی، volume cap، account security، data exposure |
| Object storage | private ACL, TLS, versioning, signed URLs, lifecycle, egress/export/backup, region |
| Secret store | versioning/rotation/access audit, workload identity یا least-privilege, break-glass, export/recovery |
| امنیت/عملیات | incident contact، DDoS/WAF، maintenance notice، SLA support، backup/restore runbook |
| هزینه/خروج | قیمت پایه+مصرف، مالیات، egress, restore, transfer-out, currency/payment method، قرارداد termination |
| آزمون/پایداری | staging clone، failure simulation، backup restore و no-data-loss/rollback rehearsal |

## ۷. جدول تصمیم هزینه و schema

| تصمیم | وضعیت | دارای هزینه؟ | schema/migration؟ | تأیید لازم |
|---|---|---:|---:|---|
| Backend hosting/TLS/domain | انتخاب نشده | بله/بسته به plan | خیر | مالک برای host/region/budget؛ CTO برای topology |
| PostgreSQL 17.x managed/self-host | PG17.12 فقط local-test شده | بله | migrationهای برنامه‌ای در آینده جدا | مالک provider/data region؛ CTO version/backup |
| Redis 7.x shared | نامزد، نصب/فعال نیست | بله recurring یا ops self-host | خیر با Redis؛ بله با PostgreSQL counter | مالک budget/provider؛ CTO fail policy |
| SMS provider | mock-only فعلی | بله per-message/contract | در Auth خیر؛ delivery ledger احتمالی بعداً | Product/Owner/Finance اجباری |
| S3-compatible private | Phase آینده، انتخاب نشده | بله storage/request/egress | مدل Document در scope آینده | مالک/legal/CTO |
| Secret Manager/KMS | انتخاب نشده | ممکن است بله | معمولاً خیر | مالک/امنیت/CTO |
| Backup/PITR | فقط پیشنهاد در اسناد | بله storage/egress/ops | خیر | مالک RPO/RTO/retention؛ CTO gate |
| CI/OpenAPI/Monitoring | provider فعال نامشخص | ممکن است | خیر | مالک provider/budget؛ CTO acceptance |
| HMAC IP key version | policy پیشنهادی | هزینهٔ Secret Store ممکن | **بله** برای `ip_hash_key_id` در Session/Audit | CTO/security؛ Owner privacy/retention |
| Formal registration/Terms | Option C برای Register/Login مستقل در FP-005 توسط مالک محصول مصوب؛ جزئیات فنی باز | SMS + development (تعرفه/provider نامشخص) | **محتمل** RegistrationIntent/profile/consent/KYC؛ هیچ schema/migration مجاز نشده | API/role mapping، legal fields/retention و مجوز اجرایی جدا لازم |
| Dynamic role permissions | در این مرحله توصیه نمی‌شود | development/audit | **بله** | مالک role governance؛ CTO security |
| CSRF HMAC-derived token | پیشنهاد v1 | مستقیم خیر | خیر | CTO؛ Client update با تأیید مالک |
| PostgreSQL fallback rate limit | گزینهٔ جایگزین Redis | DB/ops load | **بله** | CTO + Owner cost/performance |

## ۸. تصمیم‌های باز برای بازبینی

- ترجیح managed PostgreSQL + API runtime در برابر self-hosted Docker single VM؛ طرح هزینه/ریسک باید روی quote واقعی باشد.
- آیا Redis از روز نخست production الزامی است یا تا زمان production یک replica واحد با rate store DB-approved قابل قبول است؟ برای چند replica، `Map` کافی نیست.
- آیا RPO24h در اسناد Architecture کافی است؟ برای شرط no-loss rollback کافی نیست؛ Owner باید PITR/WAL budget یا write-freeze/replay را تأیید کند.
- کدام jurisdiction/region برای کاربران ایران و data residency قابل قبول است؟ هنوز پاسخ مکتوب ندارد.
- SMS vendor، object storage، secrets provider و CI provider؛ هیچ‌کدام در این مأموریت خریداری/فعال نمی‌شوند.

**نتیجهٔ نهایی:** نیازهای زیرساخت و cost drivers مشخص شده‌اند، اما quote یا انتخاب vendor با شواهد موجود ممکن نیست. **هیچ سرویس زیرساختی/پیامکی/پولی در پروژه خریداری یا فعال نشده و هیچ provider تولیدی انتخاب نشده است.**

## ۹. منابع فنی نسخه‌ها

- [PostgreSQL versioning policy](https://www.postgresql.org/support/versioning/) — دورهٔ پشتیبانی نسخه‌های major/minor.
- [Prisma ORM v6 supported databases](https://www.prisma.io/docs/orm/v6/reference/supported-databases) — ماتریس نسخهٔ PostgreSQL.
- [Node.js release schedule](https://github.com/nodejs/Release) — زمان‌بندی پشتیبانی/EOL.
- نسخه‌های local package/runtime طبق `package.json`, `package-lock.json` و `node -v` هنگام review؛ این‌ها هیچ install/update ایجاد نکردند.
