# FP-004 — تصمیم‌های معماری و آماده‌سازی Freeze قرارداد API

**پروژه:** FRANCHISE PLUS
**وضعیت مأموریت:** **Planning**  
**وضعیت این سند:** پیشنهاد فنی FP-004 اولیه؛ وضعیت جاری D-01…D-15 در `docs/phase2/FP004_CTO_REVIEW_RESOLUTION.md` ثبت شده و همان سند مرجع است.  
**مرجع اصلی:** `docs/phase2/NESTJS_MIGRATION_PLAN.md`، به‌ویژه §۱۱ و §۶  
**مبنای مخزن:** شاخهٔ `phase2/auth-ui`، HEAD=`87608295f408e29c341665820db9f7be623e3a60`؛ working tree دارای تغییرهای محلی قبلی است و باید دست‌نخورده بماند.  
**تاریخ بررسی:** ۲۰۲۶-۱۱-۲۱

> این سند جزییات پیشنهادهای فنی را نگه می‌دارد؛ پس از FP-004.1، ثبت وضعیت نهایی/مشروط/باز فقط از فایل resolution خوانده شود. تأیید مشروط نهایی نیست. این مرحله مجوز اجرا یا Freeze عملیاتی نیست؛ در FP-004.1 فقط اسناد اصلاح شدند و هیچ کد/Package/API/Frontend/schema/migration، سرویس پولی، CI، commit، push یا deploy تغییر نکرده است. برای هر مرحلهٔ اجرایی، تأیید کتبی جداگانه لازم است.

## ۱. خلاصهٔ پیشنهادها و وضعیت پس از CTO Review

1. معماری کلان مصوب FP-003 همچنان NestJS + `FastifyAdapter` + Prisma/PostgreSQL + Modular Monolith + REST `/api/v1` و حفظ Next.js است.
2. D-02 **نیازمند اصلاح** است: تاریخ/مرجع `API_SPECIFICATION.md` و قرارداد v1 باید با معماری، Security و وضعیت واقعی مخزن هم‌تراز و دوباره Freeze شوند؛ تا آن زمان API Spec فقط draft input است.
3. D-03 تأیید شده است: پنج مسیر legacy با قرارداد فعلی حفظ شوند؛ redirect یا حذف فوری ممنوع. deprecation نیازمند اطلاع و شاهد مصرف است.
4. D-10 معماری store مشترک rate limit تأیید شده، اما هیچ Redis/جایگزینی خرید یا فعال نمی‌شود؛ policy/بودجه و provider همچنان جداست.
5. D-07 منتظر تصمیم مالک محصول است. اعداد TTL=120s و resend=60s در پیشنهاد قبلی گزینه‌اند، نه policy نهایی؛ TTL فعلی کد 300s است.
6. D-12 **تأیید نشده** است. ماتریس Nest/Core/Adapter/CLI/Node/TypeScript در این سند فقط شواهد/گزینه است؛ هیچ نسخه‌ای pin یا package نصب نمی‌شود.
7. D-14 مشروط است: code-only rollback ترجیح دارد؛ restore rehearsal، RPO/RTO و شرط‌های دقیق CTO هنوز ثبت/آزموده نشده‌اند.
8. هیچ هزینهٔ واقعی/quote نداریم: host، region، بار، SMS، backup و CI انتخاب نشده‌اند؛ هزینه‌محرک‌ها بدون عدد ساختگی ثبت می‌شوند.

## ۲. خط مبنا و شواهد بررسی‌شده

### ۲.۱ واقعیت‌های مشاهده‌شده

- `api/server.js` یک Fastify standalone محلی است؛ پنج route فعلی دارد و در production startup را رد می‌کند. Fastify نسخهٔ `5.12.8` در `package-lock.json` است.
- `package.json` و lockfile محلی `prisma` و `@prisma/client` را هر دو روی `6.19.3`، TypeScript را روی `5.9.3`، `next` را روی `15.5.29` و `@types/node` را روی `26.6.7` قفل/resolve می‌کنند. Node runtime مشاهده‌شده هنگام بررسی `v20.20.2` و npm `10.8.2` بود؛ `engines` در root package تعریف نشده است.
- `@nestjs/core`, `@nestjs/common`, `@nestjs/platform-fastify`, `@nestjs/testing`, Redis client، Swagger/OpenAPI package و `rxjs` در lock فعلی نیستند؛ هیچ peer-dependency از روی نصب محلی قابل تأیید نیست.
- `tsconfig.json` ریشه برای Next است (`moduleResolution: bundler`, `module: esnext`, `jsx: preserve`) و نباید بدون بررسی به build مستقل API تعمیم داده شود.
- `lib/api.ts` مسیرهای قدیمی، `credentials: 'include'`، پاسخ موفق مستقیم و خطای `{error: string}` را می‌فهمد؛ هدر CSRF یا envelope جدید را نمی‌فرستد/نمی‌خواند.
- `prisma/schema.prisma` هشت مدل foundation دارد و چهار migration موجود است. `Session` هم `lastSeenAt` و هم `expiresAt` دارد؛ `AuditEvent.requestId` موجود است؛ جدول `role_permissions`, rate-limit counters، CSRF token و idempotency table در schema فعلی نیست.
- آزمون قبلی FP-002 روی PostgreSQL محلی `17.12` انجام شد؛ این شاهد به‌معنای انتخاب سرویس تولیدی نیست. SMS adapter فعلی `mock-only` است؛ Redis، SMS واقعی، S3 و Secret Manager انتخاب یا فعال نشده‌اند.

### ۲.۲ طبقه‌بندی وضعیت

