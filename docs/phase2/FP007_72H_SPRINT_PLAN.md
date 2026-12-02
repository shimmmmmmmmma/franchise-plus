# FP-007.4 — برنامهٔ اجرایی اسپرینت ۷۲ ساعته (به‌روزشده پس از FP-007.3) — برای بازبینی CTO

**پروژه:** FRANCHISE PLUS  
**وضعیت:** Planning؛ **Execution: NOT AUTHORIZED** — این سند یک «برنامهٔ اجرا» است، نه مجوز اجرا. هیچ کد، تست، Build، Package، Migration، Commit یا Deploy در تهیهٔ آن انجام نشده است.  
**منبع canonical تصمیم‌ها:** `FP007_CTO_DECISIONS.md` §۲.۱ (D-08 = Option E، مصوب FP-007.3) و `FP006_CTO_REVIEW_RESOLUTION.md` §۱۱ (D-07، مصوب FP-006.2).  
**ورودی‌های این نسخه:** مصوبهٔ FP-007.3 (D-08-E، Remember Me غیرفعال، Highest Role)، مصوبهٔ FP-006.2 (مقادیر D-07)، ممیزی کاری درخت (این سند §۳)، و تمام اسناد FP-004…FP-007.  
**تاریخ رکورد:** `2026-12-02` (اعلامی زمینه `2026-11-21`).

> **یادداشت نسخه:** هیچ فایل «برنامهٔ ۷۲ ساعته» پیش از این در مخزن وجود نداشت؛ این سند نخستین رکورد مکتوب و canonical آن است و بحث‌های قبلی را در یک جا جمع می‌کند. تا صدور مجوز اجرایی CTO، هیچ بندی از این برنامه قابل اجرا نیست.

---

## ۱. وضعیت تصمیم‌ها و اثر آنها بر برنامه

| تصمیم | وضعیت | اثر بر اسپرینت ۷۲ ساعته |
|---|---|---|
| **D-07** مقادیر OTP (FP-006.2 §۱۱) | ✅ مصوب محصول؛ اجرا نیازمند مجوز CTO | **در scope:** پیاده‌سازی مقادیر روی legacy routes بدون migration |
| **D-08 = Option E** نقش‌محور (FP-007.3 §۲.۱) | ✅ مصوب محصول؛ اجرا نیازمند مجوز CTO | **در scope (نیمه):** موتور سیاست برای چهار نقشِ دارای عدد؛ دو مقدار باز → §۴ |
| Remember Me = غیرفعال V1 | ✅ مصوب | **در scope:** فقط راستی‌آزمایی منفی (هیچ UI/منطقی اضافه نشود) |
| Highest Role + عدم تمدید با activeRole + لحاظ لغو نقش + سمت‌سرور + cookie-parity | ✅ مصوب | **در scope:** قلب موتور سیاست D-08 |
| **D-09** روش CSRF | ⏳ مشروط CTO، باز | **خارج از scope اجرا؛** فقط پیش‌نویس/آماده‌سازی test-matrix |
| **توپولوژی cookie** (same-site در برابر cross-site) | ⏳ مشروط CTO، باز (پیشنهاد معماری: same-site) | **خارج از scope:** هر تغییر SameSite/`__Host-`/CORS متوقف |
| مقادیر **FRANCHISOR** (لایهٔ B یا C) و **absolute ادمین** (4–8h) | ⏳ باز (PO) | **خارج از scope تصمیم؛** موتور ساخته می‌شود ولی این دو ورودی «unset» می‌مانند → §۴ و §۶ |
| همزمانی/logout-all/فهرست دستگاه‌ها/UX متن انقضا | ⏳ باز (PO) | خارج از scope |
| دروازهٔ production (HTTPS + Secure)، بستهٔ audit، rate-limit مشترک، D-02، D-12 | ⏳ CTO/باز | خارج از scope ۷۲ ساعته |
| مجوز اجرایی مرحله‌ای (FP-006 §۱۱.۴) | ⏳ CTO | **گیت ورود به کل برنامه** |

## ۲. به‌روزرسانی برنامه برای سیاست‌های مصوب D-07 و D-08

