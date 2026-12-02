# FP-002 — گزارش ممیزی خط مبنا و تثبیت Phase 2

- **تاریخ ممیزی:** ۲۰۲۶-۱۱-۲۱ (Asia/Tehran)
- **مخزن:** `/home/user/franchise-plus-platform`
- **شاخه:** `phase2/auth-ui`
- **HEAD در شروع و پایان ممیزی:** `87608295f408e29c341665820db9f7be623e3a60` (`8760829`)
- **وضعیت این سند:** گزارش شواهد و شکاف‌ها؛ **تأیید پذیرش Phase 2 نیست**.

> پذیرش مشروط Auth UI، اگر/وقتی انجام شود، فقط همان برش را پوشش می‌دهد و به‌معنای پذیرش کامل Phase 2 یا مجوز ورود به فاز بعد نیست. در این مأموریت هیچ طراحی یا backend بازنویسی نشد و هیچ قابلیت تجاری جدیدی ساخته نشد. هیچ commit، push، merge، deploy، سرویس پولی یا انتشار عمومی انجام نشد.

## ۱. جمع‌بندی مدیریتی

FP-002 در محدودهٔ ممیزی و تثبیت خط مبنا انجام شد: شش فرمان اعتبارسنجی اجرا شدند، مهاجرت‌ها روی پایگاه‌دادهٔ آزمایشی تازه اعمال شدند، گردش واقعی Chromium → رابط کاربری → API محلی → PostgreSQL آزمایشی با SMS mock بررسی شد و ۱۶ تصویر واقعی در دو اندازه تهیه شد.

نتیجه‌ها:

- هر شش فرمان درخواستی موفق‌اند؛ تست UI برابر **۱۷/۱۷** و تست Auth تازه برابر **۱۴/۱۴** است.
- گردش واقعی OTP → نشست سمت سرور → دریافت حساب/نقش از DB → انتخاب نقش → خروج → رد دسترسی پس از خروج موفق بود. پاسخ‌های API در مرورگر mock نشدند.
- ۱۶ تصویر در `docs/phase2/screenshots/fp-002/` ذخیره شده‌اند.
- اختلاف معماری حل‌نشده است: مستندات NestJS را خط مبنا می‌دانند؛ کد API از Fastify استفاده می‌کند و هیچ rationale یا تأیید کتبی برای جایگزینی NestJS پیدا نشد.
- کار موجود یک **برش محلی احراز هویت** است، نه پیاده‌سازی کامل جریان MVP یا کل Phase 2. Redis، فضای خصوصی فایل، SMS واقعی، میزبانی/DB عملیاتی، CI و استقرار تولیدی وجود ندارند.
- ممیزی تصویری یک نقص قابل‌اندازه‌گیری در `/panel/admin/` موبایل یافت: در viewport برابر 390px، عرض سند 635px است؛ یعنی 245px سرریز افقی. این مورد فقط گزارش شد و اصلاح نشد.
- بخشی از اسناد هنوز واقعیت قبلی «API/DB/تست وجود ندارد» را بیان می‌کنند؛ آن وضعیت با کد و تست‌های فعلی منطبق نیست.

**تصمیم:** برخی شواهد Auth و build سبزند؛ اما Phase 2 **بسته/پذیرفته اعلام نمی‌شود**. هیچ فاز بعدی آغاز نشده است.

## ۲. وضعیت Git و تغییرات

### ۲.۱ خروجی واقعی در انتهای ممیزی

`git status --short`:

```text
 M README.md
 M api/README.md
 M api/auth.test.js
 M api/server.js
 M app/globals.css
 M app/layout.tsx
 M components/shell.tsx
 M package-lock.json
 M package.json
 M scripts/test-auth.sh
?? app/account/
?? app/login/
?? docs/phase2/AUTH_DEPLOYMENT_PLAN.md
?? docs/phase2/AUTH_UI_HARDENING_REPORT.md
?? docs/phase2/CTO_BASELINE_AUDIT.md
?? docs/phase2/screenshots/
?? lib/api.ts
?? scripts/check-static-export.cjs
?? tests/
?? vitest.config.mts
```

`git status --short --untracked-files=all`، برای مشخص‌کردن فایل‌های داخل پوشه‌های untracked:

```text
 M README.md
 M api/README.md
 M api/auth.test.js
 M api/server.js
 M app/globals.css
 M app/layout.tsx
 M components/shell.tsx
 M package-lock.json
 M package.json
 M scripts/test-auth.sh
?? app/account/page.tsx
?? app/login/demo/page.tsx
?? app/login/page.tsx
?? docs/phase2/AUTH_DEPLOYMENT_PLAN.md
?? docs/phase2/AUTH_UI_HARDENING_REPORT.md
?? docs/phase2/CTO_BASELINE_AUDIT.md
?? docs/phase2/screenshots/fp-002/account-desktop-1440.png
?? docs/phase2/screenshots/fp-002/account-mobile-390.png
?? docs/phase2/screenshots/fp-002/admin-dashboard-desktop-1440.png
?? docs/phase2/screenshots/fp-002/admin-dashboard-mobile-390.png
?? docs/phase2/screenshots/fp-002/franchisor-dashboard-desktop-1440.png
?? docs/phase2/screenshots/fp-002/franchisor-dashboard-mobile-390.png
?? docs/phase2/screenshots/fp-002/homepage-desktop-1440.png
?? docs/phase2/screenshots/fp-002/homepage-mobile-390.png
?? docs/phase2/screenshots/fp-002/login-desktop-1440.png
?? docs/phase2/screenshots/fp-002/login-mobile-390.png
?? docs/phase2/screenshots/fp-002/opportunities-desktop-1440.png
?? docs/phase2/screenshots/fp-002/opportunities-mobile-390.png
?? docs/phase2/screenshots/fp-002/opportunity-details-desktop-1440.png
?? docs/phase2/screenshots/fp-002/opportunity-details-mobile-390.png
?? docs/phase2/screenshots/fp-002/receiver-dashboard-desktop-1440.png
?? docs/phase2/screenshots/fp-002/receiver-dashboard-mobile-390.png
?? lib/api.ts
?? scripts/check-static-export.cjs
?? tests/auth-ui.test.tsx
?? tests/mocks/next-link.tsx
?? tests/mocks/next-navigation.ts
?? tests/setup.ts
?? vitest.config.mts
```

وضعیت شاخه و سابقه:

```text
$ git branch --show-current
phase2/auth-ui

$ git log -5 --oneline
8760829 merge: audited auth slice with logout and role bootstrap (verified 11/11 on PostgreSQL 17)
4cc64e1 feat(auth): seed roles, audit auth events and support logout
82bae94 merge: local OTP auth slice (independently verified: 10/10 tests on PostgreSQL 17)
1da6172 fix(auth): normalize Iranian phones and persist RBAC cases
54dc049 feat(auth): add local OTP session API
```

```text
$ git diff --stat
 README.md            |   26 +-
 api/README.md        |    8 +-
 api/auth.test.js     |   64 +
 api/server.js        |  131 +-
 app/globals.css      |  162 ++
 app/layout.tsx       |    2 +-
 components/shell.tsx |    5 +-
 package-lock.json    | 4255 +++++++++++++++++++++++++++++++++++++++-----------
 package.json         |   15 +-
 scripts/test-auth.sh |    0
 10 files changed, 3689 insertions(+), 979 deletions(-)
```

```text
$ git diff --check
[بدون خروجی؛ exit code 0]

$ git remote -v
[بدون خروجی؛ remote تعریف نشده است]
```

`git diff --summary` یک تغییر mode از `100755` به `100644` برای `scripts/test-auth.sh` نشان می‌دهد؛ اسکریپت از طریق `sh` فراخوانی می‌شود. تغییرهای tracked بالا پیش از این ممیزی در working tree وجود داشتند؛ در FP-002 هیچ‌یک reset، حذف یا commit نشدند. گزارش حاضر و ۱۶ تصویر، فایل‌های تازه و untracked هستند و در `git diff --stat` وارد نمی‌شوند. **HEAD در ابتدا و انتهای کار یکسان ماند.**

### ۲.۲ خط مبنای آغاز کار

