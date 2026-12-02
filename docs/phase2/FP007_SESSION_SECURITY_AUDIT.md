# FP-007 — ممیزی امنیت Session، Cookie و CSRF

**پروژه:** FRANCHISE PLUS  
**نقش:** Senior Security Architect / Technical Lead  
**وضعیت:** Planning؛ **Execution: NOT AUTHORIZED** — این سند ممیزی/طراحی است، نه مجوز اجرا.  
**مبنای کد:** working tree مخزن در زمان ممیزی (فایل‌های track‌شده با تغییرات commit‌نشدهٔ محلی).  
**تاریخ رکورد (شواهد runtime/filesystem):** `2026-12-02`  
**تاریخ اعلامی زمینه:** `2026-11-21` — تعارض زمانی ثبت‌شده در `FP004_CTO_REVIEW_RESOLUTION.md` §۲ بند ۶؛ بدون بازنویسی.  
**HEAD Git:** `8760829` @ `2026-11-26T16:11:29+03:30`  
**مرجع‌های بالادستی:** `FP004_CTO_REVIEW_RESOLUTION.md` (D-05/D-06/D-08/D-09/D-11)، `FP004_AUTH_API_CONTRACT.md`، `FP004_SECURITY_DECISIONS.md`، `FP005_REGISTRATION_FLOW_DESIGN.md`، `FP006_CTO_REVIEW_RESOLUTION.md`.

> **قاعدهٔ تفکیک:** آنچه در این سند «مصوب» خوانده می‌شود فقط تصمیم‌های ثبت‌شدهٔ بالادستی است؛ هرچه «پیشنهادی» است تا تصمیم Product Owner و مجوز اجرایی CTO اجرا نمی‌شود. طراحی Frontend بدون بررسی و تأیید تغییر نمی‌کند.

---

## ۱. روش و دامنه

هر یافته با مسیر فایل و شماره خط از **خودِ کد** استخراج شده است. منابع: `api/server.js` (۶۳۳ خط)، `api/authz.js`، `api/audit.js`، `prisma/schema.prisma`، `lib/api.ts`، `app/login/page.tsx`، `app/account/page.tsx`، `app/panel/*`، `next.config`، `api/auth.test.js`، `README.md` و اسناد FP-004/۰۰۵/۰۰۶. هیچ تستی اجرا نشده؛ صرفاً کد و تست‌های موجود خوانده شده‌اند.

### ۱.۱ سطح نشست — routeهای موجود (تنها ۵ endpoint)

| Route | خط | نقش نشست |
|---|---|---|
| `POST /api/auth/request-otp` | `api/server.js:208` | عمومی؛ نشست نمی‌سازد |
| `POST /api/auth/verify-otp` | `api/server.js:270` | عمومی؛ **نقطهٔ ایجاد نشست** (L351–442) |
| `POST /api/auth/logout` | `api/server.js:446` | authenticatedOnly؛ revoke + پاک‌کردن cookie |
| `GET /api/me` | `api/server.js:508` | authenticatedOnly؛ فقط دادهٔ خودِ کاربر |
| `POST /api/me/active-role` | `api/server.js:526` | authenticatedOnly؛ تعویض نقش فعال |

سایر routeها در `api/server.js` وجود ندارند (`FP004_AUTH_API_CONTRACT.md:46`). سرور فقط به `127.0.0.1` bind می‌شود (`server.js:613`) و boot خارج از development/test با خطا متوقف می‌شود (`server.js:126–129`).

---

## ۲. یافته‌ها و تحلیل امنیتی (فاز ۱ + فاز ۲)

قالب هر مورد: **رفتار فعلی → آسیب‌پذیری → شدت → راهکار → Backend → Frontend → DB → تست پذیرش.**

### A1 — Session creation و validation

1. **رفتار فعلی:** نشست فقط پس از OTP موفق و داخل همان transaction مصرفِ challenge ساخته می‌شود (`server.js:351–442`؛ `tx.session.create` در L403). اعتبارسنجی هر درخواست در hook `preHandler` (`server.js:155–196`): خواندن cookie (`readCookie` L56–66)، رد کردن توکن غیر۶۴-hex (L157)، lookup با `tokenHash = SHA-256(raw)` (L159)، سپس بررسی `revokedAt`، `expiresAt <= now`، `user.deletedAt`، `user.status === 'ACTIVE'` (L174–183) و عضویت `activeRole` در roleهای جاری (L187–190). شکست validation یعنی `request.auth = null` بدون پاسخ اجباری (routeهای عمومی ادامه می‌یابند؛ authenticatedOnly با `authorize` پاسخ 401 می‌دهد — `authz.js:19–23`).
2. **آسیب‌پذیری:** validation جامع و سمت سرور است؛ خلأ قابل بهره‌برداری مستقیم دیده نشد. نکتهٔ طراحی: در hook هیچ audit برای «رد نشست نامعتبر/منقضی/لغوشده» ثبت نمی‌شود و `lastSeenAt` به‌روز نمی‌شود.
3. **شدت:** پایین (observability)، نه bypass.
4. **راهکار:** افزودن رویدادهای audit نشست (پیشنهادی، بند A13) و آمار reject بدون افشای جزئیات.
5. **Backend:** فقط افزودن event/metric در صورت تصمیم؛ منطق validation تغییری نمی‌خواهد.
6. **Frontend:** بدون تغییر.
7. **DB:** بدون تغییر schema.
8. **تست پذیرش:** SES-01، SES-02 (بخش ۴).