### ۲.۱ D-07 — شکاف کد تا سیاست مصوب (خوانده‌شده؛ اجرا نشده)

| مورد مصوب (FP-006 §۱۱.۱) | کد فعلی | شکاف |
|---|---|---|
| TTL = 180s | `OTP_TTL_MS = 5*60*1000` (`server.js:15`) | تغییر ثابت به 180s |
| 5 خطا/challenge اتمیک | `MAX_OTP_ATTEMPTS = 5` (`server.js:16`) + CAS اتمیک (`server.js:299–315`) | **منطبق** (حفظ + تست مرزی) |
| Cooldown 60s سمت سرور | فقط UI: `RESEND_COOLDOWN_SECONDS = 60` (`app/login/page.tsx:12`)؛ سمت سرور ندارد | **جدید:** استخراج از `createdAt` آخرین challenge با همان phone/purpose (ایندکس موجود `schema.prisma:118`) + `Retry-After` |
| حداکثر 3 resend در flow | شمارنده‌ای وجود ندارد | **جدید:** شمارش challengeهای همان phone/purpose در پنجرهٔ flow — بدون migration |
| Flow 15 دقیقه غیرقابل تمدید | وجود ندارد | **جدید:** مبنا = `createdAt` اولین challenge flow — بدون migration |
| Request: 5 phone / 20 IP / 5 pair در **۶۰ دقیقه** | limiterهای محلی با پنجرهٔ **۶۰ ثانیه** (`server.js:143–147`) | تغییر `windowMs` از 60_000 به 3_600_000 (همان limitها) |
| Verify: 30/IP/10m و 10/IP+phone/15m | **limiter verify اصلاً وجود ندارد** | **جدید:** دو limiter هم‌خانواده با الگوی موجود (`server.js:71–104`) |
| Fail-closed با shared store | فقط در صورت وجود store (D-10)؛ خرید مجاز نیست | در ۷۲ ساعته: رفتار محلی فعلی حفظ و مستند می‌شود؛ fail-closed مشروط به store آینده |

### ۲.۲ D-08 = Option E — شکاف کد تا سیاست مصوب

| مورد مصوب (FP-007.3 §۲.۱) | کد فعلی | شکاف |
|---|---|---|
| Absolute نقش‌محور (مشتری 7d، کارمند 8h، SA 4h، ادمین idle 30m) | ثابت `SESSION_TTL_SECONDS = 12h` (`server.js:14`) و `Max-Age=43200` (`server.js:113`) | **جدید:** جدول سیاست نقش → {idle, absolute} در یک ماژول واحد Backend |
| Idle نقش‌محور | هیچ چک idle نیست؛ `lastSeenAt` فقط در logout/active-role (`server.js:472,568`) | **جدید:** چک idle در `preHandler` (`server.js:155–196`) + به‌روزرسانی throttled `lastSeenAt` |
| Highest Role از نقش‌های معتبر | نقش‌ها در validation خوانده می‌شوند (`server.js:184–190`) ولی سیاستی از آنها استخراج نمی‌شود | **جدید:** محاسبهٔ بالاترین نقش فقط سمت سرور؛ هرگز از درخواست FE |
| activeRole نباید نشست را تمدید دهد | switch فقط `lastSeenAt` را می‌نویسد (`server.js:568`)؛ `expiresAt` دست نمی‌خورد | **حفظ + تست تثبیت** (SES-mat) |
| لغو/تغییر نقش در سیاست و مجوزها | reconcile عضویت هر درخواست activeRole را null می‌کند (`server.js:187–190`) | گسترش: سیاست idle/absolute نیز از عضویت‌های زندهٔ همان لحظه محاسبه شود |
| cookie-parity (Max-Age == expiresAt) | در 12h فعلی برابر است | **شرط دائمی:** در هر absolute نقش‌محور، `Max-Age` همان عدد ثانیهٔ سیاست در لحظهٔ صدور |
| Remember Me غیرفعال | هیچ ردی در FE/API نیست (grep خالی) | **فقط راستی‌آزمایی منفی** در review — افزودن ممنوع |
| FRANCHISOR و absolute ادمین | — | **unset** → §۴ |