در آغاز FP-002، پیش از افزودن گزارش و تصاویر، همان ۱۰ فایل tracked بالا modified بودند. فایل‌های untracked موجود از قبل عبارت بودند از `app/account/page.tsx`, `app/login/demo/page.tsx`, `app/login/page.tsx`, دو گزارش Auth در `docs/phase2/`, `lib/api.ts`, `scripts/check-static-export.cjs`, چهار فایل زیر `tests/` و `vitest.config.mts`. در این ممیزی به آن‌ها دست زده یا آن‌ها را پاک نکردم.

## ۳. مقایسهٔ ده سند اصلی با واقعیت مخزن

| سند | چیزی که سند می‌گوید | واقعیت مشاهده‌شده / شکاف |
|---|---|---|
| `docs/PROJECT_MASTER.md` | قواعد محصول و مدل Managed پابرجاست؛ `Next.js, NestJS, PostgreSQL, Prisma` پیشنهاد فنی‌اند و تأیید نهایی در Phase 2 خواسته شده است. | بعضی بندهای وضعیت هنوز می‌گویند API/DB/Auth وجود ندارد؛ با برش Auth فعلی ناسازگارند. قواعد محصول و منع انتشار/فعالیت تجاری بدون تأیید همچنان حاکم‌اند. |
| `docs/PROJECT_ROADMAP.md` | Phase 2 محلی و گیت‌دار است؛ MVP یک جریان محدود دارد؛ Franchisor self-service و فازهای بعد scope جدا هستند. | این محدودیت‌ها با مأموریت حاضر سازگارند، اما وضعیت آغازینِ «API-level auth/session وجود ندارد» اکنون منسوخ است. سبز بودن Auth UI یا این گزارش، گیت Phase 2/مالک را به‌تنهایی نمی‌بندد. |
| `docs/TECHNICAL_ARCHITECTURE.md` | خط مبنای Backend را NestJS و REST نسخه‌دار ثبت می‌کند؛ در جدول وضعیت، لایهٔ سرور را پیاده‌نشده می‌داند. | API موجود Fastify است و فقط به‌صورت سرویس محلی احراز هویت اجرا شد. PostgreSQL/Prisma نیز محلی وجود دارند. بخش «سرور وجود ندارد» با واقعیت فعلی قدیمی است. |
| `docs/DATABASE_SCHEMA.md` | PostgreSQL و Prisma؛ مدل کامل محصول و مهاجرت‌ها را توصیف می‌کند؛ وضعیت DB تولیدی را ندارد. | `schema.prisma` هشت مدل foundation/auth/RBAC دارد، نه مدل کامل بلندمدت سند. چهار migration وجود دارد و روی DB آزمایشی تازه اعمال شدند. بخش‌هایی از وضعیت «API وجود ندارد/این نوبت آزمون نمی‌کند» اکنون stale است. |
| `docs/API_SPECIFICATION.md` | قرارداد REST v1 با مسیر پایهٔ `/api/v1` و قالب‌ها/نام‌گذاری مشخص؛ در متن می‌گوید هیچ endpointی پیاده نشده است. | برش فعلی مسیرهای unversioned مانند `/api/auth/*` و `/api/me` دارد. قرارداد، response shape و versioning باید با CTO هم‌راستا شوند؛ کل گروه‌های API کسب‌وکار هنوز ساخته نشده‌اند. |
| `docs/SECURITY_AND_ACCESS_CONTROL.md` | وضعیت امروز را فاقد API-level auth/session/active-role می‌داند و ماتریس گستردهٔ مجوز، S3، رمزنگاری و عملیات را طرح می‌کند. | برای Auth، نشست سمت سرور، OTP، نقش فعال، rate limit و audit code/tests موجودند؛ این امر **اثبات کامل ماتریس امنیتی سند نیست**. مجوزدهی جریان‌های کسب‌وکار، مدارک، MFA، رمزنگاری میدانی و CI امنیتی همچنان اثبات نشده‌اند. |
| `docs/UI_UX_DESIGN_SYSTEM.md` | سیستم بصری Phase 1، بدهی‌های طراحی و پذیرش را ثبت کرده؛ می‌گوید ناوبری موبایل وجود ندارد. | کد فعلی در `components/shell.tsx` منوی drawer موبایل دارد، پس آن بخش از سند قدیمی است. بدهی‌های Kalameh، حداقل اندازه/کنتراست و سایر موارد باید دوباره در برابر نسخهٔ فعلی سنجیده شوند. ممیزی حاضر یک سرریز واقعی در Admin موبایل ثبت کرد. |
| `docs/TESTING_AND_ACCEPTANCE.md` | می‌گوید تست خودکار/ابزارها وجود ندارند و Phase 2 شروع نشده است. | Vitest، Testing Library و تست‌های DB/API اکنون موجودند و این ممیزی آن‌ها را اجرا کرد. CI انتخاب/اجرا نشده و تمام ماتریس‌های پذیرش، Playwright پایدار در repo، axe/a11y و مراحل بعدی هنوز سبز نیستند. |
| `docs/DEVELOPER_EXECUTION.md` | NestJS را baseline می‌داند و Node 22 را پیشنهاد می‌کند؛ می‌گوید test/API setup وجود ندارد. | کد Fastify دارد؛ محیط ممیزی Node 20.20.2/npm 10.8.2 بود. تست/API setup بخشی از working tree فعلی است. این دو اختلاف بدون تصمیم ثبت‌شده حل‌شده تلقی نمی‌شوند. |
| `docs/DEPLOYMENT_AND_OPERATIONS.md` | توپولوژی هدف NestJS، PostgreSQL، Redis و S3 را توصیف می‌کند و می‌گوید میزبان/استقرار تولیدی انتخاب نشده است. | عدم وجود میزبان، Redis/S3، CI، backup و deployment تولیدی همچنان درست است. topology هدف هنوز اجرا نشده و هیچ deploy در این مأموریت انجام نشد. |