### A2 — Session ID / token generation

1. **رفتار فعلی:** raw token = `crypto.randomBytes(32).toString('hex')` یعنی ۲۵۶ بیت entropy (`server.js:351`)؛ در DB فقط `tokenHash = SHA-256(raw)` (`server.js:352`، `schema.prisma:89` `token_hash Char(64) @unique`)؛ raw فقط در cookie است. `session.id` (UUID) شناسهٔ داخلی/audit است، نه credential؛ audit آن را هم hash می‌کند (`audit.js:19–21`).
2. **آسیب‌پذیری:** بدون ذخیرهٔ raw در DB؛ حدس‌زدن با ۲۵۶ بیت غیرعملی؛ lookup با index یکتا. نکته: `ipHash = SHA-256(ip)` بدون salt (`server.js:408`، `audit.js:5–8`) برای IPv4 قابل rainbow-table است.
3. **شدت:** پایین (privacy برای ipHash؛ خودِ توکن بدون ریسک عملیاتی).
4. **راهکار:** حفظ روش فعلی؛ اگر privacy IP مدنظر است، salt/pepper جدا در تصمیم جداگانه.
5. **Backend:** بدون تغییر الزامی.
6. **Frontend:** بدون تغییر (توکن در HttpOnly cookie است).
7. **DB:** بدون تغییر.
8. **تست پذیرش:** SES-03 (پاسخ/DB هرگز raw token ندارد).

### A3 — Cookie attributes (به‌جز HttpOnly/Secure/SameSite که A4)

1. **رفتار فعلی:** `setSessionCookie` (`server.js:107–117`): نام `fp_session` (L13)، `Path=/`، `Max-Age = SESSION_TTL_SECONDS = 43200` (L14، L113) هم‌ارز با `expiresAt` نشست در DB؛ بدون `Domain` (host-only). پاک‌سازی با `Max-Age=0` و همان attributeها (`server.js:119–122`)؛ logout در همهٔ مسیرها cookie را پاک می‌کند (L499, L503). تست‌ها فقط `fp_session=[0-9a-f]{64}`، `HttpOnly`، `SameSite=Lax` را assert می‌کنند (`auth.test.js:91–95`) — **assert برای `Secure` وجود ندارد** (grep در تست‌ها خالی).
2. **آسیب‌پذیری:** cookie name با `__Host-` prefix نیست (پیش‌نیاز: `Secure` + `Path=/` بدون `Domain`)؛ Max-Age و DB هم‌ارزند و divergence ندارند؛ تست attribute ناقص است.
3. **شدت:** پایین (rename مشروط به D-08 و HTTPS).
4. **راهکار:** policy کامل در `FP007_COOKIE_SECURITY_POLICY.md`؛ نام فعلی تا تصمیم D-08 حفظ می‌شود (`FP004_CTO_REVIEW_RESOLUTION.md:96`) — D-08 در سطح محصول بسته شد (FP-007.3) اما rename جزو تصمیم E نیست و همچنان باز/مشروط است.
5. **Backend:** تغییرات فقط پس از تصمیم D-08/CTO.
6. **Frontend:** بدون دسترسی به cookie (دستکاری نشده — بند A14).
7. **DB:** بدون تغییر (نام cookie در DB نیست — `FP004_SECURITY_DECISIONS.md:25`).
8. **تست پذیرش:** SES-04 (attributeهای کامل) و SES-05 (پاک‌سازی logout).

### A4 — HttpOnly / Secure / SameSite

1. **رفتار فعلی:** `HttpOnly` همیشه (`server.js:111`, `L120`). `SameSite=Lax` همیشه (`server.js:112`, `L120`). `Secure` فقط اگر `NODE_ENV === 'production'` (`server.js:115`, `L121`) — اما `createServer` boot را خارج از development/test رد می‌کند (`server.js:126–129`) و `main()` نیز development می‌خواهد (L607–609)؛ پس **در وضعیت فعلی هرگز cookie با `Secure` صادر نمی‌شود** و API عملاً فقط local است (`listen` روی `127.0.0.1` — L613).
2. **آسیب‌پذیری:** دو لایه: (الف) امروز سیستم production-able نیست — ریسک بهره‌برداری ندارد؛ (ب) **اگر دروازهٔ production بدون فعال‌کردن `Secure` برداشته شود، session cookie روی HTTP قابل sniff است → High**. `Lax` در برابر CSRF cross-site POST امروز مؤثر است (بند A7) اما تنها کنترل نیست.
3. **شدت:** **متوسط–بالا به‌عنوان gate پیش از production** (exploitable نیست مادامی که boot محدودیت پابرجاست).
4. **راهکار:** هر rollout production مشروط به: HTTPS اجباری، `Secure` در هر دو set و clear، بازبینی `SameSite` بر اساس topology (بند A14)، سپس بررسی `__Host-fp_session`.
5. **Backend:** فعال‌سازی `Secure` در production path + تست assert آن؛ بدون تغییر `HttpOnly`.
6. **Frontend:** بدون تغییر مستقیم؛ topology سایت باید same-site بماند یا policy عوض شود.
7. **DB:** بدون تغییر.
8. **تست پذیرش:** SES-04 (Secure در production-sim)، SES-14 (topology).