**بدون migration:** ستون‌ها/ایندکس‌های `lastSeenAt`, `expiresAt` (`schema.prisma:93–94,101–103`) و `attempts/expiresAt/lockedAt/createdAt` چالش OTP (`schema.prisma:110–119`) کافی‌اند.

## ۳. ممیزی مخزن و امکان‌سنجی توسعهٔ موازی

### ۳.۱ وضعیت مخزن (مشاهده‌شده، دست‌نخورده)

| موضوع | وضعیت |
|---|---|
| HEAD | `8760829` (2026-11-26) — بدون هیچ commit جدیدی در این مرحله |
| Working tree تغییریافته (tracked) | **۱۰ فایل:** `api/server.js` (+131−…)، `api/auth.test.js` (+64)، `package.json`، `package-lock.json`، `README.md`، `api/README.md`، `app/globals.css`، `app/layout.tsx`، `components/shell.tsx`، `scripts/test-auth.sh` — همه متعلق به فازهای قبل و **باید دست‌نخورده بمانند** |
| Untrackedهای کلیدی | `app/login/`، `app/account/`، `lib/api.ts`، `tests/` (۱۸ تست UI)، `vitest.config.mts`، `scripts/check-static-export.cjs`، تمام اسناد `docs/phase2/FP004…FP007*` |
| تست‌های موجود (خوانده، اجرا نشده) | `api/auth.test.js`: **۱۵ تست** node:test · `tests/auth-ui.test.tsx`: **۱۸ تست** vitest |
| متغیرهای اجرایی | `SESSION_TTL=12h`، `OTP_TTL=5min`، `MAX_ATTEMPTS=5` (`server.js:14–16`)؛ API روی `127.0.0.1:4020` (`server.js:612–613`) |
| گیت‌های محیطی | ❌ `node_modules` **وجود ندارد** · ❌ PostgreSQL روی `127.0.0.1:5432` **در دسترس نیست** (ConnectionRefused) · ❌ `docker` نصب نیست · ✅ Node v20.20.2 و npm · `.env` با `DATABASE_URL` موجود · `scripts/test-auth.sh` نیازمند `AUTH_TEST_DATABASE_URL` با نام `*_test` |

### ۳.۲ آیا توسعهٔ موازی ممکن است؟ — **بله، با قیدهای مشروط**

**موافق:** مالکیت فایلی چهار جریان عملاً گسسته است:

| جریان | فایل‌های مالک | نقطهٔ اشتراک |
|---|---|---|
| Frontend | `app/**`، `lib/**`، `components/**` | — |
| Backend | `api/server.js`، `api/authz.js`، `api/audit.js` | `api/auth.test.js` با QA |
| DB/Infra | `prisma/**` (فقط‌خواندنی)، `scripts/**`، `.env*`، `compose.dev.yml` | `package.json` فقط با مجوز |
| QA/Security | `api/auth.test.js` (بخش تست)، `tests/**`، `docs/phase2/FP007_SECURITY_ACCEPTANCE_TESTS.md` | `api/auth.test.js` با Backend |

**قیدهای الزامی:**
1. **یک درخت کاری، بدون branch/commit** (ممنوعیت commit) → هیچ هم‌پوشانی فایلی مجاز نیست؛ تداخل `api/auth.test.js` فقط با جداسازی بخش (Backend: fixture/overrideهای `buildApp`؛ QA: تستهای جدید) حل می‌شود.
2. **حفظ ۱۰ فایل تغییریافتهٔ موجود:** هیچ `git checkout/reset/stash` ممنوع؛ کار روی همین درخت ادامه می‌یابد.
3. **گیت محیطی:** بدون `npm ci` (از lockfile موجود — نه بستهٔ جدید) و بدون PostgreSQL، هیچ تستی قابل اجرا نیست؛ این دو پیش‌نیازِ H0 با مجوز جدا هستند.
4. **FE فقط با بررسی و تأیید** (قید دائمی FP-007): جریان Frontend در ۷۲ ساعته پیش‌فرض «audit + حداقل تغییر تأییدشده» است، نه بازطراحی.