- **مصوب از FP-003:** NestJS + FastifyAdapter + Prisma + PostgreSQL + `/api/v1` + Modular Monolith + حفظ Frontend فعلی در دامنهٔ برنامه.
- **وضعیت تصمیم‌های FP-004/005:** طبق `FP004_CTO_REVIEW_RESOLUTION.md`؛ D-04 در سطح محصول با Option C مصوب شده و در انتظار انتخاب مالک نیست؛ D-02/D-07/D-12 بازند. جزئیات قرارداد/schema/اجرا برای D-04 هنوز proposal و gated است. جزییات همین فایل پیشنهاد اولیه است، نه دفتر وضعیت.
- **موجود در کد:** فقط وضعیت‌های legacy که در جدول هر تصمیم ذکر می‌شود؛ وجود کد به‌معنای تصویب قرارداد v1 نیست.
- **Chronology و منشأ تاریخ:** Header `docs/API_SPECIFICATION.md` تاریخ `2026-11-25` دارد. فایل tracked و بدون diff محلی است؛ آخرین commit همان فایل `9c69ff358dd6034ce0f7f2e27c6dcb6affb53045` در `2026-11-25T03:11:34+03:30` و HEAD `87608295f408e29c341665820db9f7be623e3a60` در `2026-11-26T16:11:29+03:30` ثبت شده‌اند. تاریخ `2026-11-21` در اسناد قبلی فقط تاریخِ درج‌شده برای review است؛ چون این اسناد untracked هستند، Git زمان رویداد را مستقل تأیید نمی‌کند. نسبت به تاریخ پروندهٔ FP-004.1 (2026-12-02) این دو Git timestamp پیشین‌اند؛ منشأ و اختلاف تاریخ‌ها در Resolution §۲ ثبت است. هیچ تاریخ یا history بازنویسی نمی‌شود.
- **تعارض baseline:** ادعای API Spec دربارهٔ نبود هرگونه API/DB/session با مخزن فعلی نمی‌خواند؛ فقط «هیچ endpoint نسخه‌دار v1 پیاده نشده» می‌تواند در محدودهٔ شواهد فعلی درست باشد. پنج route legacy و schema/migration موجود هستند.
- **نامعلوم:** provider، هزینهٔ واقعی، ترافیک، دادهٔ تولیدی، Host، الزامات حقوقی/اقامت داده و peer-dependencyهای packageهای نصب‌نشده. در این موارد عدد یا پشتیبانی حدس زده نمی‌شود.

## ۳. بررسی کامل ۱۵ تصمیم باز FP-003 §۱۱

### D-01 — قرارداد انتخاب نقش فعال

**وضعیت FP-004.1:** تأیید مشروط؛ شرط‌های دقیق CTO در ورودی نیامده‌اند، پس مسیر/قرارداد v1 هنوز Frozen نیست.

- **وضعیت فعلی:** `POST /api/me/active-role` وجود دارد؛ در API Spec مسیر رسمی v1 برای آن تعیین نشده. `GET /api/me` نقش‌های اختصاص‌یافته و `activeRole` را برمی‌گرداند.
- **پیشنهاد:** مسیر v1 برابر `POST /api/v1/auth/active-role` با body برابر `{ "role_code": "..." }`؛ پاسخ `200` در envelope و `data.active_role`. `GET /api/v1/auth/session` نیز `active_role` را برگرداند. نقش فقط از membership فعال DB پذیرفته شود. نقش تکراری در v1 فعلاً `409 role_already_active` بماند تا رفتار موجود و UI ناگهان تغییر نکند.
- **دلیل/جایگزین‌ها:** مسیر Auth با session operations هم‌مکان و برای UI روشن است. جایگزین `PATCH /auth/session` معنای «ویرایش کل نشست» را مبهم می‌کند؛ حفظ `/me/active-role` به‌عنوان canonical، با grouping فعلی API Spec ناسازگارتر است. Legacy route در هر حالت حفظ می‌شود.
- **مزایا/معایب و ریسک:** قرارداد مشخص و نقش سروری؛ هزینهٔ mapping کد نقش. خطر اصلی ارسال نقش واگذار‌نشده/role spoof است؛ تست membership و concurrency لازم است.
- **تأثیر Frontend/Backend:** Frontend فعلی `roleCode` و پاسخ camelCase می‌فرستد؛ v1 client باید snake_case را map کند. Backend باید Guard/Service و response mapper جدا داشته باشد.
- **Schema/Migration:** برای activeRole فعلی خیر؛ `Session.activeRoleId` و `UserRole` موجودند. فقط اگر نقش/permission dynamic شود، موضوع D-05.
- **هزینه/سرویس خارجی:** ندارد.
- **وضعیت FP-004.1:** D-01 تأیید مشروط است؛ شرط دقیق CTO ارائه نشده. پیشنهاد route/status/envelope تا ثبت شرایط و درج در OpenAPI، canonical یا Frozen نیست.

### D-02 — حل اختلاف قرارداد API

**وضعیت FP-004.1:** نیازمند اصلاح؛ قرارداد هنوز Freeze نشده است. تاریخ/مرجع API Spec و هم‌راستایی با Architecture/Security در resolution ثبت شده.

- **وضعیت فعلی:** API Spec یک پیشنهادِ اجرا‌نشده با `/api/v1`, snake_case و envelope تعریف می‌کند؛ کد محلی unversioned و direct JSON است. نمونهٔ error در `TECHNICAL_ARCHITECTURE.md` نیز با API Spec کاملاً هم‌شکل نیست. API Spec tracked است و در بررسی FP-004.1 بدون diff بوده است.
- **پیشنهاد:** API Spec مرجع v1 باشد، با addendumهای صریح FP-004 دربارهٔ active role، CSRF، signup و کد خطا. v1 از `{data:...}` و خطا از `{error:{code,message,fields?,request_id}}` استفاده کند. هر پاسخ `X-Request-Id` داشته باشد. `OTP request=202`, `logout=204` فقط برای v1؛ legacy به‌ترتیب `201` و `200` فعلی را نگه دارد.
- **جایگزین‌ها:** کد جاری را contract نهایی کردن کم‌هزینه‌تر و با UI فعلی سازگارتر است، اما versioning، error catalog و CSRF را دور می‌زند. تغییر مستقیم legacy به API Spec ساده‌تر است ولی `lib/api.ts` را می‌شکند.
- **مزایا/معایب و ریسک:** contract واحد قابل OpenAPI/test؛ در عوض client mapper و dual route adapters لازم است. ریسک اصلی تفاوت status/error/casing و تفسیر متفاوت API Spec/Architecture است.
- **تأثیر Frontend/Backend:** v1 نیازمند تغییر مجزای `lib/api.ts`؛ Backend به DTO/mapper/filter جدا برای v1 و legacy نیاز دارد. هیچ تغییری در FP-004 انجام نمی‌شود.
- **Schema/Migration:** خیر، مگر signup/permission/CSRF storage جداگانه تصویب شوند.
- **هزینه/سرویس خارجی:** هزینهٔ مستقیم ندارد؛ تست/CI و زمان توسعه دارد.
- **وضعیت FP-005:** معنای محصولی ثبت‌نام با Option C در D-04 تصویب شده؛ fieldهای نقش‌محور، duplicate-account response و خطا/statusهای API هنوز باید در D-02/OpenAPI بسته شوند. CTO باید Freeze قرارداد را جداگانه تأیید کند.