### A5 — Expiration و renewal

1. **رفتار فعلی:** عمر **مطلق ۱۲ ساعت** از لحظهٔ login: `SESSION_TTL_SECONDS = 12*60*60` (`server.js:14`)، `sessionExpiresAt` در ساخت نشست (`server.js:353`)، cookie `Max-Age=43200` (L113). هیچ sliding/idle timeout وجود ندارد: hook `preHandler` (`server.js:155–196`) `lastSeenAt` را update نمی‌کند؛ `lastSeenAt` فقط در logout (`server.js:472`) و active-role (`server.js:568`) نوشته می‌شود. ستون `lastSeenAt` در schema هست (`schema.prisma:93`) ولی‌کنار‌گذاشته‌شده است. هیچ renewal endpoint یا چرخش token وجود ندارد. تست expiry مرزی OTP موجود است (`auth.test.js:253`) اما تست انقضای نشست در لیست تست‌ها دیده نشد.
2. **آسیب‌پذیری:** cookie/نشستِ دزدیده‌شده تا ۱۲ ساعت معتبر است بی‌توجه به فعالیت؛ برای نقش‌های حساس (ADMIN/SUPER_ADMIN — `authz.js:4–10`) پنجرهٔ بلند. عدم به‌روزرسانی `lastSeenAt` یعنی دادهٔ idle موجود نیست و بعداً قابل استنتاج نیست. D-08 (گزینه‌های idle/absolute/remember-me/re-auth) در زمان ممیزی **مشروط و باز** بود (`FP004_CTO_REVIEW_RESOLUTION.md:22`، `FP004_SECURITY_DECISIONS.md:24`) — **به‌روزرسانی FP-007.3:** تصمیم محصول ثبت شد: Option E نقش‌محور با مقادیر §۲.۱ `FP007_CTO_DECISIONS.md` (فرانچایز و absolute ادمین باز؛ remember-me در V1 غیرفعال)؛ پیاده‌سازی نشده.
3. **شدت:** متوسط.
4. **راهکار:** ~~انتخاب D-08 توسط Product Owner~~ ✅ انجام شد (FP-007.3 — گزینهٔ E نقش‌محور؛ تاریخچهٔ گزینه‌ها: parity 12h / 60m+7d مشتری / 20m-8h کارمند / 15m-4h Super Admin). سازوکار اجرا (پیشنهادی، مشروط مجوز CTO): به‌روزرسانی throttled `lastSeenAt` در hook (حداقل ۶۰s بین writeها) + بررسی idle در validation + محاسبهٔ Highest Role در Backend.
5. **Backend:** hook + policy engine idle/absolute؛ بدون migration (ستون‌ها هستند: `lastSeenAt`, `expiresAt` — `schema.prisma:93–94`)؛ نیازمند load test نوشته‌شده در طرح.
6. **Frontend:** رفتار re-auth/redirect فقط پس از تأیید طراحی FE (قید FP-007).
7. **DB:** بدون migration؛ فقط write pattern + ایندکس‌های موجود (`schema.prisma:101–102`) کافی‌اند.
8. **تست پذیرش:** SES-06 (absolute)، SES-07 (idle در صورت تصویب)، SES-08 (cookie و DB هم‌زمان منقضی شوند).

### A6 — Logout و session revocation

1. **رفتار فعلی:** logout در transaction: پیدا کردن نشست با `id+userId+revokedAt:null+expiresAt > now` سپس `updateMany` با همان شروط → `revokedAt`, `revokedReason='user_logout'`, `lastSeenAt` (`server.js:446–505`)؛ audit `auth.logout` با before/after و `sessionIdHash` (L476؛ action L479)؛ سپس cookie پاک می‌شود (L503)؛ در مسیر خطای transaction نیز cookie پاک می‌شود (L499). پاسخ 401 برای نشست نامعتبر (L505). hook بعدی نشست لغوشده را رد می‌کند (`server.js:177`) — **revocation سمت سرور فوری و مؤثر است**. خلأها: فقط **همان یک** نشست revoke می‌شود؛ `logout-all`/فهرست نشست‌ها وجود ندارد (`FP004_AUTH_API_CONTRACT.md:15`, `:46`)؛ «login جدید نشست‌های قبلی را باطل نمی‌کند» (در verify-otp هیچ revokeای جز challenge نیست — L403–414).
2. **آسیب‌پذیری:** نشست‌های بازِ قبلی (مثلاً روی دستگاه قدیمی) تا ۱۲ ساعت معتبر می‌مانند؛ کاربر امتدادی برای خروج کامل ندارد. خطر متوسط برای اشتراک دستگاه.
3. **شدت:** متوسط.
4. **راهکار:** گزینه‌های پیشنهادی: (۱) «خروج از همهٔ دستگاه‌ها» (نیازمند تصمیم scope — خارج از contract فعلی)، (۲) revoke نشست‌های قبلی هنگام login جدید (گزینهٔ UX، تصمیم PO)، (۳) حد نشست همزمان (بند A9).
5. **Backend:** endpoint جدید/منطق revoke فقط پس از تصویب؛ منطق logout فعلی سالم است.
6. **Frontend:** دکمه/تأیید «خروج همه» فقط پس از تأیید طراحی FE.
7. **DB:** بدون migration (فیلدهای revoke موجودند — `schema.prisma:95–96`).
8. **تست پذیرش:** SES-09 (logout فوری)، SES-10 (logout-all در صورت تصویب)، SES-11 (سیاست login-mجدد).