**نتیجه:** موازی‌سازی واقعی بین **BE ∥ QA (نوشتن) ∥ FE (audit)** ممکن است؛ DB/Infra بیشتر پشتیبان است. تنها گلوگاه مشترک `api/server.js` است که مالکیتش یک‌جا در Backend می‌ماند.

## ۴. مسدودکننده‌های باقی‌مانده (به‌ترتیب اولویت)

| # | مسدودکننده | مالک تصمیم | اثر اگر باز بماند | راه‌اندازِ موقت پیشنهادی (نیازمند تأیید) |
|---|---|---|---|---|
| B1 | **مجوز اجرایی CTO** (گیت ورود کل برنامه) | CTO | هیچ‌کاری شروع نمی‌شود | — |
| B2 | **D-09 روش CSRF** | CTO | فاز enforcement (F2) متوقف؛ تأثیری روی D-07/D-08 ندارد | جداسازی کامل: اسپرینت بدون D-09 اجرا شود |
| B3 | **توپولوژی cookie** (same-site vs cross-site) | CTO | دروازهٔ production، `Secure`، `__Host-`، CORS همه متوقف | فقط کار dev/local بدون تغییر attributeها |
| B4 | **مقدار FRANCHISOR** (B یا C) | PO | سیاست کامل E تکمیل نمی‌شود | ورودی «unset» = **رفتار وضع-quo فعلی** (absolute 12h، بدون idle) تا تصمیم PO — *نیازمند تأیید صریح CTO/PO که این fallback همان وضع-quo است، نه تصمیم جدید* |
| B5 | **absolute نهایی ادمین** (4–8h) | PO | همانند B4 | idle 30m ادمین **مصوب و قابل اجراست**؛ فقط absolute او unset می‌ماند |
| B6 | **محیط اجرا** (npm ci از lockfile + PostgreSQL تست) | CTO (مجوز) | تست/Build اجرا نشدنی | — |
| B7 | D-02 (contract)، همزمانی، logout-all، متن UX انقضا | CTO/PO | خارج از scope؛ اثری بر B1–B6 ندارد | — |

**نکتهٔ کلیدی:** B2/B3/B4/B5 هیچ‌کدام مانعِ **طراحی و (پس از B1) پیاده‌سازی موتور D-08 برای APPLICANT/VERIFICATION_OFFICER/SUPER_ADMIN و idle ادمین** نمی‌شوند؛ اسپرینت را می‌توان با دامنهٔ نصفه اجرا کرد.

## ۵. جریان‌های کاری مستقل (Workstreams)

### WS-BE — Backend (مالک: `api/server.js`, `api/authz.js`, `api/audit.js`)
- **WP-BE-1 — موتور سیاست نشست D-08-E:** ماژول واحد `sessionPolicy` (نقش → idle/absolute)؛ محاسبهٔ Highest Role فقط سمت سرور؛ چک idle در `preHandler` + throttled `lastSeenAt` (حداقل ۶۰s بین writeها)؛ صدور `expiresAt` و `Max-Age` cookie بر اساس absolute نقش در لحظهٔ login؛ حفظ قاعدهٔ «activeRole تمدید نمی‌کند»؛ لحاظ لغو/تغییر نقش در هر validation. ورودی‌های FRANCHISOR/absolute-ADMIN: **unset → وضع-quo** (مشروط تأیید B4/B5).
- **WP-BE-2 — مقادیر D-07:** `OTP_TTL_MS=180_000`؛ cooldown سمت سرور 60s (استخراجی از DB)؛ سقف 3 resend و flow 15m (استخراجی)؛ پنجرهٔ request limiterها → ۶۰ دقیقه؛ دو limiter verify جدید (30/10m، 10/15m) با همان الگوی `createRateLimiter`. بدون migration؛ بدون تغییر شکل legacy response.
- **WP-BE-3 — (مشروط تأیید CTO) بستهٔ audit:** `auth.session.reject/expired` و denyهای role-switch — فقط اگر §۳ بند ۵ تصویب شود؛ وگرنه خارج از scope.

