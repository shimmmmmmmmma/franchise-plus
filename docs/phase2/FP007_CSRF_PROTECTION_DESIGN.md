# FP-007 — طراحی حفاظت CSRF (پیشنهادی؛ مشروط D-09 — غیرمصوب)

**پروژه:** FRANCHISE PLUS  
**وضعیت:** Planning؛ **Execution: NOT AUTHORIZED**  
**گیت تصمیم:** D-09 **مشروط و باز** است؛ «شرط دقیق CTO اعلام نشده» (`FP004_CTO_REVIEW_RESOLUTION.md:23`). هیچ اجباری‌کردن header/Origin قبل از تصمیم و client transition انجام نمی‌شود (`FP004_CTO_REVIEW_RESOLUTION.md:98`).  
**مرجع‌ها:** `FP007_SESSION_SECURITY_AUDIT.md` بند A7؛ `FP004_AUTH_API_CONTRACT.md` §۷ (L234–244) و §۴.۳–۴.۴؛ `FP004_SECURITY_DECISIONS.md` L57–60.  
**تاریخ رکورد:** `2026-12-02` (اعلامی زمینه `2026-11-21` — تعارض ثبت‌شده).

---

## ۱. وضعیت فعلی (مشاهده‌شده)

| کنترل | وضعیت | شاهد |
|---|---|---|
| CSRF token | **وجود ندارد** — `X-CSRF-Token` نه در سرور نه در client | grep `csrf` در `api/`, `lib/`, `app/` خالی |
| Origin/Referer check | **وجود ندارد** | grep `origin|referer` خالی |
| Cookie | `SameSite=Lax` (تنها سد صریح) | `server.js:112` |
| Content-Type | همهٔ درخواست‌ها `application/json` (`lib/api.ts:109`)؛ فرم سادهٔ مهاجم JSON نمی‌فرستد | client |
| CORS | **هیچ header CORS نیست** — خواندن پاسخ cross-origin ممکن نیست؛ POST با content-type غیرساده preflight می‌خواهد و بدون CORS شکست می‌خورد | grep `cors` خالی |
| mutationها | فقط POST: `verify-otp`, `logout`, `active-role` (+ request-otp عمومی)؛ **هیچ GET تغییردهندهٔ state نیست** | `server.js:208,270,446,526` |
| قرارداد | «`X-CSRF-Token` ارسال نمی‌شود؛ client هم Origin allowlist ندارد» | `FP004_AUTH_API_CONTRACT.md:31` |

**جمع امروز:** بهره‌برداری کلاسیک فرم/JSON cross-site به‌خاطر ترکیب Lax + JSON-only + نبود CORS دشوار است، اما **هیچ کنترل صریح و defense-in-depth وجود ندارد** و اگر topology عوض شود (cross-site) یا sibling-subdomain مهاجم بیاید، تنها سد (Lax) کافی نیست.

## ۲. مدل تهدید

1. **دیدگاه مهاجم:** صفحهٔ مهاجم تلاش کند از مرورگر قربانی (نشستِ باز) به `POST /api/me/active-role` یا `POST /api/auth/logout` درخواست بفرستد.
2. **موانع فعلی:** Lax در cross-site POST/fetch cookie نمی‌فرستد؛ بدون cookie پاسخ 401 (`authz.js:19–23`)؛ فرم نمی‌تواند JSON بفرستد؛ بدون CORS، پاسخ خوانده نمی‌شود.
3. **سناریوهای باقی‌مانده:** (الف) sibling-subdomain مهاجم (SameSite مبتنی بر *site* است نه origin)؛ (ب) topology cross-site در آینده؛ (ج) مرورگر قدیمی بدون Lax؛ (د) ترکیب هرکدام با شل‌شدن آیندهٔ policy. ضربه: تغییر نقش فعال (active-role) یا logout آزاردهنده؛ دسترسی داده/نوشتن منبع در آینده (v1) جدی‌تر است.
4. **GETها:** امروز بی‌خطرند؛ قاعدهٔ آینده: GET بدون side-effect (قرارداد `FP004_AUTH_API_CONTRACT.md:61`).

### ۲.۱ مرور عمیق سناریوها (FP-007.1)

وضعیت هر سناریو از استاتیک کد و رفتار شناخته‌شدهٔ Fastify `5.12.8` (`package.json:31`؛ بدون `addContentTypeParser` در `server.js` — parserهای پیش‌فرض: `application/json` و `text/plain`؛ ناشناخته → 415 از error handler `server.js:201–206`) استنتاج شده است. **هیچ سناریویی اجرا یا تست نشده؛** تثبیت نهایی فقط با آزمون‌های SES-12 در محیط مجاز.