### ۳.۱ Fastify در برابر NestJS — تصمیم باز

- `PROJECT_MASTER.md`، NestJS را در مجموعهٔ پیشنهادهای فنی می‌گذارد و **تأیید نهایی را به Phase 2** موکول می‌کند؛ بنابراین این سند به‌تنهایی انتخاب نهایی را ثابت نمی‌کند.
- `TECHNICAL_ARCHITECTURE.md` و `DEVELOPER_EXECUTION.md` NestJS را خط مبنا/انتخاب فنی ثبت کرده‌اند.
- `api/server.js`, `api/README.md` و `package.json` نشان می‌دهند برش Auth با Fastify 5.12.8 ساخته شده است. `api/README.md` سرویس را local-only و غیرتولیدی توصیف می‌کند؛ در آن rationale یا تأیید CTO برای تغییر NestJS به Fastify ثبت نشده است.

**نتیجه:** دلیل تصمیم Fastify در شواهد مخزن پیدا نشد و تأیید آن نامعلوم/ثبت‌نشده است. در این ممیزی نه Fastify را به‌عنوان انتخاب نهایی تأیید کردم و نه Backend را به NestJS بازنویسی کردم. پیش از توسعهٔ بیشتر، CTO باید این انتخاب و تفاوت مسیرهای API را صریحاً تعیین کند.

### ۳.۲ وضعیت مؤلفه‌ها

| مؤلفه | وضعیت واقعی |
|---|---|
| Web | Next.js 15.5.29، React 19.3.1، TypeScript 5.9.3؛ build به خروجی static export منتهی می‌شود. صفحات فرصت و داشبورد هنوز دادهٔ نمایشی دارند. |
| API | Fastify 5.12.8؛ برش Auth محلی، مسیرهای بدون `/api/v1`؛ در `api/server.js` شروع production رد می‌شود و listener برنامه روی `127.0.0.1` است. |
| PostgreSQL | PostgreSQL 17.12 محلی؛ DB آزمایشی مجزا با نام دارای پسوند `_test`. هیچ DB تولیدی یا عملیاتی استفاده نشد. `.env` به DB توسعهٔ جدا اشاره می‌کند و برای `test:auth:fresh` استفاده نشد. |
| Prisma | Prisma و Client نسخهٔ 6.19.3؛ schema معتبر؛ چهار migration در مخزن. Full schema بلندمدت در سند، معادل schema محدود فعلی نیست. |
| Redis | کلاینت Redis/BullMQ یا سرویس Redis در package/runtime مشاهده نشد؛ پیاده‌سازی نشده است. |
| Storage | S3-compatible client/bucket یا storage service مشاهده نشد؛ فایل‌های عمومی شامل `og.png` و فونت‌ها هستند. فایل خصوصی مدارک پیاده نشده است. |
| SMS | adapter صریح `mock-only` با نگهداری موقت در حافظه؛ SMS provider/هزینه‌دار وصل نیست. کد OTP فقط در پاسخ development، با فلگ توسعهٔ مربوط، قابل برگشت است. |
| CI/استقرار | remote Git، workflow CI، میزبان، دامنه، backup و deploy تولیدی تأیید/اجرا نشده‌اند. |

