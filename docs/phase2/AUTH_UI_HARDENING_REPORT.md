# گزارش نهایی — Phase 2 Auth UI Hardening

**تاریخ بررسی:** 2026-11-21  
**شاخه:** `phase2/auth-ui`  
**پایه:** `87608295f408e29c341665820db9f7be623e3a60`  
**وضعیت:** اعتبارسنجی این برش کامل است؛ اتصال production و انتشار عمداً انجام نشده‌اند.

## خلاصهٔ نتیجه

صفحات ورود OTP و حساب کاربری، مدیریت خطا/انقضای نشست، محدودیت‌های توسعه‌ای OTP، حذف دمو از static export و آزمون‌های خودکار تکمیل و بررسی شدند. رابط فارسی/RTL و مسیرهای قبلی حفظ شده‌اند. پیش‌نمایش Frontend روی پورت `4173` فعال است؛ API جداگانه همچنان فقط برای loopback محلی است و SMS فقط mock است.

## تغییرهای این برش

- **کلاینت و UI:** `lib/api.ts` پاسخ‌های JSON را اعتبارسنجی می‌کند، خطای شبکه/timeout/پاسخ نامعتبر را به پیام فارسی تبدیل می‌کند و درخواست‌ها را پس از ۱۲ ثانیه abort می‌کند. شمارش معکوس با `Date.now()` محاسبه می‌شود و `Retry-After` ثانیه‌ای یا HTTP-date (با تکیه بر `Date` سرور در صورت وجود) را رعایت می‌کند.
- **نشست و نقش:** `/account/` برای `401` هنگام خواندن حساب، انتخاب نقش و خروج، پیام/مسیر ورود دوباره نشان می‌دهد. خطاهای گذرای شبکه و پاسخ نامعتبر قابل retry هستند. کاربر تک‌نقشی نقش خودکار فعال‌شده را می‌بیند؛ کاربر چندنقشی با `activeRole: null` انتخاب می‌کند. خطای کد OTP مصرف‌شده/جایگزین‌شده نیز پیام درخواست کد تازه می‌دهد.
- **OTP API محلی:** محدودیت‌های حافظه‌ای جداگانه برای IP، شماره و جفت IP/شماره (به‌ترتیب ۲۰، ۵ و ۵ درخواست در دقیقه به‌صورت پیش‌فرض) دارای پاک‌سازی و سقف حافظه‌اند. جایگزینی challenge برای شماره/هدف با قفل advisory تراکنشی PostgreSQL سریال می‌شود؛ مصرف challenge و افزایش تلاش‌ها شرطی/اتمی است.
- **Static export:** `npm run build` پس از Next export، اسکریپت `scripts/check-static-export.cjs` را اجرا می‌کند. مسیر `/login/demo/` و دادهٔ نمونه از `out/` حذف می‌شوند؛ نام فایل‌های حساس و مقادیر شناخته‌شدهٔ کلیدهای محرمانه در export بررسی می‌شوند. صفحهٔ دمو فقط در development در دسترس می‌ماند.
- **آزمون و مستندات:** ۱۷ تست UI با Vitest/jsdom، تست‌های هم‌زمانی API، راهنمای استقرار پیشنهادی و این گزارش اضافه شده‌اند. `app/layout.tsx` نیز برای اختلاف عمدی کلاس `js` که پیش از hydration افزوده می‌شود، `suppressHydrationWarning` دارد؛ بررسی مرورگر پس از آن بدون خطای console بود.
- **وابستگی‌ها:** برای پاک‌کردن هشدارهای audit، overrideهای ترانزیتی `postcss@8.5.33`، `effect@3.22.5` و `deepmerge-ts@8.0.2` ثبت شدند؛ Prisma روی `6.19.3` باقی ماند و ارتقای major انجام نشد. به‌دلیل override شدن نسخهٔ major برای `deepmerge-ts`، این نقطه در ارتقای آتی Prisma باید دوباره بازبینی شود.

## نتیجهٔ اعتبارسنجی

| بررسی | نتیجه |
|---|---|
| `node --check api/server.js`, `api/auth.test.js`, `scripts/check-static-export.cjs` | موفق |
| `git diff --check` | موفق |
| `npm run test:ui` | **۱۷ از ۱۷** موفق |
| `npm run typecheck` | موفق |
| `npm run db:validate` | موفق |
| `npm run db:generate` | موفق؛ Prisma Client `6.19.3` |
| `npm run test:auth:fresh` | **۱۴ از ۱۴** موفق روی PostgreSQL واقعی محلی **17.12**؛ mock دیتابیس نبود |
| `npm audit --audit-level=moderate` | **۰ آسیب‌پذیری** در گزارش audit |
| `npm audit --omit=dev --audit-level=moderate` | **۰ آسیب‌پذیری** در گزارش audit |
| `NEXT_PUBLIC_BASE_PATH=/franchise-plus NEXT_PUBLIC_API_BASE=https://auth.example.test npm run build` | موفق؛ static export و بررسی ایمنی export موفق |