| # | سناریو | وضعیت فعلی | مکانیزم / شاهد | نکته |
|---|---|---|---|---|
| 1 | **Cross-site POST** (سایت مهاجم → API) | **مسدود** (مرورگرهای مدرن) — مشروط به راستی‌آزمایی | `SameSite=Lax` (`server.js:112`) cookie را در cross-site POST/fetch نمی‌فرستد؛ بدون cookie → `401` (`authz.js:19–23`) | مرورگرهای قدیمی بدون Lax و هرگونه شل‌شدن SameSite، لایه را حذف می‌کنند؛ آزمون تأییدی: SES-12e/SES-12d |
| 2 | **Same-site sibling subdomain** (مثلاً `evil.<brand>` با `api.<brand>`) | **قابل اجرا** برای logout | Lax بین siblingها اعمال نمی‌شود (همه same-site‌اند) → cookie ارسال می‌شود؛ JSON → preflight → بدون CORS شکست؛ اما **simple request (`text/plain`) بدون preflight اجرا می‌شود** و `logout` به body نیاز ندارد (`server.js:446–505`) | `active-role` با body رشته‌ای → `400` (`server.js:529–532`) — مسدودِ ساختاری؛ مهم‌ترین سناریوی باقی‌مانده → Origin validation (D-09) + کنترل subdomain |
| 3 | **Form-based requests** | **ترکیبی:** cross-site **مسدود**؛ sibling+`urlencoded/multipart` **مسدود** (parser نیست → 415، handler اجرا نمی‌شود)؛ sibling+`enctype=text/plain` **قابل اجرا فقط برای logout** (body رشته، نادیده گرفته می‌شود) | Lax برای cross-site POST (حتی form سطح‌بالا) cookie نمی‌فرستد؛ Fastify فقط JSON/text/plain را parse می‌کند | ماتریس parser نیازمند آزمون (SES-12) پیش از هر تقویت |
| 4 | **Logout CSRF** | **مسدود cross-site؛ قابل اجرا sibling** | بندهای ۲–۳؛ تأثیر: revoke نشست + پاک‌کردن cookie (`server.js:503`) → خروج اجباری/آزار UX؛ **بدون تغییر داده** | شدت پایین–متوسط؛ همچنان هدف دفاع D-09؛ آزمون: SES-12 + SES-09 |
| 5 | **Active-role CSRF** | **مسدود در همهٔ مسیرهای عملی امروز** — اما **تصادفی/ساختاری، نه کنترل صریح** | cross-site: بدون cookie → 401؛ sibling JSON: preflight بدون CORS؛ sibling urlencoded: 415؛ sibling text/plain: `typeof body !== 'object'` → `400` (`server.js:529–532`) | هر تغییری در parser/CORS/body-contract این مسدودبودن را می‌شکند؛ تثبیت با SES-12d/SES-16 |
| 6 | **JSON content-type enforcement** | **ناقص — نیازمند آزمون و تقویت پیشنهادی** | client اعمال می‌کند (`lib/api.ts:109`)؛ سرور: parser پیش‌فرض JSON **و text/plain**؛ urlencoded/multipart → 415؛ handlerهای verify/request/active-role با `typeof body === 'object'` محافظت‌اند؛ **`logout` body را نادیده می‌گیرد** → تنها endpoint بدون نیاز به body | پیشنهادی (پس از مجوز): محدودکردن parser سرور به `application/json` فقط — اجرای «JSON-only» واقعی |
| 7 | **CORS preflight** | **مسدود برای JSON/preflighted؛ بدون پوشش برای simple request** | هیچ header CORS نیست (grep خالی)؛ `OPTIONS` route ندارد → 404 → preflight شکست؛ خواندن پاسخ بدون `Access-Control-Allow-Origin` مسدود | simple request بدون preflight می‌رود (با Lax/415/400 مهار)؛ آزمون OPTIONS و تصمیم CORS exact-origin (پیشنهادی) لازم است |
| 8 | **Origin و Referer validation** | **غایب — نیازمند پیاده‌سازی پس از تصویب D-09** | هیچ بررسی Origin/Referer در سرور نیست (grep خالی)؛ مرورگرها Origin را روی POST می‌فرستند اما سرور نمی‌خواند | دقیقاً همان خلأیی که راهکار §۳ می‌بندد؛ آزمون: SES-12c |

**جمع FP-007.1:** امروز فقط یک مسیر بهره‌برداری عملی باقی مانده است — **logout CSRF از sibling-subdomain (سناریوهای ۲–۴)** — و آن هم با دو مهار ضمنی (ساختار body و محدودیت parser) نه با کنترل صریح. بقیهٔ سناریوها مسدود یا نیازمند تثبیت آزمونی‌اند. هیچ‌کدام جایگزین تصمیم D-09 نمی‌شوند.

## ۳. راهکار پیشنهادی (stateless — همان D-09 candidate)

