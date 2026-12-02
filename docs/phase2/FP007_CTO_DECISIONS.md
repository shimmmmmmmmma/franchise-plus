# FP-007 — تصمیم‌های CTO / Product Owner (جدا از تصمیم‌های مصوب)

**پروژه:** FRANCHISE PLUS  
**وضعیت:** Planning؛ **Execution: NOT AUTHORIZED** — تا دریافت تأیید، هیچ پیاده‌سازی آغاز نمی‌شود.  
**ورودی‌ها:** `FP007_SESSION_SECURITY_AUDIT.md` (یافته‌ها A1–A14)، `FP007_COOKIE_SECURITY_POLICY.md`، `FP007_CSRF_PROTECTION_DESIGN.md`، `FP007_SESSION_LIFECYCLE_DESIGN.md`، `FP007_SECURITY_ACCEPTANCE_TESTS.md`.  
**تاریخ رکورد:** `2026-12-02` (اعلامی زمینه `2026-11-21` — تعارض ثبت‌شده در FP004 §۲).

---

## ۱. تصمیم‌های مصوب قبلی (نیازمند تصمیم مجدد نیست؛ دست‌نخورده)

| تصمیم | مرجع | ارتباط FP-007 |
|---|---|---|
| D-03 حفظ پنج legacy route | FP004 Resolution | session/cookie تا migration دست‌نخورده |
| D-05 catalog ثابت/typed permission | FP004 Resolution | مبنای RBAC فعلی (`authz.js:4–10`) |
| D-06 404/403 منبع | FP004 Resolution | معیار پاسخ به resourceهای آینده |
| D-07 سیاست OTP (FP-006.2) | `FP006_CTO_REVIEW_RESOLUTION.md` §۱۱ | verify = نقطهٔ ایجاد نشست؛ اجرای آن همچنان مجوز CTO می‌خواهد |
| D-10 فقط معماری shared store | FP004 Resolution | بدون خرید/فعال‌سازی Redis |
| D-11 current/previous key | FP004 Resolution | الگوی الگوبرای keyring CSRF پیشنهادی |
| Option C ثبت/ورود جدا (FP-005) | FP-005 | session‌سازی ثبت‌نام تا migration legacy می‌ماند |
| cookie-parity و «اجبار CSRF فقط با client transition» | `FP004_CTO_REVIEW_RESOLUTION.md:96–98` | قاعدهٔ الزامی rollout |

## ۲. تصمیم‌های موردنیاز Product Owner

1. **D-08 — طول نشست و UX — ✅ تصمیم محصول ثبت شد (FP-007.3): گزینهٔ E نقش‌محور.** رکورد کامل: §۲.۱ همین سند. فهرست گزینه‌ها به‌عنوان **تاریخچه** باقی می‌ماند: A) مطلق ۱۲h فعلی؛ B) 60m idle + 7d absolute (مشتری)؛ C) 20m/8h (کارمند آینده)؛ D) 15m/4h (Super Admin)؛ E) عدد/ترکیب جدید (`FP004_SECURITY_DECISIONS.md:24`). باز مانده: فرانچایز (لایهٔ B یا C)، absolute ادمین، UX انقضا (بند ۵).
2. **سیاست نشست‌های همزمان:** status quo / سقف N / revoke هنگام ورود مجدد / logout-all (`FP007_SESSION_LIFECYCLE_DESIGN.md` بند ۳) — اثر مستقیم UX دستگاه‌های کاربر.
3. **«خروج از همهٔ دستگاه‌ها» و فهرست دستگاه‌ها:** خارج از contract فعلی (`FP004_AUTH_API_CONTRACT.md:15`) — تصمیب scope و پیام‌رسانی به کاربر.
4. **پنل‌های آینده (admin/franchisor):** تأیید نیاز به gating/role display پیش از اتصال API (امروز mock است).
5. **بازبینی پس از دادهٔ واقعی:** مانند FP-006.2 — UX/اصطکاک idle و سقف‌ها پس از rollout اندازه‌گیری و در صورت تغییر، تصمیم جدید PO.
6. **پیشنهاد شش‌بندی نشست ادمین (FP-007.1 — ورودی D-08، جایگزین هیچ گزینه‌ای نیست):** احراز مجدد، idle/absolute نقش‌محور، تأیید اقدامات حساس، revoke، و الزامات audit نشست ادمین — `FP007_SESSION_LIFECYCLE_DESIGN.md` §۷.۱؛ اعداد فقط پس از انتخاب گزینهٔ D-08 تبدیل به پارامتر می‌شوند.