### A7 — CSRF protection

1. **رفتار فعلی:** **هیچ CSRF token، هیچ بررسی Origin/Referer در هیچ فایلی نیست** (grep `csrf|origin|referer|xsrf` در `api/`, `lib/`, `app/` خالی). کنترل‌های ضمنی موجود: (۱) cookie با `SameSite=Lax` (`server.js:112`) — مرورگرهای مدرن cookie را در cross-site POST/fetch نمی‌فرستند؛ (۲) همهٔ درخواست‌ها JSON با `Content-Type: application/json` (`lib/api.ts:109`) — فرم سادهٔ مهاجم نمی‌تواند JSON بفرستد و Fastify بدون parser مربوط رد می‌کند؛ (۳) **هیچ header CORS نیست** — پاسخ cross-origin خوانده نمی‌شود و POST با content-type غیرساده preflight می‌خواهد که بدون CORS شکست می‌خورد؛ (۴) هیچ GET تغییردهندهٔ state وجود ندارد (همهٔ mutationها POST: logout, active-role, verify). قرارداد: `X-CSRF-Token` ارسال نمی‌شود و client هم Origin allowlist ندارد (`FP004_AUTH_API_CONTRACT.md:31`). D-09 **مشروط و باز** است؛ طرح stateless candidate با فرمول `HMAC-SHA-256(CSRF_HMAC_KEY, "csrf:v1\n" + raw_cookie)` در contract §۷ ثبت است (`FP004_AUTH_API_CONTRACT.md:234–244`) و قواعد keying در `FP004_SECURITY_DECISIONS.md:57–60`. **مرور عمیق سناریو-به-سناریو (FP-007.1):** `FP007_CSRF_PROTECTION_DESIGN.md` §۲.۱ — با parserهای پیش‌فرض Fastify `5.12.8` (JSON و text/plain) تنها مسیر بهره‌برداری عملیِ امروز، **logout CSRF از sibling-subdomain** است (بدون Origin check)؛ بقیهٔ سناریوها مسدود یا نیازمند تثبیت آزمونی.
2. **آسیب‌پذیری:** بهره‌برداری عملی امروز دشوار است (ترکیب Lax+JSON+نبود CORS) اما **کنترل صریح و defense-in-depth وجود ندارد**: در topology سایتِ جدا (static export در GitHub Pages — `next.config` `output: 'export'`) اگر API cross-*site* شود یا SameSite به‌هردلیلی شل شود، تنها سد حذف می‌شود؛ sibling-subdomain مهاجم نیز SameSite را دور می‌زند؛ مرورگرهای قدیمی Lax را ندارند. هدف حمله: `POST /api/me/active-role` (تغییر نقش فعال) و `POST /api/auth/logout` (آزار/خروج اجباری). **بدون CORS/Origin، خواندن پاسخ cross-origin ممکن نیست، اما اجرای درخواست (درصورت حمل cookie) انجام می‌شود.**
3. **شدت:** متوسط (به‌شرط‌خوش‌بینانهٔ چندلایه؛ صفر کنترل صریح = High اگر topology عوض شود).
4. **راهکار:** تکمیل D-09 با روش stateless پیشنهادی contract (بدون migration) + بررسی exact `Origin` روی هر write احرازشده؛ اجباری‌کردن header فقط پس از client transition (قاعدهٔ FP004: `FP004_CTO_REVIEW_RESOLUTION.md:98`)؛ هرگز مشتق CSRF از `Session.tokenHash` (`FP004_SECURITY_DECISIONS.md:57`).
5. **Backend:** middleware اعتبارسنجی token + Origin پس از تصویب D-09؛ تحویل token در پاسخ verify/session (design contract §۴.۳–۴.۴).
6. **Frontend:** نگهداری token فقط در **memory** (نه localStorage — قرارداد `FP004_AUTH_API_CONTRACT.md:244`) و ارسال `X-CSRF-Token`؛ تغییر FE فقط پس از بررسی و تأیید.
7. **DB:** روش stateless **بدون migration**؛ روش stateful (ستون `csrfTokenHash`) نیازمند migration است و پیشنهادی/غیرمصوب می‌ماند.
8. **تست پذیرش:** SES-12a–g (شامل: بدون token، token غلط، Origin غلط → 403؛ با token معتبر → 200؛ ماتریس parser و سناریوی logout) — طراحی‌شده، اجرا نشده.