### D-03 — دورهٔ سازگاری routeهای قدیمی

- **وضعیت فعلی:** پنج route قدیمی در Backend و مصرف‌کنندهٔ واقعی محلی `lib/api.ts` وجود دارند؛ telemetry تولیدی/host فعال برای سنجش مصرف در دسترس نیست.
- **پیشنهاد:** هر پنج route به‌صورت alias موقت در Nest باقی بمانند و به همان use caseهای v1 وصل شوند؛ redirect نکنند و business logic دوگانه نداشته باشند. پس از v1 cutover، `Deprecation` و `Sunset` بدهید؛ حداقل ۹۰ روز اطلاع طبق API Spec، سپس تنها پس از اندازه‌گیری مصرف صفر در دورهٔ مورد توافق و approval حذف شوند.
- **جایگزین‌ها:** حذف فوری سریع‌تر اما Frontend فعلی را می‌شکند؛ نگه‌داری نامحدود امن‌تر برای سازگاری ولی هزینهٔ نگهداشت/آزمون دائم دارد.
- **مزایا/معایب و ریسک:** rollback و rollout تدریجی؛ ریسک legacy cookie/Origin policy و مسیر آزمون‌نشده. زمان صفر مصرف باید با لاگ‌های واقعی سنجیده شود، نه حدس.
- **تأثیر Frontend/Backend:** Frontend می‌تواند تا انتشار جداگانهٔ client بماند؛ Backend دو mapper و route alias نگه می‌دارد.
- **Schema/Migration:** خیر.
- **هزینه/سرویس خارجی:** مستقیم ندارد؛ observability/لاگ و هزینهٔ توسعه می‌تواند داشته باشد.
- **وضعیت FP-004.1:** D-03 تأیید شده است؛ تأیید مسیر legacy به‌معنای حذف فوری نیست. Deprecation/Sunset و حذف تابع telemetry/notice طبق resolution است.

### D-04 — Register/Login مستقل و auto-provision کنترل‌شده

- **وضعیت فعلی:** پس از OTP موفق، کد فعلی برای شمارهٔ ناشناس `APPLICANT` می‌سازد؛ Frontend موجود purposeهای `LOGIN`/`SIGNUP` را به endpoint legacy می‌فرستد. API Spec مسیر `/auth/register` با role، `full_name`, phone و `terms_version` را draft کرده است.
- **تصمیم FP-005 مالک محصول:** Option C مصوب است. ثبت‌نام کاربر جدید و Login حساب قبلی دو flow مستقل‌اند؛ کاربر جدید یکی از دو role عمومی Franchise Receiver/Franchisor و اطلاعات اولیهٔ نقش‌محور را می‌دهد، Terms را می‌پذیرد و پس از OTP موفق user/role/profile ایجاد می‌شود. Login فقط حساب و roleهای موجود را بازیابی می‌کند؛ auto-create یا grant role در Login ممنوع است.
- **قیود:** OTP فقط اثبات شماره است، نه KYC/هویت قانونی؛ ToS version و زمان server-side قابل audit باشد؛ signup roles فقط allowlist و policy مصوب؛ role ثبت‌نامی مجوز مستقیم ساخت/انتشار برند رسمی نمی‌دهد؛ شمارهٔ موجود نباید duplicate account یا role بسازد. رفتار OTP و routeهای legacy فعلی تا migration و پذیرش رسمی بدون تغییر حفظ می‌شوند.
- **Trade-off:** تفکیک، رضایت و مسیرهای کاربری را روشن می‌کند؛ ولی فرم‌ها، state pending registration، binding به challenge، profile/consent storage و rollout/پشتیبانی بیشتر می‌خواهد. فیلدهای profile، قوانین legal و رفتار duplicate response هنوز قطعی نشده‌اند.
- **تأثیر Frontend/Backend:** دو entry point و onboarding جدا؛ Backend باید signup challenge را به registration intent، role/profile و Terms bind کند؛ login مسیر read-only نسبت به account creation/role assignment دارد. نقش فعال فقط از membership موجود انتخاب شود.
- **Schema/Migration:** محتمل است: RegistrationIntent، role-specific profile، Terms acceptance و رابطهٔ challenge؛ برای KYC state جدا از `mobileVerifiedAt`. مدل/فیلد و migration تصویب نشده؛ design detail در `FP005_REGISTRATION_FLOW_DESIGN.md`.
- **هزینه/سرویس خارجی:** هزینهٔ توسعه/پیامک بالقوه؛ تعرفه/provider تعیین نشده و در این تصمیم هیچ خریدی نیست.
- **گیت‌های باقی‌مانده:** D-02 برای route/DTO/status/OpenAPI و duplicate-account/anti-enumeration؛ D-05/D-02 برای public↔DB role mapping؛ D-07 برای OTP policy؛ D-14/CTO برای مجوز implementation/schema/migration. این مصوبه به‌تنهایی code/contract/schema Freeze نیست.

### D-05 — Permission Catalog و محل نگهداری RBAC

