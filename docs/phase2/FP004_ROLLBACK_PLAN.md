# FP-004 — برنامهٔ Rollback امن Backend و Database

**وضعیت:** Planning؛ D-14 از CTO «تأیید مشروط» گرفته است، نه نهایی؛ شرط دقیق CTO ارائه نشده. مرجع وضعیت/closure criteria: `docs/phase2/FP004_CTO_REVIEW_RESOLUTION.md`.
**مراجع:** `docs/phase2/NESTJS_MIGRATION_PLAN.md` §§۸.۳،۱۰،۱۱ و `docs/DEPLOYMENT_AND_OPERATIONS.md` §§۷،۹.
**شرط پایه:** در FP-004.1 فقط اسناد اصلاح شدند؛ هیچ کد، package، schema، migration، endpoint یا سرویس تغییر/اجرا نشده، هیچ عملیات mutating روی Git انجام نشده است.

## ۱. هدف و تضمین‌هایی که می‌توان/نمی‌توان داد

هدف اصلی، بازگرداندن **نسخهٔ قبلی Backend** بدون دورریختن writeهای پس از cutover است. روش ترجیحی، rollback کد روی **schema سازگار به عقب** است؛ دیتابیس دست‌نخورده و جدید باقی می‌ماند. Snapshot restore برای disaster recovery است، نه rollback عادی هر deploy.

**محدودیت مهم:** snapshot روزانه به‌تنهایی تضمین «صفر data loss» نمی‌دهد؛ طرح فعلی Architecture، RPO پیشنهادی ۲۴ ساعت را ذکر می‌کند. اگر write پس از snapshot اتفاق بیفتد، restore کور به همان snapshot آن write را از دست می‌دهد. برای recovery بدون از دست دادن writeها باید PITR/WAL تا زمان قطع دقیق، یا توقف write و replay/reconciliation وجود داشته باشد. اگر چنین بازیابی‌ای از provider تأیید نشود، عملیات باید writeها را متوقف کند و یا forward-fix اجرا کند؛ snapshot قدیمی نباید روی database جاری overwrite شود.

## ۲. وضعیت فعلی و خطر ویژهٔ مخزن

- API فعلی `api/server.js` فقط local development/test را اجرا می‌کند؛ production host، production database و migration تولیدی در این baseline اثبات نشده‌اند.
- چهار Prisma migration موجودند و down scripts در `prisma/migrations/` مشاهده نشده‌اند؛ Prisma Migrate rollback عمومی/خودکار فراهم نمی‌کند.
- مخزن روی `phase2/auth-ui` با HEAD `87608295f408e29c341665820db9f7be623e3a60` است؛ working tree دارای تغییرهای محلی FP-002 و فایل‌های untracked است و در snapshot قبلی remote ثبت نشده بود.
- `api/server.js`, `package.json`, `package-lock.json`, `api/auth.test.js` و `scripts/test-auth.sh` در working tree تغییر/محلی‌اند؛ `lib/api.ts`، UI و گزارش‌ها نیز فایل‌های محلی‌اند. **HEAD به‌تنهایی نسخهٔ دقیق Backend فعلی را بازسازی نمی‌کند.** `git checkout/reset/clean` برای آماده‌سازی rollback ممنوع است.
- `api/auth.test.js` فقط DB با suffix `_test` را می‌پذیرد. قاعدهٔ این runbook: هیچ test/reset/migration rehearsal روی database غیرتستی انجام نشود.

## ۳. Invariantهای غیرقابل مذاکره

1. **یک writer در هر زمان:** Fastify قدیمی و Nest جدید هم‌زمان روی یک DB به‌عنوان دو implementation نویسنده فعال نشوند. دو route adapter می‌توانند به یک service/database وصل شوند، اما دو منطق/writer موازی ممنوع.
2. **اول compatibility، بعد cutover:** هر migration باید پیش از اجرا ثابت کند artifact قدیمی و جدید روی schema جدید قابل اجرا هستند؛ اگر نه، deploy متوقف شود.
3. **هیچ DROP/rename/type narrowing در cutover:** migration destructive، حذف ستون/enum، backfill غیرقابل تکرار و پاک‌سازی داده در همان release ممنوع.
4. **Backup قابل restore، نه فقط فایل backup:** موفقیت log dump کافی نیست؛ restore روی DB جدا و smoke لازم است.
5. **از نسخهٔ قبلی artifact استفاده شود، نه بیلد مجدد حدسی:** image/file bundle شامل نسخهٔ دقیق Node، dependencies، Prisma Client و config compatibility باشد.
6. **رازها از artifact جدا:** `.env`, credentials, `.git/config`, tokens و secrets در archive/CI artifact بسته‌بندی نشوند؛ secret restore فقط از Secret Store/escrow مجاز.
7. **Migration state را دستی جعل نکنید:** `migrate reset` روی DB غیر `_test`, حذف `_prisma_migrations`, اجرای `db push` روی تولید یا `migrate resolve` بدون runbook و review ممنوع.
8. **حفظ شواهد:** timestamp، migration checksum، release ID، DB restore point، route health و تصمیم go/no-go ثبت شود.