### WS-FE — Frontend (مالک: `app/**`, `lib/**`, `components/**`) — *همهٔ تغییرات مشروط بررسی/تأیید*
- **WP-FE-1 (audit):** راستی‌آزمایی منفی Remember Me (نبود checkbox/منطق)؛ راستی‌آزمایی `credentials:'include'` (`lib/api.ts:115`)؛ رفتار 401 → redirect در account (`app/account/page.tsx:38,89`)؛ نبود token در storage.
- **WP-FE-2 (حداقل، فقط با تأیید):** هماهنگی پیام `401 session_expired` با قرارداد (`FP004_AUTH_API_CONTRACT.md:182`) و countdown مبتنی بر `Retry-After` سمت سرور (`app/login/page.tsx:60`) — بدون طراحی جدید، بدون Remember Me، بدون تغییر navigation/skin.

### WS-INF — Database / Infrastructure (مالک: `prisma/**` فقط‌خواندنی، `scripts/**`, `compose.dev.yml`)
- **WP-INF-1:** تأیید بدون-migration بودن (اسناد §۲ — فقط‌خواندنی).
- **WP-INF-2 (پس از B1 و مجوز):** راه‌اندازی محیط تست: `npm ci` از lockfile موجود (بدون بستهٔ جدید) + PostgreSQL محلی/`AUTH_TEST_DATABASE_URL=…_test`؛ بدون docker در دسترس → یا PG سیستمی یا تصمیم CTO.
- **WP-INF-3:** آماده‌سازی اسکریپت load-test سادهٔ throttled `lastSeenAt` (اجرایش فقط در پنجرهٔ مجاز).

### WS-QA — QA / Security (مالک: `api/auth.test.js` بخش تست، `tests/**`)
- **WP-QA-1 (نوشتن، بدون اجرا):** تست‌های D-08: SES-04 (Max-Age نقش‌محور)، SES-06 (absolute)، SES-07 (idle + throttling)، SES-08 (مرز)، «تثبیت عدم تمدید با switch»؛ تست‌های D-07: OTP-07 (request quotas در پنجرهٔ 60m)، OTP-08 (verify quotas)، OTP-09 (cooldown/resend)، OTP-10 (flow 15m)، مرز TTL=180s.
- **WP-QA-2:** نگهداری ۳۳ تست موجود (۱۵+۱۸) سبز — **فقط پس از B6** و در پنجرهٔ مجاز.
- **WP-QA-3:** گزارش پوشش و matrix D-09 (طراحی‌شده، اجرا-نشده) برای تصمیم CTO.

## ۶. قراردادهای یکپارچه‌سازی و معیارهای پذیرش دقیق

### ۶.۱ قراردادها (Interfceها بین جریان‌ها)

| # | قرارداد | جزئیات الزامی |
|---|---|---|
| C1 | **ماژول sessionPolicy (BE → همه)** | ورودی: مجموعهٔ نقش‌های معتبرِ زندهٔ کاربر؛ خروجی: `{idleSeconds, absoluteSeconds}` فقط سمت سرور؛ منبع حقیقت عددی: جدول D-08-E در `FP007_CTO_DECISIONS.md` §۲.۱؛ ورودی unset = وضع-quo 12h/بدون idle (مشروط §۴) |
| C2 | **قرارداد cookie** | نام `fp_session`، HttpOnly/Lax/Path=/ حفظ؛ `Max-Age` == ثانیه‌های absolute همان نقش در لحظهٔ صدور (cookie-parity)؛ logout با `Max-Age=0` و همان attributeها |
| C3 | **قرارداد خطای انقضا** | نشست شناخته‌شدهٔ منقضی: `401 session_expired` بدون افشای دلیل داخلی (`FP004_AUTH_API_CONTRACT.md:182`)؛ FE فقط همین را می‌شناسد |
| C4 | **قرارداد OTP (legacy دست‌نخورده)** | شکل/وضعیت پنج route تغییر نمی‌کند (D-03)؛ فقط مقادیر داخلی (TTL/cooldown/ quotas) عوض می‌شود؛ `Retry-After` فقط در 429؛ هیچ OTP/phone در response/log/audit |
| C5 | **قرارداد QA** | `AUTH_TEST_DATABASE_URL` با نام `*_test`؛ اجرای تست فقط پس از مجوز؛ تستهای جدید با overrideهای `buildApp` موجود (`api/auth.test.js:51–58`) قابل‌کنترل‌اند |
| C6 | **قید حفظ درخت** | هیچ stream حق ندارد فایل مالک stream دیگر را ویرایش کند؛ `package.json`/lock فقط با مجوز جدا |