### A8 — Session fixation

1. **رفتار فعلی:** هیچ نشست pre-auth وجود ندارد؛ cookie فقط پس از OTP موفق و فقط با توکن تازهٔ `randomBytes(32)` صادر می‌شود (`server.js:351`, `442`). توکنِ از قبل تزریق‌شده توسط مهاجم هرگز در DB نیست و با login قربانی جایگزین می‌شود. `session.id` در URL یا response body نمی‌آید (پاسخ verify فقط `{authenticated,userId}` — L443).
2. **آسیب‌پذیری:** مسیر کلاسیک fixation بسته است. نکتهٔ باقی‌مانده: اگر مهاجم cookie را روی مرورگر قربانی set کند، login آن را overwrite می‌کند — باقی‌ماندهٔ عملی صفر.
3. **شدت:** پایین/بدون ریسک عملی (یافتهٔ مثبت).
4. **راهکار:** حفظ گاردها؛ ورود مجددِ مکرر را با سیاست concurrent/revocation (A6/A9) تکمیل کنید.
5–7. بدون تغییر.
8. **تست پذیرش:** SES-13 (cookie از قبل set → پس از login، توکن قبلی نامعتبر و توکن جدید معتبر است).

### A9 — Concurrent sessions

1. **رفتار فعلی:** هر verify-otp موفق یک ردیف نشست جدید می‌سازد (`server.js:403`)؛ هیچ سقفی برای نشست‌های همزمان یک user وجود ندارد؛ هیچ revoke هنگام login جدید نیست؛ `logout` فقط نشست جاری را می‌بندد. تست parallel-verification فقط تک‌نشستِ موفق را می‌سنجد (`auth.test.js:473`). هیچ تستی برای سقف/تشخیص دستگاه‌های همزمان در `auth.test.js` نیست (grep «concurrent session» خالی).
2. **آسیب‌پذیری:** سوءاستفاده از نشست‌های کهنه/سرقت‌شدهٔ قدیمی؛ دید نداشتن کاربر از دستگاه‌های باز؛ برای ADMIN شدت بیشتر. تصمیم سیاست هنوز نگرفته شده (پیشنهادی).
3. **شدت:** متوسط.
4. **راهکار:** گزینه‌های پیشنهادی برای تصمیم: (الف) سقف N نشست همزمان با revoke قدیمی‌ترین؛ (ب) «login = revoke نشست‌های قبلی همان user»؛ (ج) حفظ وضعیت فعلی + logout-all. انتخاب با PO (UX) و CTO (امنیت).
5. **Backend:** منطق شمارش/revoke در transaction ساخت نشست — پس از تصویب.
6. **Frontend:** UI «دستگاه‌های فعال» فقط پس از تأیید.
7. **DB:** بدون migration (query روی `[userId, expiresAt]` index — `schema.prisma:101`).
8. **تست پذیرش:** SES-11 و SES-15 (سقف/سیاست انتخاب‌شده).

### A10 — Role switching (active-role)

1. **رفتار فعلی:** `POST /api/me/active-role` (`server.js:526–596`): اعتبارسنجی قالب `roleCode` (L530–532)، عضویت revoke‌نشدهٔ همان user (`tx.userRole.findFirst` L537–546)، هنوز معتبر بودن نشست (L548–553)، به‌روزرسانی CAS با `updateMany` و شرط `activeRoleId` قبلی و count==1 (L560–568) — مقاوم در برابر race دو switch هم‌زمان؛ audit `auth.active_role.change` با before/after (L572–583). در **هر درخواست** نیز `activeRole` دوباره با عضویت‌های جاری reconcile می‌شود (`server.js:187–190`) — revoke شدن نقش، فوراً activeRole را null می‌کند. خلأ: مسیر `role_not_assigned` (403) و `role_already_active` (409) **audit ندارند** (L545, L590–591؛ فقط success L572 audit می‌شود). rate limit روی این route نیست.
2. **آسیب‌پذیری:** منطق switch سالم است؛ خلأ observability (denyها) و نبود rate limit (سوءاستفادهٔ automation برای 403های زنجیره‌ای — اثر عملی کم).
3. **شدت:** پایین.
4. **راهکار:** افزودن audit برای denyهای switch در صورت تصمیم؛ rate limit مشترک FP-006 پس از اجرا.
5. **Backend:** چند خط writeAuditEvent در مسیر خطا (پیشنهادی).
6. **Frontend:** بدون تغییر.
7. **DB:** بدون تغییر.
8. **تست پذیرش:** SES-16 (switch نامعتبر/تکراری → 403/409 و audit در صورت تصویب)، SES-17 (revoke نقش میان‌حال → activeRole بعدی null و 403 در routeهای نقش‌دار).

### A11 — RBAC و IDOR