- **وضعیت فعلی:** `api/authz.js` یک Map ثابت برای پنج role کدبیس دارد. API/Security docs catalog وسیع‌تری (با کدهای متفاوت) تعریف می‌کنند؛ DB جدول `role_permissions` ندارد و فعلاً پنج system role seed می‌شود.
- **گزینه‌ها:** static typed catalog در کد (این گزینه برای شروع تأیید شده) در برابر DB-based dynamic permissions. Static تغییر را به release وابسته می‌کند؛ dynamic به جدول، UI، audit، migration و کنترل escalation نیاز دارد و در scope تأییدشده نیست.
- **مزایا/معایب و ریسک:** static catalog سطح حمله/سطح تغییر را کم می‌کند؛ مهم‌ترین ریسک drift بین API Spec، security doc و DB seed و map اشتباه `APPLICANT` به `franchise_receiver` است.
- **تأثیر Frontend/Backend:** Frontend فقط permissionها را برای UI hint می‌بیند؛ Backend در هر request Guard/Policy اجرا می‌کند. role code wire باید به کد DB نگاشت شود، نه مستقیماً از body.
- **Schema/Migration:** برای static catalog خیر؛ برای dynamic role/permission **بله** (`permissions`, `role_permissions`, seed/audit policy).
- **هزینه/سرویس خارجی:** static ندارد؛ dynamic هزینهٔ توسعه/ممیزی دارد.
- **وضعیت FP-004.1:** D-05 static/typed catalog در برش اول توسط CTO تأیید شده؛ این تصمیم مجوز dynamic role/permission editor یا schema migration نیست. در D-02، wire code ↔ DB code باید صریح باشد و mapping را حدس نزنید.

### D-06 — پاسخ 403/404 و IDOR

- **وضعیت فعلی:** `authorize()` برای مورد گم‌شده یا غیرمالک 403 می‌دهد؛ API Spec برای خارج از دامنهٔ دید 404 و برای اقدام نامجاز روی منبع قابل مشاهده 403 مقرر می‌کند.
- **قاعدهٔ تأییدشده برای v1:** resource absent/out-of-scope/IDOR → `404 not_found` با پیام عمومی یکسان؛ resource visible ولی action forbidden/role نامجاز → `403 forbidden/role_not_allowed`. Legacy status فعلی را نگه دارد.
- **Trade-off:** 403 برای همه ساده‌تر ولی وجود منبع را افشا می‌کند؛ 404 محافظه‌کارانه‌تر ولی تشخیص خطا را برای کاربر سخت‌تر می‌کند.
- **مزایا/معایب و ریسک:** query scoping و anti-enumeration بهتر؛ statusها و test snapshots تغییر می‌کنند. هرگز `findUnique(id)` و سپس check مالکیت را به‌تنهایی الگوی اصلی نکنید.
- **تأثیر Frontend/Backend:** Frontend v1 متن عمومی یکسان برای 404؛ Backend repository/use case را بر مالک/تخصیص constrain کند و تست IDOR اضافه کند.
- **Schema/Migration:** خیر؛ نیازمند آزمون و query redesign است.
- **هزینه/سرویس خارجی:** ندارد.
- **وضعیت FP-004.1:** D-06 تأیید شده است؛ این قاعده برای قرارداد v1 ثبت می‌شود و legacy تا تغییر نسخه‌دار، پاسخ فعلی خود را حفظ می‌کند.

### D-07 — سیاست OTP، resend و rate thresholds

**وضعیت FP-004.1:** نیازمند تصمیم مالک محصول؛ هیچ عدد پیشنهادی این بخش policy نهایی نیست. گزینه‌ها و آثار تجاری در `FP004_CTO_REVIEW_RESOLUTION.md` ثبت شده‌اند.

- **وضعیت فعلی:** کد: OTP ۶ رقمی، TTL پنج دقیقه، پنج تلاش؛ resend UI ۶۰ ثانیه؛ in-memory request limit در پنجرهٔ ۶۰ ثانیه (pair 5, phone 5, IP 20). Security doc: TTL ۱۲۰ ثانیه، پنج تلاش، resend ۶۰ ثانیه، شماره ۵/ساعت، IP ۲۰/ساعت، verify ۳۰/IP/۱۰ دقیقه؛ contract می‌گوید پاسخ عمومی 202.
- **گزینه‌ها/ملاحظات:** رفتار فعلی 300s/5 attempts/60s و in-memory limits کم‌اصطکاک‌تر ولی برای multi-instance امن نیست؛ الگوی سخت‌گیرانه‌تر 120s/5 attempts/60s و shared hourly limits می‌تواند abuse/SMS cost را کم کند اما lockout و drop-off را افزایش دهد؛ گزینهٔ جایگزین باید با دادهٔ funnel، پشتیبانی و quote واقعی مالک تعیین شود. هیچ threshold مصوب نیست.
- **مزایا/معایب و ریسک:** پنجرهٔ حدس کوتاه‌تر و کنترل هزینه؛ ریسک lockout، SMS bombing، شمارهٔ ناشناس enumeration و خطای `Retry-After`.
- **تأثیر Frontend/Backend:** resend countdown از `resend_after`؛ Backend timestamp/attempts/limits را enforce می‌کند؛ old client تا alias محفوظ از response فعلی استفاده می‌کند.
- **Schema/Migration:** TTL/attempts در مدل فعلی قابل استفاده؛ shared limiter در Redis schema ندارد. PostgreSQL alternative نیازمند جدول/قید cleanup. Resend metadata از `createdAt` یا store مشترک.
- **هزینه/سرویس خارجی:** SMS مستقیم به تعداد ارسال وابسته؛ Redis مدیریت‌شده هزینهٔ ثابت/مصرفی دارد.
- **وضعیت FP-004.1:** D-07 منتظر تصمیم مالک محصول است؛ thresholds بالا فقط گزینه‌اند. مالک باید همراه با UX/سقف SMS انتخاب کند؛ هیچ عددی در این سند نهایی نیست.

### D-08 — عمر نشست و Cookie

**وضعیت FP-004.1:** تأیید مشروط؛ شرط CTO مشخص نشده و مالک محصول باید مدت/idle/re-auth را انتخاب کند. این بخش گزینه‌هاست، نه policy نهایی.