## ۴. اسرار و مرزهای امنیتی

- `.env` حاضر است، به‌وسیلهٔ `.gitignore` نادیده گرفته می‌شود و در Git index نیست. فقط کلیدهای آن بررسی شدند؛ **هیچ مقدار محرمانه‌ای در این گزارش چاپ نشده است**. فایل به‌عنوان DSN توسعهٔ محلی شناخته شد؛ مقادیر آن برای آزمون تازه/مخرب استفاده نشدند.
- `.env.example` tracked است و چهار کلید نمونه دارد؛ مقدار DSN و password خالی است و بقیه مقادیر نمونه‌اند. بنابراین template دارای راز واقعی نیست، اما DSN خالی به‌تنهایی connection string قابل‌استفاده نمی‌سازد.
- بررسی محدودِ تاریخچه روی ۱۲۶ Git blob قابل‌دسترسی و تطبیق مقادیر جاری `.env` با blobها، افشای مشخصی از راز زنده پیدا نکرد. heuristicهای نام متغیرهای Auth false positive داشتند. این نتیجه **اسکن جامع امنیتی یا تضمین نبود راز نیست**؛ remoteای برای بررسی شاخه‌های remote وجود ندارد.
- `npm run build`، بررسی static-export را با نتیجهٔ موفق تمام کرد: demo route و فایل/مقدار حساس در artifact گزارش‌شده وجود نداشت. `npm audit` نیز صفر آسیب‌پذیری گزارش کرد. این دو نتیجه جایگزین secret scanner/CI یا بازبینی امنیتی کامل نیستند.
- endpoint آزمایشی روی loopback و SMS mock اجرا شد؛ API و proxy محلی پس از تست متوقف شدند. قید local-only/رد production در کد دست‌نخورده ماند؛ هیچ کنترل production تضعیف یا حذف نشد.

## ۵. نسخه‌ها، مهاجرت و نتایج واقعی تست

### ۵.۱ محیط

- Node.js: `v20.20.2`
- npm: `10.8.2`
- PostgreSQL server: `17.12` (Debian package `17.12-0+deb13u1`)
- Prisma / Prisma Client: `6.19.3`
- Next.js: `15.5.29`
- Chromium: `156.0.8078.108` (Debian 13)

Node 20 اجرا شد؛ `DEVELOPER_EXECUTION.md`، Node 22 را **پیشنهاد** می‌کند. PostgreSQL 17 حداقل نسخهٔ 16+ مستندشده را برآورده می‌کند.

### ۵.۲ شش فرمان درخواستی

| فرمان | نتیجهٔ اجرای تازه در FP-002 |
|---|---|
| `npm run typecheck` | PASS — exit 0، بدون خطای TypeScript |
| `npm run test:ui` | PASS — ۱ فایل تست؛ **۱۷/۱۷** تست موفق |
| `npm run test:auth:fresh` | PASS — ابتدا فقط DB مجزای `franchise_plus_auth_test` reset شد؛ چهار migration اعمال شد؛ **۱۴/۱۴** تست موفق، ۰ fail |
| `npm run db:validate` | PASS — Prisma schema معتبر |
| `npm run build` | PASS — Next.js build و static export؛ ۲۱ صفحهٔ static تولید شد؛ Static export safety check موفق |
| `npm audit` | PASS — `found 0 vulnerabilities` |

علاوه بر شش فرمان، `npx prisma migrate status` با DSN همان DB آزمایشی اجرا شد: **۴ migration پیدا شد؛ schema up to date بود**. نام migrationها:

1. `20261121000000_phase2_foundation`
2. `20261121120000_auth_api_slice`
3. `20261121130000_auth_rbac_cases`
4. `20261121140000_seed_system_roles`