1. **رفتار فعلی:** guard مشترک `authorize` (`authz.js:15–79`): بدون نشست → 401؛ `authenticatedOnly` → عبور؛ سپس برای policyهای نقش‌دار: نیاز `activeRole` (L27–30)، catalog پویا یا `DEFAULT_ROLE_PERMISSIONS` (`authz.js:4–10` — پنج نقش با permissionهای دقیق)، چک `permission` و `role` (L32–41)، و ماشین **ownership** (`ownerUserId`) و **expertAssignment** (`expertUserId`) که رکورد را با DB چک می‌کند (L46–71) — ضد IDOR از جنس درست. تست‌های موجود: رد شدن permission فاقد نقش (`auth.test.js:177`) و ownership/expert روی `support_cases` (`auth.test.js:194`). در routeهای فعلی فقط `public` و `authenticatedOnly` استفاده می‌شود؛ `/api/me` به `request.auth.user` خودِ کاربر محدود است (`server.js:508–524`) — IDOR در سطح فعلی معنا ندارد چون منبع دیگری وجود ندارد.
2. **آسیب‌پذیری:** مکانیزم سالم و تست‌شده؛ ریسک آینده وقتی resourceهای v1 اضافه شوند: فراموشیِ پاس دادن `ownership`/`expertAssignment` به `authorize`. تصمیم D-05 (catalog ثابت/typed) و D-06 (404/403) **مصوب**‌اند (`FP004_CTO_REVIEW_RESOLUTION.md:17–19`).
3. **شدت:** پایین (امروز) — به‌عنوان **شرط طراحی** برای هر route جدید.
4. **راهکار:** قاعدهٔ الزامی: هر endpoint منبعِ دیگر در v1 باید policy صریح داشته باشد؛ golden test per resource.
5. **Backend:** بدون تغییر در guard فعلی.
6. **Frontend:** UI نقش‌ها هرگز مرجع authorization نیستند (قرارداد: `FP004_AUTH_API_CONTRACT.md:155`).
7. **DB:** بدون تغییر.
8. **تست پذیرش:** SES-18 (هر resource: دیگری → 403/404 طبق D-06)، SES-17.

### A12 — Admin و staff session isolation

1. **رفتار فعلی:** **هیچ endpoint staff/admin و هیچ نشست متمایزی وجود ندارد** (`FP004_AUTH_API_CONTRACT.md:46`: مسیرهای `staff/login`, `auth/sessions`، phone change و logout-all موجود نیستند). تفکیک فقط درون یک user از طریق `activeRole` روی نشست است (`schema.prisma:88`)؛ نقش‌های ADMIN/SUPER_ADMIN از همان جریان OTP و همان cookie استفاده می‌کنند (`authz.js:6–7`). صفحات `app/panel/admin` و `app/panel/franchisor` **دادهٔ static/mock** از `lib/data` نشان می‌دهند و هیچ fetch/getMe ندارند (grep خالی) — یعنی isolation واقعی در UI هنوز معنا ندارد و دادهٔ واقعی هم نشت نمی‌کند.
2. **آسیب‌پذیری:** برای آینده: بدون re-auth یا محدودیت متمایز برای نقش‌های حساس — **به‌روزرسانی FP-007.3:** اعداد 20m/8h (کارمند) و 15m/4h (Super Admin) و 30m idle (ادمین) به‌عنوان سیاست نقش‌محور E **تصمیم محصول شدند** (`FP007_CTO_DECISIONS.md` §۲.۱)؛ re-auth حساس و «staff session» مجزا هنوز پیشنهادی/باز است (§۷.۱). امروز: نبود دادهٔ واقعی در پنل = ریسک فعلی پایین.
3. **شدت:** امروز پایین؛ **متوسط هنگام اتصال پنل به API**.
4. **راهکار:** طراحی isolation (نشست/محدودیت/audit مجزا برای staff) در D-08/D-02؛ الزام re-auth برای actionهای حساس admin به‌عنوان گزینه. **پیشنهاد شش‌بندی نشست ادمین (FP-007.1):** `FP007_SESSION_LIFECYCLE_DESIGN.md` §۷.۱ — ورودیِ D-08. **FP-007.3:** بند ۲ (idle ادمین 30m) در تصمیم E بازتاب یافت؛ بقیهٔ بندها (re-auth، revoke جزئیات، audit گسترش) همچنان پیشنهادی/مشروط مجوز.
5. **Backend:** طراحی آینده؛ چیزی برای امروز تغییر نمی‌کند.
6. **Frontend:** پنل‌ها تا تأیید طراحی و اتصال API دست‌نخورده می‌مانند (قید FP-007).
7. **DB:** بدون تغییر.
8. **تست پذیرش:** SES-19 (نقش‌دار بودن هر مسیر پنل پس از اتصال)، SES-17.

### A13 — Audit events