## ۴. Runbook پیشنهادی پیش از هر مهاجرت مجاز

### Gate 0 — Approval و freeze

- تأیید کتبی CTO برای قرارداد/API/security/schema، و تأیید مالک برای provider، downtime، RPO/RTO و budget.
- برای هر تغییر schema، owner، backfill، query compatibility، lock duration و راه rollback جدا ثبت شود.
- تصمیم کتبی دربارهٔ توقف write، پنجرهٔ maintenance و معیار incident تعیین شود.

### Gate 1 — ثبت artifact قبلی به‌صورت تغییرناپذیر

به‌دلیل تغییرهای commit‌نشده، قبل از دست‌زدن به repo:

- کپی/آرشیو امن از **working tree کامل مورد استفاده** تهیه شود (tracked diffs + untracked source/test/docs لازم)، به‌همراه `package.json`, `package-lock.json`, `api/server.js`, `api/authz.js`, `api/audit.js`, `api/sms-adapter.js`, `api/auth.test.js`, Prisma schema/migrations و Frontend `lib/api.ts`.
- برای هر فایل/آرتیفکت hash و manifest بسازید و archive را فقط‌خواندنی/خارج از working tree نگه دارید؛ `.env`, credential و `node_modules` را وارد نکنید. اگر نیاز به dependency cache/image است، artifact جدا با provenance و بدون secret.
- ثبت شود: commit HEAD، branch، dirty status، Node/npm، Prisma/Fastify نسخه‌ها و زمان snapshot.
- از `git reset`, `git clean`, `git checkout --`, commit یا push برای «تمیزکردن» وضعیت محلی استفاده نکنید.

**خروجی مورد انتظار:** old backend از artifact دقیق قابل اجرا باشد و golden tests را روی DB مجزا پاس کند؛ HEAD یا history لازم نیست تغییر کند.

### Gate 2 — Golden tests روی نسخهٔ قبلی

پیش از port، black-box HTTP test برای همهٔ پنج route فعلی تهیه/اجرا شود. Test methods/status/body/headers و cookie attributes را ثبت کند، از جمله no-session، invalid phone/code، expiry, locked OTP, role selection, logout/replay, rate limit, retry-after، DB/audit failure و concurrent OTP.

Golden testها را بعد از Nest build **بدون تغییر assertion** روی Nest legacy routes اجرا کنید. اگر تفاوتی ظاهر شد، تا تعیین اینکه deliberate contract change است یا regression، cutover متوقف شود.

### Gate 3 — Backup، restore و صحت داده

- پیش از schema migration، backup کامل رمزنگاری‌شده + WAL/PITR point دقیق یا snapshot معتبر از provider تهیه شود؛ backup در محل/credential جداگانه از DB اصلی.
- restore به **یک DB clone جدید**؛ روی clone migration/rollback را تمرین کنید. هرگز برای rehearsal روی DB موجود restore نکنید.
- record/table counts، foreign-key integrity، `audit_events` append-only behavior، role seed، session/OTP state و migration checksums با baseline مقایسه شوند.
- smoke test با artifact قبلی روی clone؛ سپس schema جدید و smoke test با Nest روی clone؛ بعد از rollback code نیز old artifact مجدد بالا بیاید.
- اثبات نگهداشت، encryption، مجوز دسترسی، retention، و زمان واقعی backup/restore ثبت شود. اگر RPO/RTO هدف‌گذاری‌شده تأمین نشد، cutover ممنوع.

### Gate 4 — Schema compatibility و expand/contract

**مرحلهٔ Expand:**

- فقط افزودن جدول/ستون nullable یا default کم‌خطر، index قابل ساخت امن، constraint بعد از validation یا trigger جدید پس از review.
- کد old و new هر دو با schema expanded سازگار باشند؛ اگر نیاز به dual-read است، mapping را صریح و test کنید.
- backfill کوچک/قابل تکرار و chunked؛ progress checkpoint و قبل/بعد counts داشته باشد.
- no rename/drop، no data truncation، no removal of enum value، no change of meaning.

**انتقال کد:**