`pg_isready` روی localhost موفق بود. آزمون `test:auth:fresh` فقط پایگاه‌دادهٔ آزمایشی را reset کرد؛ `.env`/DB توسعه و DB عملیاتی استفاده نشدند. اجرای rollback/down migration در این مأموریت انجام نشد.

### ۵.۳ مرورگر واقعی ↔ API ↔ PostgreSQL

محیط آزمون روی loopback ساخته شد: static export محلی در `127.0.0.1:4174` با proxy هم‌مبدأ به Auth API روی `127.0.0.1:4020`؛ API با `NODE_ENV=development` و SMS adapter `mock-only` بود و به همان DB با پسوند `_test` وصل شد. Chromium واقعی استفاده شد؛ هیچ route یا پاسخ API در Frontend mock نشد.

گردش انجام‌شده و پاسخ HTTP واقعی:

| گام | پاسخ/نتیجه |
|---|---|
| درخواست OTP | `201`; adapter پاسخ `mock-only` بود و ارسال SMS واقعی انجام نشد |
| تأیید OTP | `200`; نشست server-side ساخته شد |
| خواندن `/api/me` | `200`; حساب و دو نقش از DB آزمایشی برگشتند |
| انتخاب نقش اختصاص‌یافته | `200`; نقش فعال در session DB ثبت شد |
| خروج | `200`; کوکی session پاک شد و session در DB revoke شد |
| خواندن `/api/me` پس از خروج | `401`; صفحهٔ حساب نیز حالت «نشست فعال پیدا نشد» نشان داد |

تأیید مستقل DB بعد از مرورگر نشان داد session revoke شده، نقش فعال انتخاب‌شده در رکورد session ثبت شده و audit eventهای login، تغییر نقش و logout ایجاد شده‌اند. فقط fixture ساختگی استفاده شد؛ شماره/شناسه یا OTP در این گزارش چاپ نشده و کد OTP در آزمون ذخیره/گزارش نشد. مرورگر در بعضی نمای signed-out پاسخ‌های `401` موردانتظار دید؛ این‌ها خطای مجوزِ مورد انتظارند، نه موفقیت API جعلی.

این E2E فقط برش Auth را پوشش می‌دهد؛ **ثبت پرونده، احراز مستقل تجاری، درخواست همکاری، تصمیم Admin، انتشار فرصت و گفت‌وگوی واقعی در این مأموریت E2E نشدند**. API آزمایشی و proxy پس از اجرا متوقف شدند؛ PostgreSQL محلی برای محیط تست روشن ماند.

## ۶. مرور بصری و تصاویر

### ۶.۱ روش و مسیر فایل‌ها

۱۶ screenshot فول‌پیج در Chromium از build واقعی محلی گرفته شد: عرض desktop دقیقاً **۱۴۴۰ CSS px** و mobile دقیقاً **۳۹۰ CSS px**، بدون ویرایش تصویر یا تغییر طراحی. برای نمایش همهٔ بخش‌های موجود، صفحه به‌صورت طبیعی اسکرول شد تا revealهای موجود اجرا شوند. صفحهٔ Account در تصاویر، حالت **بدون نشست** را نشان می‌دهد؛ گردش authenticated جداگانه در E2E بالا بررسی شد. محتوای داشبورد/فرصت‌ها همان دادهٔ ساختگی نسخهٔ نمایشی است.

**پوشه:** `docs/phase2/screenshots/fp-002/` — ۱۶ PNG، حدود ۴٫۲ MB.