### ۲.۱ رکورد تصمیم D-08 (FP-007.3 — مصوب Product Owner)

**تصمیم رسمی:** **D-08 = Option E — سیاست نشست نقش‌محور.** سیاست نشست بر اساس سطح دسترسی و نقش‌های کاربر تعیین شود، نه یک زمان یکسان برای همه.

**تصمیم‌های تکمیلی مصوب:**
1. **Remember Me:** غیرفعال در V1 — هیچ checkbox یا گزینهٔ حفظ ورود بلندمدت در UI اضافه نشود.
2. **سیاست چندنقشی:** بالاترین سطح دسترسی (**Highest Role**) از میان تمام نقش‌های معتبر کاربر مبنای سیاست نشست است.
3. تغییر activeRole **نباید** باعث افزایش مدت اعتبار نشست شود.
4. تغییر یا لغو نقش باید در اعتبارسنجی مجوزها لحاظ شود.
5. محدودیت‌های Absolute و Idle **در سمت سرور** اعمال شوند.
6. انقضای Cookie و نشست دیتابیس باید با یکدیگر هماهنگ بمانند (cookie-parity).

**مقادیر مبنای سیاست نقش‌محور (ثبت‌شده):**

| نقش | Idle | Absolute |
|---|---|---|
| APPLICANT (مشتری) | ۶۰ دقیقه | ۷ روز |
| FRANCHISOR | **باز** — «مطابق تصمیم تکمیلی PO» (لایهٔ B یا C) | **باز** — همان |
| VERIFICATION_OFFICER | ۲۰ دقیقه | ۸ ساعت |
| ADMIN | ۳۰ دقیقه | **باز** — بازهٔ پیشنهادی FP-007.2 (۴ تا ۸ ساعت) حفظ شد تا PO مقدار نهایی را تعیین کند |
| SUPER_ADMIN | ۱۵ دقیقه | ۴ ساعت |

**ترتیب بالاترین نقش (برای اجرا):** `SUPER_ADMIN > ADMIN > VERIFICATION_OFFICER > FRANCHISOR > APPLICANT` — **فرض، در انتظار تأیید مالک.**

**قواعد سیاست چندنقشی (مصوب):** بالاترین سطحِ نقش‌های معتبر مبنای سیاست است؛ تغییر activeRole ارتقای مدت نشست نمی‌دهد؛ لغو نقش در محاسبهٔ سیاست و مجوزها لحاظ می‌شود؛ نقش‌های سیستمی و سطح دسترسی آن‌ها نباید از درخواست Frontend پذیرفته شوند؛ محاسبهٔ سیاست فقط در Backend.

**موارد باز (تصمیم مصوب نیستند):** (۱) لایهٔ نهایی FRANCHISOR بین B و C؛ (۲) Absolute نهایی ADMIN؛ (۳) نشست‌های همزمان؛ (۴) Logout All Devices و نمایش دستگاه‌های فعال؛ (۵) متن و UX هشدار انقضای نشست.

**قیدها:** تاریخ رکورد `2026-12-02` (اعلامی زمینه `2026-11-21`)؛ تاریخ واقعی تصمیم بدون شاهد مستقل ثبت نمی‌شود. این تأیید **فقط سیاست محصول** است؛ پیاده‌سازی نیازمند **مجوز اجرایی مستقل CTO** است. Planning؛ Execution: NOT AUTHORIZED.

## ۳. تصمیم‌های موردنیاز CTO (شرط/اجرا)