1. **رفتار فعلی:** writer تراکنشی `writeAuditEvent` (`audit.js:10–31`) با actor، action، entity، result، `ipHash` (unsalted — L5–8)، `sessionIdHash = SHA-256(session.id)` (L19–21)، before/after/changedFields. رویدادهای موجود: `auth.otp.failure` (`server.js:319`), `auth.otp.locked` (L328), `auth.login.success` (L418), `auth.logout` (L479), `auth.active_role.change` (L575) — همه در transaction مربوطه (consistency قوی). خلأها: (۱) رد نشست نامعتبر/منقضی/لغوشده در hook audit نمی‌شود (`server.js:155–196`)؛ (۲) denyهای `role_not_assigned`/`role_already_active` (L590–591) و `forbidden`های `authorize` (`authz.js` — هیچ writeAuditEvent ندارد)؛ (۳) رویداد session expiry/refresh وجود ندارد؛ (۴) رویداد request-otp/resend/429 طبق FP-006 طراحی نشده بود (بازبینی FP-006 §۶ OTP-18). `Cache-Control: no-store` روی هر پنج route هست (L210, L272, L448, L510, L528) — خوب.
2. **آسیب‌پذیری:** دید ناکافی برای تشخیص brute-force روی نشست، tamper نقش، یا الگوی سوءاستفاده؛ privacy: ipHash بدون salt.
3. **شدت:** متوسط–پایین (observability/forensics).
4. **راهکار:** بستهٔ رویدادهای پیشنهادی: `auth.session.reject` (با دلیلهای عمومی)، `auth.authz.deny`، `auth.session.expired` (در صورت idle/absolute تصویبی) — بدون افشای token/دلیل داخلی در پاسخ.
5. **Backend:** چند writeAuditEvent اضافه (پس از تصویب).
6. **Frontend:** بدون تغییر.
7. **DB:** بدون migration (مدل AuditEvent موجود — `schema.prisma:121–140`).
8. **تست پذیرش:** SES-20 (هر رویداد تصویبی دقیقاً یک‌بار، بدون OTP/raw phone/token در payload).

### A14 — Frontend ↔ Backend session consistency

1. **رفتار فعلی:** کلاینت `lib/api.ts`: `credentials: 'include'` و `cache: 'no-store'` (L110–116)، `Accept/Content-Type: application/json` (L106–109)، timeout 12s (L26)، base از `NEXT_PUBLIC_API_BASE` (L25، `apiUrl` L30–33). **هیچ** localStorage/sessionStorage/document.cookie در `lib/` و `app/` (grep خالی) — توکن فقط در HttpOnly cookie؛ حافظهٔ کلاینت state حساس ندارد. login پس از موفقیت به `/account/` می‌رود (`app/login/page.tsx:96`). صفحهٔ account با `getMe()` باز می‌شود و روی 401 redirect می‌کند (`app/account/page.tsx:26–38`)؛ switch نقش و logout از همین client می‌روند (L59–64, L88). **بدون middleware/edge auth gate** (فایل middleware وجود ندارد؛ `next.config` با `output: 'export'` static است)؛ صفحات panel/dashboard **بدون fetch و بدون gating** هستند و mock نشان می‌دهند (`app/panel/admin/page.tsx:5` — `adminKpis` از `lib/data`). topology: static export روی GitHub Pages + API جدا (`README.md:18–26`)؛ README صراحت می‌گوید cross-origin نیازمند CORS دقیق + credentials و سازگاری same-site/cross-site cookie است و «این مخزن عمداً API production یا proxy نمی‌سازد» (README L26)؛ `AUTH_DEPLOYMENT_PLAN.md:22` topology پیشنهادی = `api.<brand-domain>` **same-site** با `NEXT_PUBLIC_API_BASE`.
2. **آسیب‌پذیری:** (الف) اگر در production API cross-*site* شود، `SameSite=Lax` cookie را نمی‌فرستد → خرابی کامل auth یا وسوسهٔ شل‌کردن SameSite (که CSRF را باز می‌کند) — **تصمیم topology سند نشده و در هیچ تستی پوشش ندارد**؛ (ب) صفحات panel امروز دادهٔ واقعی ندارند، پس gating ندارنشان leak نمی‌دهد — اما پیش از اتصال API باید طراحی شود؛ (ج) صفحهٔ account فقط client-side redirect دارد (بدون gate سمت سرور که ذاتاً static export ندارد) — دادهٔ واقعی فقط از API می‌آید و API خودش gate دارد.
3. **شدت:** متوسط (topology)؛ پایین برای بقیه.
4. **راهکار:** الزام same-site در deployment (همان `api.<brand-domain>`) یا تصمیم صریح cross-site با `SameSite=None;Secure` + CORS دقیق (پیشنهاد نمی‌شود مگر ضرورت)؛ golden test سلامت auth در محیط preview؛ gate کردن panelها پیش از اتصال API.
5. **Backend:** بدون تغییر؛ مستندسازی CORS policy هنگام تصمیم D-02/D-09.
6. **Frontend:** هیچ تغییری بدون بررسی و تأیید (قید FP-007)؛ پیشنهادها فقط در این سند ثبت‌اند.
7. **DB:** بدون تغییر.
8. **تست پذیرش:** SES-14 (topology/cookie/CORS)، SES-21 (redirect 401 در account)، SES-19.

---

## ۳. جدول شدت ریسک (جمع‌بندی)