| صفحه | Desktop 1440px | Mobile 390px |
|---|---|---|
| Homepage | [homepage-desktop-1440.png](screenshots/fp-002/homepage-desktop-1440.png) | [homepage-mobile-390.png](screenshots/fp-002/homepage-mobile-390.png) |
| Opportunities | [opportunities-desktop-1440.png](screenshots/fp-002/opportunities-desktop-1440.png) | [opportunities-mobile-390.png](screenshots/fp-002/opportunities-mobile-390.png) |
| Opportunity Details (`kafe-arka`) | [opportunity-details-desktop-1440.png](screenshots/fp-002/opportunity-details-desktop-1440.png) | [opportunity-details-mobile-390.png](screenshots/fp-002/opportunity-details-mobile-390.png) |
| Login | [login-desktop-1440.png](screenshots/fp-002/login-desktop-1440.png) | [login-mobile-390.png](screenshots/fp-002/login-mobile-390.png) |
| Account — signed out | [account-desktop-1440.png](screenshots/fp-002/account-desktop-1440.png) | [account-mobile-390.png](screenshots/fp-002/account-mobile-390.png) |
| Receiver Dashboard | [receiver-dashboard-desktop-1440.png](screenshots/fp-002/receiver-dashboard-desktop-1440.png) | [receiver-dashboard-mobile-390.png](screenshots/fp-002/receiver-dashboard-mobile-390.png) |
| Franchisor Dashboard | [franchisor-dashboard-desktop-1440.png](screenshots/fp-002/franchisor-dashboard-desktop-1440.png) | [franchisor-dashboard-mobile-390.png](screenshots/fp-002/franchisor-dashboard-mobile-390.png) |
| Admin Dashboard | [admin-dashboard-desktop-1440.png](screenshots/fp-002/admin-dashboard-desktop-1440.png) | [admin-dashboard-mobile-390.png](screenshots/fp-002/admin-dashboard-mobile-390.png) |

### ۶.۲ یافتهٔ mobile overflow

برای هر هشت مسیر، `documentElement.scrollWidth` در viewport 390px بررسی شد. هفت مسیر در 390px ماندند؛ `/panel/admin/` به **635px** رسید (`clientWidth=390`)، یعنی **245px سرریز افقی**. محتوای جدول صف در عرض موبایل از قاب بیرون می‌زند. این نتیجه با معیار مستند صفر horizontal scroll ناسازگار است و باید به‌عنوان نقص باز ثبت شود؛ طبق دستور، در این ممیزی هیچ redesign/fix انجام نشد.

### ۶.۳ Kalameh، Hero، تصویر، حرکت و Design System