1. **دروازهٔ production (High-priority gate):** پیش از هر rollout: HTTPS اجباری + فعال‌سازی `Secure` در set و clear + assert تستی (`server.js:115,126–129`)؛ بدون آن boot/اجرا مجاز نیست.
2. **D-09 — روش CSRF (مشروط، باز):** تأیید یا رد روش stateless پیشنهادی (`HMAC(raw cookie)` با keyring مستقل و بدون migration) در برابر stateful (`csrfTokenHash` + migration)؛ قواعد Origin، فازبندی legacy/client transition، و هماهنگی overlap با D-08 (`FP004_SECURITY_DECISIONS.md:57–60`) — **پس از FP-007.3 طول‌عمرهای E (به‌جز فرانچایز/absolute ادمین) مبنای overlap قابل محاسبه‌اند.**
3. **топولوژی cookie:** الزام **same-site** (`app` + `api` یک registrable domain — `AUTH_DEPLOYMENT_PLAN.md:22`) یا تصمیم صریح cross-site با threat-model جدید (`SameSite=None;Secure` + CORS دقیق) — پیشنهاد معماری: same-site.
4. **سازوکار idle (شرط فنی — PO گزینهٔ E را تصویب کرده؛ FP-007.3):** پذیرش throttled `lastSeenAt` + هزینهٔ write و الزام load test؛ بدون migration. تصویب محصول این شرط را نمی‌بندد — اجرا همچنان نیازمند مجوز CTO است.
5. **بستهٔ audit پیشنهادی:** `auth.session.reject`، `auth.authz.deny`، (اختیاری) `auth.session.create/expired`؛ و audit شدن denyهای role-switch (`server.js:545,590`).
6. **سقف/revoke نشست (در صورت تصویب PO):** پارامتر فنی N، ترتیب revoke، و سازگاری با legacy.
7. **Purge نشست‌های منقضی:** تأیید job دوره‌ای (بدون migration).
8. **rate limit روی `active-role`/`logout`:** پس از اجرای معماری مشترک FP-006 (امروز فقط request-otp limiter دارد — `server.js:144–149`).
9. **مجوزهای اجرایی مرحله‌ای:** هر تغییر code/package/schema/test/deploy نیازمند مجوز کتبی جدا (قاعدهٔ FP-006 §۱۱.۴ و FP004 Resolution).
10. **مرور عمیق CSRF (FP-007.1 — شواهد برای D-09، نه تصمیم جدید):** ماتریس هشت سناریو در `FP007_CSRF_PROTECTION_DESIGN.md` §۲.۱ — فقط logout CSRF از sibling-subdomain امروز بهره‌برداری‌پذیر است؛ پیشنهاد تکمیلیِ CTO (غیرمصوب): محدودکردن parser سرور به `application/json` فقط، پس از آزمون ماتریس در فاز مجاز.

## ۴. پیشنهادهای FP-007 که مصوب نیستند (صراحتاً)

> **به‌روزرسانی FP-007.3:** «idle throttling» از این فهرست خارج شد — سیاست idle/absolute با تصویب E (§۲.۱) تصمیم محصول شد؛ اجرا همچنان مشروط مجوز CTO. موارد زیر همچنان غیرمصوب‌اند:

سقف/سیاست همزمانی؛ revoke هنگام login؛ logout-all و فهرست دستگاه‌ها؛ بستهٔ audit جدید؛ purge job؛ `__Host-` rename؛ الزام same-site؛ idle throttling؛ gate صفحات panel؛ rate limit switch/logout؛ هرگونه تغییر Frontend. **هیچ‌کدام تا تصمیب و مجوز اجرا نمی‌شوند.**

## ۵. برنامهٔ اصلاحات (ترتیب پیشنهادی — اجرایی‌نشده)

| فاز | محتوا | پیش‌نیاز |
|---|---|---|
| F1 | دروازهٔ production: Secure + HTTPS + assertها + topology same-site مستندشده | تصمیم CTO بند۱ و۳ |
| F2 | D-09: طرح نهایی + فاز legacy → client transition → enforcement | شرط CTO + طراحی FE (تأییدشده) |
| F3 | D-08: idle/absolute مصوب + throttled lastSeenAt + تست‌های SES-06/07 | تصمیب PO + load test |
| F4 | سیاست همزمانی/logout-all (در صورت تصویب) + SES-10/11/15 | تصمیب PO + تأیید CTO |
| F5 | بستهٔ audit + SES-20؛ rate limit مشترک روی mutationها | تأیید CTO؛ FP-006 اجرا |
| F6 | gate پنل‌ها پیش از اتصال API (FP-005/D-02) | طراحی FE تأییدشده |

## ۶. معیارهای پذیرش کلی

- یافته‌های A4 (Secure) و A7 (CSRF/Origin) قبل از production بسته شوند؛ A5/A9 طبق تصمیم‌ها.
- همهٔ تست‌های SES-01…SES-23 مرتبط با تصمیمات مصوب، در محیط test پاس شوند (اجرا فقط پس از مجوز).
- بدون نشت token/OTP/phone در پاسخ، log، audit؛ بدون تغییر legacy routeها تا migration؛ حفظ D-07 مصوب FP-006.2.
- Frontend فقط با بررسی و تأیید تغییر کند.

## ۷. وابستگی‌ها

- **FP-004:** D-02 (endpoint `GET /session` برای تحویل CSRF token و `session_expired`)، D-08 (تصمیم محصول E ثبت شد — FP-007.3؛ باز: فرانچایز، absolute ادمین)، D-09 (باز)، D-05/D-06/D-11 (مصوب)، قرارداد cookie-parity و CSRF transition.
- **FP-005:** Option C — رفتار session پس از ثبت‌نام تا migration؛ «OTP ≠ KYC» و ممنوعیت duplicate user/role همچنان پابرجاست.
- **FP-006:** نقطهٔ ایجاد نشست = verify اتمیک با سیاست‌های مصوب D-07؛ rate limit مشترک/_fail-closed_ پیش‌نیازِ بند ۳.۸ (rate limit switch/logout)؛ کلید current/previous (D-11) الگوی CSRF keyring.