- **وضعیت فعلی:** `fp_session`، `HttpOnly`, `SameSite=Lax`, `Path=/`, ۱۲ ساعت مطلق؛ production server gate دارد و prod cookie behavior در runtime عملیاتی تأیید نشده. Schema `lastSeenAt` و `expiresAt` دارد؛ handler جاری lastSeen را در هر request update نمی‌کند.
- **گزینه‌ها (بدون انتخاب):** A) حفظ parity فعلی 12h absolute؛ B) پیشنهاد idle+absolute role-specific: مشتری 60m idle/7d absolute، staff 20m/8h و superadmin 15m/4h — اعداد صرفاً گزینه‌اند؛ C) مدت/سیاست دیگری که مالک محصول تعیین کند. هیچ گزینه‌ای منتخب نیست.
- **اثر فنی/تجاری:** idle timeout به update/throttle برای `lastSeenAt` و load test/DB-write هزینه نیاز دارد؛ re-auth بیشتر می‌تواند friction/support را بالا ببرد و پنجرهٔ نشست سرقت‌شده را کم می‌کند. Cookie rename به `__Host-fp_sid`، staff cookie، Dual-cookie یا forced re-auth فعلاً مصوب نیست و با D-08/rollout جدا بسته می‌شود.
- **مزایا/معایب و ریسک:** DB session/revoke فوری حفظ می‌شود؛ idle timeout نیازمند به‌روزرسانی `lastSeenAt` و load DB؛ session نام‌گذاری/HTTPS باعث logout مجدد می‌شود.
- **تأثیر Frontend/Backend:** Frontend cookie را مستقیم نمی‌خواند، ولی login مجدد و idle timeout را تجربه می‌کند؛ Backend در هر درخواست expiry/revocation/status را چک می‌کند.
- **Schema/Migration:** ستون‌های `lastSeenAt`/`expiresAt` موجودند؛ گزینهٔ idle هنوز به code/write policy نیاز دارد و migration جدید را قطعی نمی‌کند. هر device-history field نیازمند migration جداست.
- **هزینه/سرویس خارجی:** هزینهٔ مستقیم ندارد؛ HTTPS/host/operations لازم است.
- **تأیید مالک محصول:** **الزامی** برای logout/re-auth و مدت نشست؛ CTO cookie/security policy را تأیید کند.

### D-09 — CSRF و Origin

**وضعیت FP-004.1:** تأیید مشروط؛ شرط CTO و transition client هنوز ثبت نشده است. شرح دقیق raw-cookie/key rotation در `FP004_CTO_REVIEW_RESOLUTION.md` §۶.

- **وضعیت فعلی:** `lib/api.ts` فقط `Accept`/`Content-Type` و `credentials: include` دارد؛ CSRF token/Origin validation server-side در کد موجود نیست. `Session.tokenHash` در DB فقط SHA-256 raw cookie است؛ raw session token تنها در cookie و فیلد CSRF hash وجود ندارد.
- **گزینهٔ stateless:** token HMAC از **raw `fp_session` cookie دریافتی در همان request** با کلید `CSRF_HMAC_KEY` مستقل (نه از `Session.tokenHash`)؛ session ابتدا از DB lookup/revoke/expiry validate شود. Token از verify/session GET به UI داده شود، فقط memory، هدر روی writeها؛ exact Origin + JSON.
- **Rotation:** current+previous key با overlap محدود و constant-time؛ بازه باید بعد از انتخاب lifetime در D-08 و client-refresh behavior تعیین شود. پس از حذف previous، client token قدیمی refresh می‌خواهد. این روش migration ندارد.
- **جایگزین‌ها:** random synchronizer token و hash ذخیره‌شده در Session نیازمند `csrfTokenHash` schema migration/write است؛ صرف SameSite/Origin به‌تنهایی روش نهایی فرض نشود.
- **مزایا/ریسک:** HMAC stateless با schema فعلی سازگار است؛ compromise کلید/rollout ناهم‌زمان و XSS risk باقی می‌مانند. CSRF جای CSP/XSS controls نیست.
- **Frontend/Backend:** client فعلی هدر CSRF ندارد؛ route legacy را بی‌rollout نمی‌توان ناگهان بست. همزمان، legacy write مجوز bypass تولیدی نیست؛ D-09 gate قبل از cutover باید بسته شود.
- **هزینه/سرویس خارجی:** هزینهٔ مستقیم API ندارد؛ secret custody/rotation به host وابسته است و provider هنوز انتخاب نشده.

### D-10 — Rate-limit مشترک: Redis یا جایگزین

**وضعیت FP-004.1:** تأیید معماری؛ هیچ مجوز خرید، ایجاد حساب یا فعال‌سازی سرویس صادر نشده است.

- **وضعیت فعلی:** فقط `Map` محلی process؛ Redis dependency/service وجود ندارد. معماری Redis را برای cache/queue پیشنهاد کرده و Security doc شمارندهٔ rate را Redis می‌داند.
- **معماری تأییدشده:** shared atomic rate store با TTL، phone-key به‌شکل HMAC/opaque، proxy limit به‌عنوان مکمل و OTP در unavailable store با `503` fail-closed. Redis 7.x candidate است؛ provider/plan خرید یا فعال نشده و Redis منبع حقیقت session/business نیست.
- **جایگزین‌های عملیاتی:** PostgreSQL atomic counter/table سرویس تازه نمی‌خواهد ولی schema/cleanup/write contention و load DB دارد؛ edge limiter فقط IP را می‌شناسد؛ `Map` فقط local/dev/test.
- **مزایا/معایب و ریسک:** Redis کوچک/سریع و shared، اما سرویس، secret/network/ops و reset/eviction risk ایجاد می‌کند. `trustProxy` باید فقط proxyهای شناخته‌شده را trust کند.
- **تأثیر Frontend/Backend:** Frontend `429` و `Retry-After` را مثل امروز رعایت می‌کند؛ Backend store interface و multi-instance tests لازم دارد.
- **Schema/Migration:** Redis خیر؛ PostgreSQL alternative بله (table/index/cleanup); idempotency table در این تصمیم منظور نیست.
- **هزینه/سرویس خارجی:** Redis managed/self-host هزینهٔ مستقیم یا ops دارد؛ مقدار نامعلوم.
- **تأیید مالک محصول:** بله برای budget/provider؛ CTO معماری/fail mode را تأیید کند.

### D-11 — OTP Secret و Secret Rotation

**وضعیت FP-004.1:** تأیید؛ روش shared OTP HMAC current/previous پذیرفته شده، ولی provider/Secret Manager خریداری یا انتخاب نشده. TTL در overlap به D-07 وابسته است.