- قبل از switch، health/readiness و golden tests روی candidate سالم؛ writer route/traffic فقط یک سمت داشته باشد.
- legacy aliases تا پایان Frontend migration باز باشند؛ هیچ redirect خودکاری نباشد.
- migration فقط پس از backup/restore gate، review SQL و signoff، با Prisma `migrate deploy` در محیط مورد توافق؛ **این فرمان در FP-004 اجرا نمی‌شود.**

**مرحلهٔ Contract:**

- حذف ستون/جدول/legacy route تنها در release بعدی، پس از proof عدم مصرف، retention و deprecation window حداقل ۹۰ روزه، backup جدید و approval جدید.
- down migration تضمین نکنید؛ forward correction یا restore plan برای هر change نوشته شود.

## ۵. ماتریس Rollback

| رویداد | اقدام اول | وضعیت DB | چه زمانی rollback کد کافی است؟ |
|---|---|---|---|
| Nest boot/test failure پیش از traffic | switch به old artifact؛ route/proxy هنوز روی old | بدون تغییر | بله، اگر schema دست‌نخورده |
| 5xx/auth failure بعد از code-only cutover | stop/canary off، بازگرداندن artifact قبلی | DB همان است | بله، اولویت اول |
| additive migration و old code با schema جدید سازگار | rollback app به old artifact؛ DB expanded باقی بماند | حفظ همهٔ writeها | بله؛ این rollout هدف اصلی است |
| migration اجرا نشده/failed قبل از commit کامل | stop write؛ طبق Prisma status و DB clone بررسی؛ هیچ status دست‌کاری نشود | database/transaction وضعیت‌محور؛ DBA تصمیم می‌گیرد | فقط پس از بررسی، هیچ reset خودکار |
| migration غیرسازگار/تغییر مخرب کشف شد قبل از traffic | cutover را انجام ندهید؛ restore clone و اصلاح migration | DB اصلی بدون تغییر بماند | بله، چون traffic نرفته |
| دادهٔ جدید بعد از migration، ولی schema با old code ناسازگار | **اول writes را متوقف کنید**؛ DB جاری و artifact را حفظ؛ forward-fix ترجیح دارد؛ PITR به instance جدید و WAL replay تا cutoff فقط طبق runbook | DB اصلی overwrite نشود؛ delta پس از snapshot capture/reconcile شود | خیر، تا بررسی delta؛ rollback code به‌تنهایی کافی نیست |
| corruption یا migration ناقص پس از write | isolate DB، incident/backup clone؛ انتخاب recovery point با DBA؛ replay/reconcile business/audit events؛ switch فقط بعد از compare | اصل/clone هر دو حفظ می‌شوند | نه؛ restore قدیمی ممکن است data loss کند |
| Secret/Redis/provider failure | rotate/recover Secret یا fail-closed؛ code rollback فقط اگر config/schema سازگار است | DB حفظ | اغلب، پس از verification |

**قاعدهٔ عدم overwrite:** هیچ PITR/snapshot روی primary جاری restore نشود. Restore همیشه به instance تازه؛ بعد counts, constraints, app smoke, data delta و approvals؛ سپس connection switch. اگر writeهای بعد از backup وجود دارند، آن‌ها یا از WAL replay می‌شوند یا با برنامهٔ reconciliation مورد تأیید مالک انتقال می‌یابند. تا روشن شدن delta، cutover انجام نشود.

## ۶. Cutover/rollback sequence برای Auth migration

1. **قبل:** inventory ترافیک/کلاینت، Freeze قرارداد، artifact قدیمی hash‌شده، golden tests، backup/restore rehearsal، DB schema migration status.
2. **Deploy candidate:** Nest روی port/service جدا و routeهای shadow/test؛ در staging فقط دادهٔ ساختگی. Production traffic تا همهٔ gateها سبز نشده است.
3. **Switch:** proxy فقط روی endpoint/routeهای مشخص traffic بدهد؛ health/liveness/readiness و trace request ID مانیتور شود؛ کاربر real OTP/SMS فقط بعد از SMS approval.
4. **Observe:** خطای 5xx، 401/403 غیرمنتظره، cookie/CSRF، DB connection/latency، audit failure، OTP volume و Redis errors. آستانه‌ها پیش از release تعیین شود؛ عدد عملیاتی بدون baseline حدس زده نشود.
5. **Rollback code:** در حد امکان proxy/entrypoint را روی artifact دقیق قبلی برگردانید؛ DB را reset/restore نکنید؛ cookie/session compatibility تست شود؛ old route smoke و `GET /api/me` after logout=401 را تأیید کنید.
6. **Data reconciliation:** اگر لازم شد، فقط delta پس از release روی clone محاسبه و با owner/data steward بررسی شود؛ قبل از برگشت write به DB مقصد evidence ثبت شود.
7. **Close incident:** release/migration version، request ID sampleها، تغییر traffic، backup point، impact، data delta، approval و action item ثبت شود.