### ۶.۲ معیارهای پذیرش (Acceptance Criteria) — دقیق و قابل راستی‌آزمایی

**الف) D-08-E (پس از اجرا):**
1. کاربر تک‌نقشی APPLICANT: `now > lastSeenAt + 60m` → بعدی `401 session_expired`؛ با فعالیت در <60m نشست زنده می‌ماند (SES-07).
2. صدور نشست SUPER_ADMIN: `Max-Age=3600` و `expiresAt = now + 4h`؛ APPLICANT: `Max-Age=604800` (SES-04/06).
3. تغییر activeRole هرگز `expiresAt` را افزایش نمی‌دهد (assert مستقیم روی DB قبل/بعد switch).
4. لغو عضویتِ نقشِ دارای سیاست سخت‌گیرانه، در همان validation بعدی اعمال می‌شود (سیاست از عضویت‌های زنده).
5. محاسبهٔ سیاست فقط Backend؛ هیچ ورودی سیاست از body/headers درخواست FE پذیرفته نمی‌شود.
6. FRANCHISOR و absolute-ADMIN تا تصمیم PO: رفتار وضع-quo (12h/بدون idle) — با assert صریح «unset ≠ عدد جدید».
7. بدون هیچ migration جدیدی (`prisma/migrations` دست‌نخورده).

**ب) D-07 (پس از اجرا):**
1. challenge با TTL دقیقاً 180s: در `now >= expiresAt` رد (OTP-03 مرز).
2. cooldown 60s سمت سرور: درخواست دوم پیش از 60s با 429 + `Retry-After` درست (OTP-09) — حتی بدون UI.
3. چهارمین resend در flow رد (OTP-09)؛ flow در 15m بدون تمدید بسته (OTP-10).
4. request: پنجرهٔ 60 دقیقه با سقف‌های 5/20/5 (OTP-07)؛ verify: 30/10m و 10/15m (OTP-08)؛ invalid+valid شمارش می‌شوند.
5. شمارش خطاها همچنان اتمیک و در 5 قفل (تست موجود `auth.test.js:404` حفظ).
6. پنج legacy route: همان status/shape قبلی؛ golden testهای موجود بدون تغییر پاس شوند.

**ج) کلی:** ۳۳ تست موجود سبز؛ `npm run typecheck` و `npm run build` (شامل `check-static-export.cjs`) سبز؛ `git status` فقط تغییرات مورد انتظار WS را نشان دهد؛ هیچ commit/push/deploy.

## ۷. تایم‌لاین ۷۲ ساعته (شرطی — فقط پس از B1 و B6)

| پنجره | کار | جریان‌ها |
|---|---|---|
| **H0–H6** | گیت‌ها: ثبت مجوز CTO؛ `npm ci` از lockfile؛ راه‌اندازی PG تست؛ baseline: اجرای ۳۳ تست موجود به‌عنوان خط مبنا؛ snapshot `git status` | INF ∥ QA |
| **H6–H30** | WP-BE-1 (موتور سیاست) ∥ WP-QA-1 (نوشتن تست‌های SES/OTP) ∥ WP-FE-1 (audit) | BE ∥ QA ∥ FE |
| **H30–H48** | WP-BE-2 (مقادیر D-07) ∥ ادامهٔ تست‌ها ∥ WP-FE-2 (حداقل، فقط با تأیید) | BE ∥ QA ∥ FE |
| **H48–H60** | یکپارچه‌سازی: اجرای کل suite؛ رفع شکست‌ها؛ تأیید معیارهای §۶.۲ الف/ب | BE ∥ QA |
| **H60–H68** | regression نهایی + typecheck + build استاتیک + کنترل قیدها (بدون migration/commit/بستهٔ جدید) | همه |
| **H68–H72** | گزارش اجرا برای CTO: چه چیزی پاس شد، چه چیزی باز ماند (B2–B5)، پیشنهاد تصمیم‌های بعدی | Docs |