- **وضعیت فعلی:** `otpSecret` در هر process از `randomBytes(32)` default می‌گیرد؛ multi-replica verify شکست می‌خورد. `OtpChallenge.codeHash` HMAC-SHA256 است و ستون `char(64)`؛ secret در schema نیست.
- **پیشنهاد تأییدشده:** `OTP_HMAC_KEY` مستقل و حداقل ۳۲ بایت تصادفی، مشترک بین replicaها؛ current+previous key ring و constant-time verify. پیش از flip، همهٔ replicaها dual-key capable و K2 synchronized باشند؛ سپس current=K2/previous=K1 و پس از overlap مصوب K1 حذف شود. چون `OtpChallenge` کلید-ID ندارد، previous تا حداکثر عمر challengeهای ساخته‌شده با آن key + clock/deployment skew بماند. D-07 باز است و TTL واقعی 300s است؛ 120s را retention نهایی فرض نکنید. Emergency rotation بدون previous، challengeهای K1 را نیازمند reissue می‌کند.
- **جایگزین‌ها:** key per deployment/host ساده اما با multi-replica ناسازگار؛ ذخیرهٔ KID روی هر challenge انعطاف بیشتری می‌دهد ولی schema migration لازم است.
- **مزایا/معایب و ریسک:** Secret مشترک مشکل رفتار میان replicaها را می‌بندد؛ compromise key و استقرار ناهم‌زمان ریسک اصلی است. startup بدون key باید fail-fast کند؛ default random تولیدی ممنوع.
- **تأثیر Frontend/Backend:** Frontend فقط 401/410/423/429 را می‌بیند؛ Backend config validation، rotation/runbook و cross-instance test لازم دارد.
- **Schema/Migration:** current+previous یا invalidate active challenges خیر؛ اگر challengeهای چندنسخه‌ای باید بیش از یک دوره همزیستی کنند، `pepper_key_id` اضافه و migration لازم است.
- **هزینه/سرویس خارجی:** Secret Manager/KMS هزینه‌دار/وابسته به host؛ عدد/provider نامعلوم.
- **تأیید مالک محصول:** CTO/security approval لازم؛ مالک برای provider/cost و پیام UX هنگام invalidation تأیید دهد.

### D-12 — Version matrix و سازگاری package/runtime

**وضعیت FP-004.1:** تأیید نشده؛ candidateهای این بخش pin یا install نمی‌شوند. سازگاری CLI، Core، Adapter و TypeScript جداگانه در `FP004_CTO_REVIEW_RESOLUTION.md` §۵ ثبت شده است.

- **وضعیت فعلی:** Fastify 5.12.8، Prisma/Client 6.19.3، TypeScript 5.9.3 و Node typings 26.6.7 در lock؛ Nest ندارد؛ runtime مشاهده‌شده Node 20.20.2؛ Postgres 17.12 آزمون قبلی.
- **پیشنهاد فنی موقت:** NestJS `12.6.0` و `@nestjs/core/common/platform-fastify/testing` هم‌نسخه؛ Fastify `5.12.8` فعلی؛ Prisma/Client `6.19.3` فعلی؛ PostgreSQL `17.12` (نسخهٔ تست‌شده)؛ Node `22.12+` از خط 22 برای حداقل ثبت‌شدهٔ Nest12؛ TypeScript `5.9.3` فقط با API compile gate و بدون فرض سازگاری CLI. تمام این اعداد پیشنهادند، نه lockfile change.
- **هشدار سازگاری:** Nest 12.6.0 در ۲۰۲۶-۱۱-۲۰ منتشر شده و `@nestjs/platform-fastify` v12 برای Fastify 5 است؛ Nest 12 runtime docs حداقل Node 20.19+ یا 22.12+ را می‌گویند. این حداقل runtime را با **CLI/Schematics** اشتباه نگیرید: Nest 12 guide برای `nest new/generate/upgrade`، Node 22.22.3+، یا 24.15+، یا 26+ لازم می‌داند؛ و `@nestjs/schematics` v12 به TypeScript 6 peer نیاز دارد. TypeScript root فعلی 5.9.3 است؛ Nest application compile و CLI/schematics باید جداگانه qualify شوند. `@nestjs/config`, Swagger, RxJS و tooling باید با peer ranges دقیق چک شوند؛ versions در repo نیستند. Prisma 6 upgrade guide حداقل Node 18.18+, 20.9+ یا 22.11+ را اعلام می‌کند؛ v6 system-requirements، TypeScript اختیاری 4.7+ را ذکر می‌کند. `package-lock` فعلی Node 22/TypeScript 5.9 را برای برنامه بررسی می‌خواهد، نه فرض سازگاری کامل. Prisma v6 docs PostgreSQL 17/18 را فهرست می‌کنند. Node 20 از تاریخ بررسی EOL است و Node 22 در 2027-04-30 EOL می‌شود؛ اگر cutover بعد از آن باشد، runtime جدید باید دوباره qualify شود.
- **جایگزین‌ها:** Nest 11.x با TS5.9 ممکن است تغییر CLI را کم کند ولی یک major عقب‌تر است؛ Node24/26 عمر بیشتری دارد ولی پشتیبانی Nest/platform/provider در این ماتریس ثبت نشده و باید تست شود. Prisma7 upgrade را هم‌زمان انجام ندهید؛ Prisma7 driver-adapter/client تغییرات مستقل دارد.
- **مزایا/معایب و ریسک:** حفظ Fastify/Prisma lock و Postgres17 کاهش scope؛ Nest12 تازه/TS peer uncertainty و ESM/Node module-resolution مهم‌ترین ریسک‌ها.
- **تأثیر Frontend/Backend:** Frontend TS config جداست؛ API باید `api/tsconfig` مستقل (NodeNext/CommonJS strategy صریح) داشته باشد. در package واحد ممکن است compiler/types به Next هم اثر بگذارد، پس pin به‌صورت کنترل‌شده.
- **Schema/Migration:** نسخه‌ها به‌تنهایی خیر؛ Prisma 7 یا PG major upgrade تغییرات جداگانه و آزمون/migration مخصوص خود می‌خواهد.
- **هزینه/سرویس خارجی:** پکیج‌های اصلی متن‌باز؛ زمان توسعه/CI و runtime hosting هزینه‌دار است.
- **وضعیت FP-004.1:** D-12 تأیید نشده؛ نسخه‌ها فقط candidate/evidence هستند. CTO باید پس از بررسی CLI/Core/Adapter/TypeScript/Node matrix نسخهٔ جایگزین را صریحاً تأیید کند.

### D-13 — ساختار مخزن: `api/` یا `apps/api`