- **Kalameh:** فایل/مجوز Kalameh در repo/public حاضر نیست. بدنه با Vazirmatn Variable، تیترها با Estedad و نقل‌قول با Gulzar تعریف شده‌اند. Kalameh همچنان بدهی هویتی و نیازمند فایل و مجوز مالک است.
- **Hero video:** هیچ `<video>`، فایل ویدئویی یا Hero Video فعال پیدا نشد. Hero عمداً از ترکیب گرافیکی/کارت‌های نمایشی استفاده می‌کند؛ مستندات آن را بدون ویدئوی ساختگی می‌خواهند.
- **تصاویر:** `public/` شامل `og.png` و فایل مجوز فونت است؛ عکس محصول/برند یا media asset واقعی در آن نیست. تصویرسازی Hero از عناصر گرافیکی رابط است. برندها، اعداد و داشبوردهای screenshot دادهٔ ساختگی‌اند.
- **انیمیشن:** reveal موجود از `IntersectionObserver` و transitionهای CSS استفاده می‌کند؛ `prefers-reduced-motion: reduce` نیز در stylesheet پشتیبانی می‌شود. هیچ انیمیشن جدیدی افزوده نشد.
- **Design System:** سند `docs/UI_UX_DESIGN_SYSTEM.md` پالت، توکن‌ها و بدهی‌های شناخته‌شده را توصیف می‌کند؛ هنوز draft برای تأیید مالک است. ادعای «ناوبری موبایل وجود ندارد» در آن با drawer فعلی کد ناسازگار شده است. Kalameh، اندازهٔ هدف لمسی/کنتراست و دسترس‌پذیری باید در پذیرش تازه دوباره سنجیده شوند. علاوه بر آن، سرریز Admin بالا با شواهد این ممیزی ثبت شد.
- **مرجع هنری:** صفحهٔ [Folio at Fifty — Legacy در Dribbble](https://dribbble.com/shots/27907480-Folio-at-Fifty-Legacy) بررسی شد. صفحه از پالت تاریک/سرمه‌ای، کرم، طلایی/سبز خاموش و تم editorial «Legacy» استفاده می‌کند. هیچ تصویر، CSS یا طراحی از مرجع کپی یا در محصول اعمال نشد؛ درخواست این مأموریت فقط ثبت وضعیت و screenshot بود.

## ۷. موارد باز، محدودیت‌ها و پیشنهاد گام بعد

### تکمیل‌شده در FP-002

- خروجی Git، branch، history، tracked diff و remotes ثبت شد؛ هیچ تغییری reset نشد.
- بررسی اولیهٔ معماری/اسرار، اجرا و ثبت شش فرمان، migration status، E2E واقعی Auth و ۱۶ screenshot انجام شد.
- خدمات آزمون API/proxy پس از کار متوقف شدند؛ هیچ اتصال پولی یا انتشار عمومی برقرار نشد.

### ناقص/باز (مانع اعلام پذیرش کامل Phase 2)

1. **تصمیم NestJS/Fastify و قرارداد API:** تأیید کتبی/rationale نداریم؛ قرارداد `/api/v1` مستند با مسیرهای فعلی هماهنگ نیست.
2. **دامنهٔ Phase 2:** فقط Auth/Foundation حاضر است؛ schema و API کل MVP، CI و سایر گیت‌های امنیتی/عملیاتی در این شواهد پوشش داده نشده‌اند.
3. **پذیرش مهاجرت:** migrationهای up روی DB خالی/آزمایشی اعمال شدند، اما down/rollback و CI بازتولیدپذیر اجرا نشد.
4. **طراحی/واکنش‌گرایی:** سرریز 245px در Admin موبایل؛ دسترس‌پذیری کامل، focus management، axe و آزمون در مرورگرهای دیگر این مأموریت راستی‌آزمایی نشد.
5. **دارایی‌های برند و محتوا:** Kalameh و مجوز، متن حقوقی، برند واقعی، قیمت‌ها و سایر تأییدهای مالک همچنان بازند.
6. **عملیات:** Redis، S3، SMS provider، میزبان، domain/TLS، backup/restore و CI/CD آماده/تأیید نیستند. Git remote نیز تنظیم نشده است.
7. **استقرار UI/API:** Web خروجی static می‌سازد؛ اتصال production API/reverse-proxy/BFF در میزبان مصوب اثبات نشده. صفحهٔ API health نیز در تست `/api/health`، `404` برگرداند؛ مسیر پایش باید در تصمیم عملیاتی روشن شود.
8. **محدودیت ابزار E2E:** Chromium/Playwright برای این ممیزی به‌صورت موقت خارج از repo اجرا شدند؛ dependency یا script دائمی به پروژه اضافه نشده است.
9. **تازگی اسناد:** چند سند metadata مورخ 2026-11-25/26 دارند که از تاریخ ممیزی 2026-11-21 جلوتر است؛ provenance/date باید تأیید شود و تا آن زمان نباید به‌عنوان شاهد زمان/تأیید تلقی شود.

### پیشنهاد برای تصمیم CTO — بدون اجرای خودکار

1. ابتدا تصمیم Fastify یا NestJS، مسیر/versioning قرارداد API، و مرز دقیق Auth slice در برابر MVP را ثبت کنید.
2. پس از تصمیم، status ده سند را با کد فعلی هم‌راستا کنید؛ متن‌های «وجود ندارد» را به «وجود دارد/حدود اثبات» یا «هنوز ناقص است» تبدیل کنید و تاریخ‌های سند را تأیید کنید.
3. نقص سرریز Admin و گیت‌های طراحی/دسترس‌پذیری را برای triage نگه دارید؛ این گزارش به‌تنهایی مجوز redesign نیست.
4. برای بستن Phase 2، گیت‌های باقیماندهٔ مصوب (از جمله migration rollback، CI، تست‌های منفی کامل، سیاست production و بازتولید E2E) را با شواهد جداگانه تعریف کنید. تا آن زمان **Phase 3 یا قابلیت تجاری جدید شروع نشود**.

## ۸. تغییرات همین مأموریت و مرز handoff

**فایل‌های افزوده‌شده توسط FP-002:**

- `docs/phase2/CTO_BASELINE_AUDIT.md` (این گزارش)
- ۱۶ فایل PNG در `docs/phase2/screenshots/fp-002/`

به فایل‌های کد tracked دست زده نشد؛ تغییرهای tracked و گزارش‌های Auth قبلی همان‌طور که بودند باقی مانده‌اند. هیچ commit، push، merge، deploy، تغییر معماری یا انتشار عمومی انجام نشد. این handoff برای بازبینی CTO است و تا دریافت تأیید صریح، در همین محدوده متوقف می‌ماند.