## ۷. معیار پذیرش Rollback/Recovery — D-14 مشروط

مقادیر RPO و RTO هنوز از طرف Owner/زیرساخت امضا نشده‌اند؛ تا ثبت عدد، معیار زمانی قابل سنجش نیست و cutover **no-go** باقی می‌ماند.

| Gate / آزمون | شرط pass قابل مشاهده |
|---|---|
| Artifact baseline | artifact پیشین از working tree واقعی + فایل‌های untracked ضروری ساخته شده باشد؛ manifest شامل HEAD، branch، dirty-status، Node/Prisma/Fastify، lockfile و checksum باشد؛ secret/.env از archive جدا بماند؛ هیچ reset/clean/checkout برای ساخت baseline انجام نشود |
| Backup point | provider/DB نسخه، encryption، retention، backup timestamp، WAL/PITR position و recovery target ثبت شود؛ backup file تنها کافی نیست |
| Restore isolation | restore به instance/clone جدید با حساب/شبکهٔ جدا انجام شود؛ primary به‌هیچ‌وجه overwrite نشود؛ runtime artifact قبلی و schema point مشخص باشند |
| Data integrity | در recovery point انتخاب‌شده sentinelهای مصنوعی مورد انتظار و row-countهای ثبت‌شده حاضر باشند؛ FK/unique/check constraints و Prisma migration history/checksum سالم؛ role seeds و append-only `audit_events` trigger pass |
| Recovery metrics | زمان از شروع restore تا ready/smoke `<= RTO` امضاشده؛ data-loss interval `<= RPO` امضاشده؛ اگر اعداد/شاهد provider وجود ندارد، fail/عدم ارزیابی و no-go ثبت شود |
| Application smoke | artifact قبلی روی clone restored، سپس candidate مجاز روی clone expanded اجرا شود؛ OTP/session/login/logout، audit، health، legacy routeها و request-ID smoke pass شوند؛ فقط synthetic data |
| Code-only rollback | بعد از writeهای مصنوعی commit‌شده با candidate، artifact قبلی برگردد و DB همان بماند؛ همهٔ writeهای بعد از deploy در DB حاضر بمانند؛ old code با schema expanded سازگار باشد |
| Data-loss fallback | اگر schema با old code ناسازگار یا corruption است: writes متوقف، clone/PITR جدید، WAL replay یا reconciliation و count diff امضا شود؛ صرف rollback کد یا snapshot restore معادل بازیابی داده نیست |
| Evidence | زمان restore/rollback، backup/PITR ID، manifest/hash، migration ID/checksum، row counts/sentinels، خطاهای sanitized و امضای approver در گزارش drill ثبت شوند |

### ترتیب rehearsal

1. در محیط staging/test و با مجوز اجرایی جدا، synthetic DB و sentinelهای پیش/پس از backup ایجاد شود.
2. recovery target پس از ثبت writeهای آزمایشی تعیین و به clone تازه restore/PITR شود.
3. integrity/migration/audit checks و smoke سرویس قدیمی اجرا شود؛ سپس candidate روی schema expanded تست شود.
4. code-only rollback انجام و حفظ تمام writeهای synthetic تأیید شود.
5. مقدار actual RPO/RTO با مقدار امضاشده مقایسه، drill report و go/no-go ثبت شود. اگر هیچ مقدار هدف یا provider backup واقعی وجود ندارد، نتیجه «قبولی» صادر نشود.

## ۸. مورد تصمیم CTO/مالک و شرط نهایی

- **CTO:** شرط‌های دقیق D-14، schema-neutral/expand-contract، artifact owner، go/no-go و پذیرش drill.
- **مالک/زیرساخت:** RPO/RTO عددی، maintenance/write-freeze window، retention، region، PITR/WAL، هزینه و اینکه forced re-auth/از دست‌رفتن write در recovery قابل قبول است یا نه.
- Daily backup با RPO 24h شرط «صفر data loss» را برآورده نمی‌کند؛ PITR/WAL replay یا write-freeze/reconciliation باید با هزینه و مسئولیت عملیاتی مشخص پذیرفته شود.
- D-14 «تأیید مشروط» است؛ هیچ شرطی از سوی CTO در ورودی نیامده. معیارهای این سند پیشنهاد closure هستند، نه نقل قول/تفسیر شرط CTO.

**وضعیت اکنون:** این سند فقط runbook مستند است. هیچ backup، restore، database check، migration، build، test یا deploy در FP-004.1 اجرا نشده؛ git فقط برای بازرسی read-only استفاده شده و هیچ عملیات mutating/commit/push صورت نگرفته است.