تست‌های RBAC به رکورد `support_cases` ذخیره‌شده در PostgreSQL واقعی متکی‌اند؛ migration جدول/فیلدهای مالک و کارشناس `20261121130000_auth_rbac_cases` است. نقش‌های سیستمی با migration دقیق `20261121140000_seed_system_roles` درج شدند. این نتیجه، آزمون مستقل PostgreSQL 17 کاربر نیست؛ اجرای ثبت‌شده در این گزارش روی PostgreSQL محلی **17.12** بوده است.

### وضعیت‌های HTTP تأییدشده با `curl`

API در این smoke test با `NODE_ENV=development`, `DEV_OTP=1`, دیتابیس تست و آداپتر `MOCK ONLY` موقتاً روی `127.0.0.1:4020` اجرا شد؛ فرایند پس از آزمون متوقف و پورت بسته شد.

| درخواست | HTTP |
|---|---:|
| `GET /api/me` بدون cookie | **401** |
| `POST /api/auth/request-otp` با شمارهٔ خارج از ایران | **422** (`unsupported_country`) |
| `POST /api/auth/request-otp` با شمارهٔ ایران و SMS mock | **201** |
| `POST /api/auth/verify-otp` با کد توسعهٔ محلی | **200** |
| `GET /api/me` با نشست | **200** |
| `POST /api/me/active-role` برای نقش تک‌نقشیِ از قبل فعال | **409** |
| `POST /api/auth/logout` | **200** |
| `GET /api/me` پس از خروج | **401** |

همچنین درخواست‌های مرورگرِ development برای `GET /login/`, `GET /login/demo/` و `GET /account/` هرکدام **HTTP 200** دادند. تست‌های integration علاوه بر موارد بالا، `403` برای نقش تخصیص‌نیافته، `410` برای OTP منقضی، `423` برای challenge قفل‌شده و `429` برای محدودیت نرخ را بررسی می‌کنند.

### بررسی responsive و پیش‌نمایش

با Chromium headless، صفحات ورود و حساب در viewportهای زیر بررسی شدند؛ در نمایش حساب، پاسخ `/api/me` برای حالت چندنقشی فقط در مرورگر با mock ساخته شد و اتصال واقعی API به preview وجود ندارد.

| اندازه | ورود/حساب | چیدمان و نتیجه |
|---|---|---|
| دسکتاپ `1440×1000` | هر دو **200** | دو ستون؛ منوی کامل؛ بدون overflow افقی |
| تبلت `820×1180` | هر دو **200** | یک ستون؛ منوی جمع‌شونده باز/بسته شد و Escape فوکوس را برگرداند؛ بدون overflow |
| موبایل `390×844` | هر دو **200** | یک ستون؛ منوی لمسی باز/بسته شد و Escape فوکوس را برگرداند؛ بدون overflow |

در اجرای نهایی خطای console یا `pageerror` ثبت نشد. مسیر دمو در development **HTTP 200** بود. مسیر `/login/demo` عمداً در خروجی نهایی `out/` وجود ندارد؛ `out/login/index.html` و `out/account/index.html` موجودند و بررسی export هیچ فایل env/credential/key یا مقدار محرمانهٔ شناخته‌شده‌ای پیدا نکرد.

## مرزهای باز و ایمنی انتشار

- مقدار `https://auth.example.test` فقط placeholder زمان build برای آزمون base path بود؛ API واقعی به آن متصل یا فراخوانی نشد.
- API همچنان `127.0.0.1`-only است، `NODE_ENV=production` را نمی‌پذیرد و فقط آداپتر SMS با برچسب `MOCK ONLY` دارد. smoke test محلی هم متوقف شده است؛ سرویس API عمومی نشده است.
- کلید HMAC فعلی در اجرای محلی در حافظه ساخته می‌شود. طرح کلید پایدار production، secret manager، versioning/rotation، PostgreSQL، SMS ایرانی، دامنه، HTTPS، CORS، CSRF و cookie در [طرح استقرار](AUTH_DEPLOYMENT_PLAN.md) آمده است؛ آن سند پیشنهاد است، نه پیکربندی عملیاتی.
- CORS، CSRF و سیاست cookie برای production تغییر نکرده‌اند. اتصال واقعی API/SMS، امنیت staging و تصمیم دامنه هنوز باز هستند؛ این گزارش مجوز انتشار نیست.
- هیچ commit، push، merge یا deploy انجام نشده است.

## مسیرهای پیش‌نمایش

در preview زندهٔ `Auth UI preview` (پورت `4173`) مسیرهای `/login/` و `/account/` را ببینید. `/login/demo/` فقط برای development است. چون API واقعی هنوز وصل نیست، دادهٔ زنده/نشست معتبر در preview تضمین نمی‌شود.