**اگر B1 تا H0 صادر نشود:** پنجرهٔ ۷۲ ساعته می‌سوزد؛ برنامه بدون تغییر باقی می‌ماند (Planning).

## ۸. چه چیزی در ۷۲ ساعته امن است ساخته شود — و چه چیزی نیست

### ✅ امن (پس از B1/B6، بدون نیاز به B2–B5)
- موتور سیاست D-08-E برای APPLICANT / VERIFICATION_OFFICER / SUPER_ADMIN + idle ادمین (۳۰m مصوب)؛ ورودی‌های unset به وضع-quo (مشروط تأیید B4/B5).
- کل مقادیر D-07 روی legacy routes؛ limiterهای verify جدید؛ cooldown/resend/flow استخراجی — بدون migration.
- نوشتن کل تست‌های §۶.۲ (اجرا پس از B6)؛ audit منفی FE (Remember Me، credentials، 401).
- اسناد: به‌روزرسانی تست‌نامه/گزارش‌ها.

### ❌ غیرامن / خارج از ۷۲ ساعته
- **هر** پیاده‌سازی D-09 (تصمیم باز) و هر تغییر SameSite/`__Host-`/CORS/topology (باز).
- مقادیر FRANCHISOR و absolute ادمین (باز — حدس ممنوع).
- همزمانی، logout-all، فهرست دستگاه‌ها، متن UX انقضا (باز).
- دروازهٔ production (HTTPS/Secure)، بستهٔ audit کامل، rate-limit مشترک/Redis (خرید ممنوع)، D-02، NestJS/D-12، SMS واقعی، هر تغییر Frontend فراتر از WP-FE-2 تأییدشده.
- هر commit/push/merge/deploy، هر migration، هر بستهٔ جدید (فقط `npm ci` از lockfile با مجوز).

## ۹. حفظ تغییرات موجود در درخت کاری (قید FP-007.4)

1. **پایهٔ حفظ:** فهرست ۱۰ فایل tracked تغییریافته + untrackedهای کلیدی (§۳.۱) به‌عنوان baseline این برنامه ثبت است؛ هر WS فقط فایل‌های مالک خود را ویرایش می‌کند.
2. **ممنوع مطلق:** `git checkout`/`reset`/`stash`/`clean`/`commit`/`push`/`merge` و هر بازنویسی فایل‌های baseline.
3. **کنترل پایانی هر پنجره:** `git status --porcelain` باید فقط فایل‌های مورد انتظار WS را نشان دهد؛ `git diff --check` تمیز؛ `prisma/migrations` و `package.json`/`package-lock.json` (مگر مجوز جدا) دست‌نخورده.
4. اگر هر جریانی تغییری خارج از مالکیتش دید، آن را rollback دستی به baseline (بازنویسی محتوای اولیه) و در گزارش ثبت می‌کند.

## ۱۰. وضعیت

**Planning؛ Execution: NOT AUTHORIZED.** این سند برنامه‌ای برای بازبینی CTO است: سیاست‌های D-07 و D-08 در سطح محصول مصوب‌اند اما هیچ اجرایی مجاز نیست. درخواست‌های تصمیم همراه سند: (۱) صدور یا عدم صدور مجوز اجرای اسپرینت (B1)؛ (۲) تکلیف B4/B5 (fallback وضع-quo یا انتظار برای اعداد PO)؛ (۳) تأیید جداسازی B2/B3 از این پنجره؛ (۴) مجوز محیط (npm ci + PostgreSQL). تا این تصمیمات، هیچ کد/تست/Build/Package/Migration/Commit/Deployی انجام نمی‌شود.