## ۸. کنترل انسجام FP-007.1 (بین‌سندی — اسناد فقط)

| محور | شواهد | نتیجه |
|---|---|---|
| **D-08** | پیش از FP-007.3: مشروط/باز در همه جا. **پس از FP-007.3:** Option E نقش‌محور + §۲.۱ به‌عنوان رکورد canonical؛ شش سند فهرست‌شدهٔ FP-007.3 هم‌راستا شدند؛ تاریخچهٔ گزینه‌ها و A/B/C حفظ | **هم‌راستا (FP-007.3)** |
| **D-09** | conditional در FP004:23؛ فرمول `HMAC-SHA-256(CSRF_HMAC_KEY, "csrf:v1\n"+raw_cookie)` در contract:234–244 یکسان نقل شده؛ «اجبار فقط با client transition» (FP004:98) در همهٔ اسناد رعایت | **سازگار** |
| **D-11** | مصوب برای OTP keyring (FP004_SECURITY:59)؛ الگوی current/previous فقط به‌عنوان الگو برای CSRF keyring استفاده شده؛ کلیدهای CSRF مستقل و غیرمصوب مانده‌اند | **سازگار** |
| **Cookie policy** | parity نام/attributeها تا تصمیم D-08 (FP004:96؛ contract:62) و بی‌اثری `Secure` در HTTP (FP004_SECURITY:25) در همهٔ اسناد یکسان | **سازگار** |
| **ایجاد نشست OTP** | verify اتمیک FP-006 (مصرف OTP + صدور نشست + audit در یک transaction) به‌عنوان «تنها نقطهٔ صدور» نقل شده؛ Option C/FP-005 دست‌نخورده | **سازگار** |
| **چرخش CSRF key** | دو مرحله‌ای + overlap بدون عدد، هماهنگ با D-08 و client transition (FP004_SECURITY:58) — بدون تعارض | **سازگار** |
| **سازگاری API** | پنج endpoint احراز دست‌نخورده؛ وضعیت/بدنهٔ پاسخ‌ها حفظ؛ تست‌های موجود `auth.test.js` پوشش‌دهنده‌اند | **سازگار** |
| **شماره‌گذاری SES** | دامنهٔ canonical `SES-01…SES-23` + `SES-04b` + `SES-12a–g` (تست‌نامه §۰)؛ ارجاع‌های قدیمی «SES-01…SES-21» و «SES-12» در ممیزی اصلاح شد | **اصلاح‌شده** |
| **مرور عمیق CSRF (جدید)** | `FP007_CSRF_PROTECTION_DESIGN.md` §۲.۱ — هشت سناریو طبقه‌بندی‌شده؛ فقط logout-_sibling قابل اجرا | **ثبت‌شده (§۲.۱)** |
| **پیشنهاد نشست ادمین (جدید)** | `FP007_SESSION_LIFECYCLE_DESIGN.md` §۷.۱ — شش مورد؛ صریحاً ورودی D-08 بدون جایگزینی | **ثبت‌شده (§۷.۱)** |

**باقی‌ماندهٔ اختلاف:** هیچ اختلاف محتوایی بین شش سند و FP-004/FP-005/FP-006 شناسایی نشد؛ تنها موارد رفع‌شده، دو ارجاع شماره‌گذاری SES بود. افزوده‌های جدید (§۲.۱ و §۷.۱) غیرمصوب‌اند و در صورت تعارض آتی با تصمیم PO/CTO، تصمیم بالادستی حاکم است.

## ۹. وضعیت

**Planning؛ Execution: NOT AUTHORIZED.** D-08 در سطح **تصمیم محصول** تأیید و ثبت شد (FP-007.3 — §۲.۱)؛ باز مانده‌ها: فرانچایز، absolute ادمین، همزمانی، logout-all، UX انقضا (§۲ بندهای ۲–۵). شش سند FP-007 فقط ممیزی/طراحی/رکورد‌اند؛ هیچ کد، تست اجرایی، Build، Package، Schema/Migration، تغییر Cookie/Frontend، سرویس خارجی، commit/push/merge/deploy انجام نشده است. پیاده‌سازی نیازمند **مجوز اجرایی مستقل CTO** است.