- **وضعیت فعلی:** Next و package root در ریشه؛ API فعلی `api/server.js`; Prisma در root. Architecture doc نمونه‌هایی از `apps/api` دارد، ولی این layout اجرا نشده.
- **پیشنهاد:** برای مهاجرت Auth، `api/src` در ریشه، Prisma در مسیر فعلی، Next و `lib/api.ts` دست‌نخورده. `apps/api`/npm workspaces را به تصمیم monorepo جدا واگذار کنید.
- **جایگزین‌ها:** monorepo/workspaces boundary تمیزتر و توسعهٔ چند سرویس آینده را آسان می‌کند ولی root scripts/lock/path/deploy و frontend packaging را همین حالا دست‌کاری می‌کند.
- **مزایا/معایب و ریسک:** کوچک‌ترین blast radius و rollback ساده‌تر؛ اگر بعداً Web/API release cadence متفاوت شود، جابه‌جایی آینده هزینه دارد.
- **تأثیر Frontend/Backend:** Frontend فعلاً بدون تغییر؛ build/API scripts در همان root با مسیر مستقل.
- **Schema/Migration:** ندارد.
- **هزینه/سرویس خارجی:** ندارد؛ هزینهٔ refactor/CI در گزینهٔ monorepo.
- **وضعیت FP-004.1:** D-13 layout `api/src` با Prisma در root و Frontend فعلی تأیید شده؛ انتقال به `apps/api`/workspaces در این تأیید نیست.

### D-14 — معنای Rollback و migrationهای بدون down

**وضعیت FP-004.1:** تأیید مشروط؛ شرط‌های دقیق CTO دریافت نشده‌اند. Pass criteria و restore drill در `FP004_CTO_REVIEW_RESOLUTION.md` §۸ آمده‌اند؛ تا امضای RPO/RTO و rehearsal، cutover no-go است.

- **وضعیت فعلی:** چهار migration موجود و down scripts در tree دیده نشده؛ Prisma Migrate rollback خودکار عمومی ندارد. API فعلی فقط local/dev/test؛ artifact تولیدی/remote وجود ندارد. کدها و FP-002 تغییرات محلی/commit‌نشده‌اند.
- **پیشنهاد:** اولین Nest cutover code-only و schema-neutral. برای تغییر schema بعدی فقط additive/expand-contract تا old code روی schema جدید کار کند. Rollback معمول: artifact قبلی را برگردان و DB را نگه دار. Snapshot restore فقط disaster recovery، در DB جدا، با WAL/PITR/replay و reconciliation؛ reset روی DB غیر `_test` ممنوع.
- **جایگزین‌ها:** down SQL برای هر migration نگه‌داشتن کاذبِ «rollback ساده» می‌دهد و ممکن است داده را حذف کند؛ restore به snapshot ساده است اما writeهای پس از snapshot را از دست می‌دهد مگر replay شود.
- **مزایا/معایب و ریسک:** code rollback بدون data-loss در schema سازگار؛ destructive migration همیشه یک گیت جدا و potentially downtime می‌خواهد. صفر data loss با daily-only backup قابل تضمین نیست.
- **تأثیر Frontend/Backend:** نسخهٔ قبلی Fastify/lockfile و route behavior قابل بازگشت؛ کلاینت تا پایان compatibility window مسیر قدیمی را دارد.
- **Schema/Migration:** migration جدید نیازمند approval/restore rehearsal؛ down file خودبه‌خود فرض نشود.
- **هزینه/سرویس خارجی:** storage/PITR/backup, staging clone و عملیات هزینه‌دار؛ مقدار نامعلوم.
- **تأیید مالک محصول:** CTO برای gate فنی؛ مالک برای downtime، RPO/RTO و هزینهٔ بازیابی.

### D-15 — CI، OpenAPI و محل قرارداد رسمی

**وضعیت FP-004.1:** تأیید مشروط؛ شرط دقیق CTO ثبت نشده و provider/CI/OpenAPI generator هنوز انتخاب/فعال نیستند.

- **وضعیت فعلی:** `docs/api/openapi.v1.yaml` و changelog در مخزن نیستند؛ API Spec آن‌ها را در Phase 2 وعده می‌دهد. remote در snapshot FP-003 موجود نبود؛ CI provider معلوم/فعال نیست.
- **پیشنهاد:** قرارداد نهایی در `docs/api/openapi.v1.yaml`; changelog در `docs/api/CHANGELOG.md`; OpenAPI 3.0.3 به‌عنوان baseline پیشنهادیِ tooling، فقط اگر generator منتخب همان schema را درست تولید کند؛ CI باید validate و contract tests را اجرا کند. GitHub Actions فقط candidate در صورت تأیید مالک/وجود repo remote؛ در غیر آن provider انتخاب نشود.
- **جایگزین‌ها:** OpenAPI دست‌نویس drift می‌کند؛ تولید خودکار بدون review ممکن است contract ناخواسته را public کند. OpenAPI 3.1 می‌تواند schemaهای JSON Schema جدیدتر را بیان کند ولی compatibility ابزار باید سنجیده شود.
- **مزایا/معایب و ریسک:** mock/test/client generation و auditability؛ حساسیت به Swagger/plugin peerها و CI secret exposure.
- **تأثیر Frontend/Backend:** Frontend می‌تواند contract/mock و type mapping استفاده کند؛ Backend باید source of truth روشن و diff review داشته باشد.
- **Schema/Migration:** ندارد.
- **هزینه/سرویس خارجی:** CI minutes/artifact retention/secret scanning می‌تواند هزینه‌دار باشد؛ مقدار و provider نامعلوم.
- **تأیید مالک محصول:** CTO برای schema/location؛ مالک برای provider/بودجه/secret access.

## ۴. منابع نسخه و سازگاری

نسخه‌های زیر فقط بر اساس lock محلی و مستند رسمی بررسی‌شده تا ۲۰۲۶-۱۱-۲۱ هستند؛ هیچ dependency نصب یا update نشده است.