| # | یافته | شدت | بهره‌برداری امروز | مسیر |
|---|---|---|---|---|
| A4 | `Secure` هرگز صادر نمی‌شود (boot فقط dev/test) | **متوسط–بالا (gate پیش از production)** | غیرقابل بهره‌برداری تا برداشته‌شدن دروازهٔ prod | server.js:115,126–129 |
| A7 | هیچ کنترل صریح CSRF/Origin (فقط Lax+JSON+نبود CORS) | **متوسط** | دشوار؛ به topology وابسته | grep خالی؛ contract:31 |
| A5 | بدون idle timeout؛ `lastSeenAt` بلااستفاده؛ پنجرهٔ ۱۲ساعته | **متوسط** | cookie دزدیده‌شده تا ۱۲h | server.js:14,155–196 |
| A9 | سقف نشست همزمان/ revoke هنگام login/ logout-all ندارد | **متوسط** | نشست‌های کهنه معتبر می‌مانند | server.js:403 |
| A14 | topology same-site/cross-site سند‌نشده؛ پنل‌ها بدون gate | **متوسط** | خرابی auth یا شل‌شدن SameSite در rollout | next.config؛ README:26 |
| A13 | audit ناقص (reject/deny/expiry)؛ ipHash بدون salt | متوسط–پایین | forensics | server.js:155–196؛ authz.js |
| A6 | logout فقط نشست جاری | متوسط | دستگاه قدیمی باز | server.js:446–505 |
| A10/A11/A2/A3 | denyهای switch بدون audit؛ ownership طراحی‌شده ولی بی‌استفادهٔ فعلی؛ ipHash؛ بدون `__Host-` | پایین | — | — |
| A8 | fixation: **بسته** (یافتهٔ مثبت) | بدون ریسک عملی | — | server.js:351,442 |
| A1/A12 | validation سالم؛ staff isolation فعلاً بی‌معنا (mock UI) | پایین/اطلاعاتی | — | — |

**هیچ auth bypass، ذخیرهٔ raw token، یا تضعیف HttpOnly در baseline دیده نشد.** شدت‌ها برای وضعیتِ فقط-local امروز است؛ ستون «gate» یعنی پیش از هر rollout production الزامی‌اند.

---

## ۴. پوشش تست موجود (`api/auth.test.js` — فقط خوانده شده، اجرا نشده)

| پوشش | خط |
|---|---|
| cookie: `fp_session` 64hex + HttpOnly + SameSite=Lax (**بدون assert Secure**) | 91–95 |
| `/api/me` بدون نشست → 401 | 138 |
| RBAC: رد permission فاقد نقش | 177 |
| ownership/expert assignment ضد IDOR | 194 |
| OTP منقضی → بدون نشست | 253 |
| login تک‌نقشی + audit | 266, 288 |
| switch نقش: فقط نقش‌های assign‌شده، بدون تکرار | 304 |
| logout: revoke + پاک‌کردن cookie + audit کامل | 367–401 |
| قفل OTP | 404 |
| rate limit request-otp | 434, 482 |
| challenge موازی → یکی | 451 |
| verify موازی → یک نشست | 473 |

**پوشش‌های غایب:** انقضای نشست (absolute/idle)، Secure، fixation، سقف نشست همزمان، CSRF/Origin، topology/cross-site، revoke نقش میان‌حال، logout-all، audit rejectها. طراحی‌ها در `FP007_SECURITY_ACCEPTANCE_TESTS.md` (SES-01…SES-23؛ شامل SES-04b و SES-12a–g) ثبت شده و **اجرا نشده‌اند**.

---

## ۵. مصوب در برابر پیشنهادی

**مصوب (بالادستی، بدون بازبینی مجدد):** D-03 (حفظ legacy)، D-05 (catalog ثابت/typed)، D-06 (404/403)، D-07 (FP-006.2 — ارتباط غیرمستقیم: صدور نشست از verify اتمیک)، D-10 (فقط معماری)، D-11 (current/previous)، Option C (FP-005)، قواعد cookie-parity و «اجبار CSRF فقط با client transition» (`FP004_CTO_REVIEW_RESOLUTION.md:96–98`).

**مشروط/باز (نیازمند تصمیم):** ~~D-08~~ → **در سطح محصول تصویب شد (FP-007.3: Option E نقش‌محور؛ باز: فرانچایز، absolute ادمین)** — شرط فنی/اجرای CTO همچنان باز؛ D-09 (روش CSRF — شرط CTO).

**پیشنهادیِ FP-007 (مصوب نیست):** سقف/سیاست نشست همزمان، revoke هنگام login، logout-all، بستهٔ audit جدید، purge نشست‌های منقضی، rate limit روی switch/logout، `__Host-` rename، الزام same-site در deployment، gate صفحات panel.

---

## ۶. وضعیت

این ممیزی فقط مستندات را ایجاد کرده است؛ **هیچ کد، تست، Build، Package، Schema/Migration یا سرویسی تغییر/اجرا/خریداری نشده و هیچ commit/push/merge/deploy انجام نشده است.** ادامهٔ کار (طراحی‌ها و تصمیم‌ها) در پنج سند هم‌مرحله‌ای `FP007_COOKIE_SECURITY_POLICY.md`، `FP007_CSRF_PROTECTION_DESIGN.md`، `FP007_SESSION_LIFECYCLE_DESIGN.md`، `FP007_SECURITY_ACCEPTANCE_TESTS.md` و `FP007_CTO_DECISIONS.md` ثبت شده است. **Planning؛ Execution: NOT AUTHORIZED؛ منتظر تأیید CTO.**