### ۳.۱ فرمول (ثبت‌شده در contract — تغییری داده نمی‌شود)

```
csrf_token = base64url(HMAC-SHA-256(CSRF_HMAC_KEY, "csrf:v1\n" + raw_fp_session_cookie))
```
- از **raw cookieِ همان request** و **کلید مستقل** ساخته می‌شود؛ **هرگز** از `Session.tokenHash` DB مشتق نمی‌شود و در DB ذخیره نمی‌شود (`FP004_SECURITY_DECISIONS.md:57`).
- تأیید: ابتدا session با hash از DB resolve شود، سپس token با `CSRF_HMAC_KEY_CURRENT/PREVIOUS` به‌صورت constant-time سنجیده شود.
- **بدون migration** (برخلاف روش stateful با ستون `csrfTokenHash`).

### ۳.۲ قواعد اجرایی (پیشنهادی — همه مشروط تصویب D-09)

1. هر **write احرازشده** (`logout`, `active-role`، و در آینده هر v1 mutation): بررسی `X-CSRF-Token` + بررسی exact `Origin` (یا `Referer` به‌عنوان fallback) در برابر allowlist سایت خودمان → در صورت شکست `403 forbidden` (`FP004_AUTH_API_CONTRACT.md:184`).
2. routeهای عمومی OTP (`request-otp`, `verify-otp`): token ندارند؛ کنترل مکمل: rate limit مشترک (FP-006.2 مصوب، اجرا نشده) + محدودیت content-type + (پیشنهادی) Origin محدود برای signup.
3. **تحویل token:** در `verify-otp` (پاسخ موفق) و `GET /session` طبق contract §۴.۳–۴.۴؛ کلاینت فقط در **memory** نگه می‌دارد، نه localStorage (`FP004_AUTH_API_CONTRACT.md:244`).
4. **اجباری‌شدن تدریجی:** در مدت legacy، بدون client جدید header الزامی نشود (قاعدهٔ FP004 L98)؛ پس از rollout کلاینت و پوشش golden-test، enforcement روشن شود. rollback: غیرفعال‌کردن enforcement بدون revoke نشست‌ها.
5. **Rotation:** keyring دوکلیدی current/previous مشابه D-11؛ overlap با D-08 و client refresh هماهنگ؛ پس از حذف previous، تب دارای token قدیمی `GET session` می‌زند وگرنه write بعدی 403 می‌گیرد (`FP004_SECURITY_DECISIONS.md:58`).
6. `CSRF_HMAC_KEY` از OTP-HMAC و session secret **جاست** (`FP004_SECURITY_DECISIONS.md:59`)؛ خرید/فعال‌سازی secret manager جزء این تصمیب نیست.

### ۳.۳ گزینهٔ stateful (پیشنهادیِ غیرترجیحی)

توکن تصادفی per-session + ستون `csrfTokenHash` در `Session`: قابل revoke/rotate مستقل، اما **نیازمند migration** و transaction اضافه (`FP004_SECURITY_DECISIONS.md:57`). تا CTO روش را انتخاب نکند، هیچ‌کدام اجرا نمی‌شود.

## ۴. اثر تغییرات

- **Backend:** middleware بررسی token+Origin روی writeهای احرازشده؛ endpoint تحویل token (وابسته به D-02 برای `GET /session` یا پاسخ verify)؛ بدون آن، client چیزی برای ارسال ندارد.
- **Frontend:** دریافت token → نگهداری memory → هدر `X-CSRF-Token` روی mutationها؛ **هیچ تغییر FE بدون بررسی و تأیید انجام نمی‌شود.**
- **DB:** روش stateless = بدون migration؛ روش stateful = migration (پیشنهادی، غیرمصوب).

## ۵. معیارهای پذیرش (طراحی‌شده؛ اجرا نشده)

| ID | سناریو | انتظار |
|---|---|---|
| SES-12a | write احرازشده بدون هدر | 403 (پس از فاز اجبار) |
| SES-12b | هدر با token غلط/قدیمی خارج overlap | 403 |
| SES-12c | Origin خارج allowlist | 403 |
| SES-12d | token معتبر + Origin مجاز | 200 |
| SES-12e | در مدت legacy بدون client جدید | رفتار فعلی بدون شکست (قاعدهٔ FP004) |
| SES-12f | GETهای read-only | بدون token، بدون side-effect |
| SES-12g | rotation: token previous در overlap | پذیرش تا پایان overlap |

## ۶. وضعیت

**پیشنهادی و مشروط D-09 — غیرمصوب.** هیچ کد/هدر/کلیدی اضافه نشده؛ هیچ secret یا سرویسی خریداری/فعال نشده. Planning؛ Execution: NOT AUTHORIZED؛ منتظر شرط CTO و تصمیم مسیر client transition.