| موضوع | منبع رسمی بررسی‌شده |
|---|---|
| Nest compatibility matrix و Node runtime requirement | [NestJS versions FAQ](https://docs.nestjs.com/faq/versions) |
| Nest v12 migration، Node CLI/runtime تفکیک و TypeScript/Schematics | [NestJS migration guide](https://docs.nestjs.com/migration-guide) |
| Nest 12.6.0 release (۲۰۲۶-۱۱-۲۰) | [NestJS v12.6.0 release notes](https://github.com/nestjs/nest/releases/tag/v12.6.0) |
| Fastify v5 Node requirement/breaking changes | [Fastify v5 migration guide](https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/) |
| Prisma 6 upgrade guide و حداقل Node (شامل Node 22.11+) | [Prisma ORM v6 upgrade guide](https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-6) |
| Prisma ORM v6 system requirements (TypeScript 4.7+) | [Prisma ORM v6 system requirements](https://www.prisma.io/docs/orm/v6/reference/system-requirements) |
| Prisma ORM v6 PostgreSQL support table | [Prisma ORM v6 supported databases](https://www.prisma.io/docs/orm/v6/reference/supported-databases) |
| Prisma v7 system requirements (برای مقایسهٔ upgrade بعدی، نه انتخاب فعلی) | [Prisma ORM v7 system requirements](https://www.prisma.io/docs/orm/v7/reference/system-requirements) |
| Node.js release/EOL schedule | [Node.js release schedule](https://github.com/nodejs/Release) |
| PostgreSQL major/minor support lifecycle | [PostgreSQL versioning policy](https://www.postgresql.org/support/versioning/) |
| TypeScript 5.9 release notes | [TypeScript 5.9 release notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-9.html) |

**محدودیت نتیجهٔ version review:** اطلاعات peer ranges دقیق برای `@nestjs/config`, `@nestjs/swagger`, `@nestjs/testing` و TypeScript toolchain را نمی‌توان از lock فعلی اثبات کرد چون هیچ‌یک نصب نیستند. پیش از هر package change باید `peerDependencies`, `engines`, ESM/CJS resolution، `@types/node` هم‌نسخهٔ runtime و build/test روی lock آزمایشی جداگانه بررسی شوند؛ این مرحله هنوز انجام نشده و به معنی approval یا نصب نیست.

## ۵. ماتریس وضعیت پس از CTO Review

مرجع رسمی وضعیت D-01…D-15، شرایط تکمیلی، موانع و امضاها: `docs/phase2/FP004_CTO_REVIEW_RESOLUTION.md`. «تأیید مشروط» در این جدول تأیید نهایی نیست؛ هزینه‌ها quote نشده‌اند.

| ID | پیشنهاد/موضوع | وضعیت دقیق CTO | تصمیم مالک محصول | سرویس/هزینه | Schema/Migration محتمل |
|---|---|---|---|---|---|
| D-01 | مسیر v1 انتخاب نقش و role mapping | تأیید مشروط؛ شرط‌ها ثبت نشده | نقش/UX در صورت درخواست صاحب محصول | مستقیم ندارد | خیر با activeRole فعلی |
| D-02 | هم‌راستاسازی API Spec/Architecture/Security | نیازمند اصلاح | فقط semantics محصولیِ نیازمند تصمیم | CI/contract-test زمان توسعه | عموماً خیر |
| D-03 | حفظ پنج مسیر legacy/deprecation | تأیید | طبق پذیرش legacy policy | telemetry/لاگ ممکن | خیر |
| D-04 | Register/Login مستقل، نقش و profile اولیه، Terms/OTP | **Option C مصوب مالک محصول در FP-005** | تصمیم محصول ثبت شد؛ امضای رسمی/نام ارائه نشده | توسعه/SMS؛ تعرفه نامعلوم | RegistrationIntent/profile/Terms/KYC محتمل؛ هیچ migration مصوب نیست |
| D-05 | static/typed permission catalog در برش اول | تأیید | تصمیم جدیدی در دستور CTO اعلام نشده | مستقیم ندارد | خیر؛ dynamic catalog خارج از تأیید |
| D-06 | 404 خارج scope، 403 اقدام ممنوع | تأیید | تصمیم جدیدی در دستور CTO اعلام نشده | مستقیم ندارد | خیر |
| D-07 | OTP TTL/rate/resend/attempts | نیازمند تصمیم مالک محصول | **تصمیم مالک محصول لازم** | SMS + store مشترک؛ عدد نامعلوم | Redis: خیر؛ PG counter: بله |
| D-08 | session TTL، idle، cookie و re-auth | تأیید مشروط؛ شرط‌ها ثبت نشده | **گزینه و آثار آماده؛ مالک انتخاب کند** | DB write/load و host/TLS | فیلدها موجود؛ تغییر policy نیازمند کد، نه migration حتمی |
| D-09 | CSRF token/Origin/rotation | تأیید مشروط؛ شرط‌ها ثبت نشده | client transition در برنامهٔ بعدی | مستقیم ندارد؛ secret-store cost جدا | HMAC-derived: خیر؛ stateful token: بله |
| D-10 | shared rate-limit architecture | تأیید معماری؛ **بدون مجوز خرید** | بودجه/provider تصمیم‌گیری نشده | Redis/ops هزینه‌محرک دارد | Redis: خیر؛ PG alternative: بله |
| D-11 | shared OTP HMAC key و current/previous rotation | تأیید | سرویس secret خریداری نشده | Secret Manager/KMS ممکن است هزینه داشته باشد | خیر با دو key؛ KID ذخیره‌شده بله |
| D-12 | Nest/CLI/Core/Adapter/Node/TS version matrix | تأیید نشده | بدون تصمیم تجاری؛ CTO version approval لازم | runtime/CI احتمالی | خیر در port اولیه |
| D-13 | layout `api/src` کنار root Next/Prisma | تأیید | بدون تصمیم جدید | مستقیم ندارد | خیر |
| D-14 | schema-compatible code rollback و restore rehearsal | تأیید مشروط؛ شرط‌ها ثبت نشده | RPO/RTO/downtime/cost در گیت بازیابی | backup/PITR/staging هزینه‌محرک | فقط اگر migration بعدی لازم شود |
| D-15 | OpenAPI/CI gates | تأیید مشروط؛ شرط‌ها ثبت نشده | provider/budget فقط پس از انتخاب | CI minutes/storage/scan | خیر |

این جدول وضعیت‌های CTO را بازنویسی فنی می‌کند، نه این‌که شرایط ناگفتهٔ CTO را حدس بزند. برای وضعیت دقیق/closure criteria و امضاهای خالی، به resolution file مراجعه شود.
