# FP-007 — Cookie Security Policy (طراحی پیشنهادی؛ غیرمصوب)

**پروژه:** FRANCHISE PLUS  
**مرحله:** FP-007 — سیاست Cookie نشست  
**وضعیت:** Planning؛ **Execution: NOT AUTHORIZED** — طراحی است، نه policy اجراشده.  
**مرجع ممیزی:** `FP007_SESSION_SECURITY_AUDIT.md` بند A3/A4/A14  
**تاریخ رکورد (شواهد runtime):** `2026-12-02` — تاریخ اعلامی زمینه `2026-11-21` (تعارض ثبت‌شده در FP004 §۲).  
**گیت تصمیم:** **به‌روزرسانی FP-007.3:** D-08 در سطح محصول تصویب شد (Option E نقش‌محور — `FP007_CTO_DECISIONS.md` §۲.۱)؛ با این حال هیچ attribute جدیدی بدون **شرط CTO (امنیت)** و مجوز اجرایی اعمال نمی‌شود؛ Max-Age در پیاده‌سازی نقش‌محور خواهد شد (برابر `expiresAt` همان نقش — cookie-parity). (متن قبلی به‌عنوان تاریخچه: D-08 مشروط/باز بود — `FP004_CTO_REVIEW_RESOLUTION.md:22`.)

---

## ۱. وضعیت فعلی (مشاهده‌شده — نه توصیه)

| Attribute | مقدار فعلی | شاهد |
|---|---|---|
| نام | `fp_session` | `api/server.js:13` |
| مقدار | raw token 64-hex (۲۵۶ بیت)؛ فقط در cookie؛ DB فقط SHA-256 آن | `server.js:351–352`؛ `schema.prisma:89` |
| `Path` | `/` | `server.js:110` |
| `Domain` | ندارد → host-only | `server.js:107–117` |
| `HttpOnly` | همیشه (set و clear) | `server.js:111`, `120` |
| `SameSite` | `Lax` (set و clear) | `server.js:112`, `120` |
| `Secure` | فقط اگر `NODE_ENV==='production'` — **اما boot خارج از dev/test متوقف می‌شود؛ عملاً هرگز صادر نمی‌شود** | `server.js:115`, `121`, `126–129` |
| `Max-Age` | `43200` (۱۲ ساعت) برابر با `expiresAt` نشست؛ clear با `Max-Age=0` | `server.js:14`, `113`, `120` |
| تست‌ها | assert `fp_session`/`HttpOnly`/`SameSite=Lax` — **بدون assert `Secure`** | `api/auth.test.js:91–95`, `380–383` |

قواعد مصوب بالادستی که نباید شکسته شوند: **cookie-parity در legacy** — نام/attribute تا بسته‌شدن D-08 از پیش‌فرض گرفته نمی‌شود (`FP004_CTO_REVIEW_RESOLUTION.md:96`)؛ rename یا forced re-auth با Nest cutover ترکیب مخفیانه نمی‌شود (`FP004_SECURITY_DECISIONS.md:60`)؛ `__Host-` فقط وقتی `Secure + Path=/ + بدون Domain` برقرار است (همان).

## ۲. تحلیل ریسک

1. **`Secure` غیرفعال:** امروز قابل بهره‌برداری نیست (سرور فقط local است، `listen` روی `127.0.0.1` — `server.js:613`)، اما **هر rollout production بدون فعال‌کردن `Secure` یعنی session cookie روی HTTP → ریسک High**. دروازهٔ production پیش‌تر خودش بسته است (`server.js:126–129`)؛ پس این یک **پیش‌شرط الزامی** است، نه آسیب جاری.
2. **`SameSite=Lax` بدون topology سندشده:** در dev (localhost چندپورت) و topology پیشنهادی same-site (`api.<brand-domain>` — `AUTH_DEPLOYMENT_PLAN.md:22`) کار می‌کند. اگر API cross-*site* شود، Lax cookie را در fetch نمی‌فرستد → شکست auth یا وسوسهٔ `None;Secure` (بازکردن CSRF). **تصمیم topology بخشی از همین policy است.**
3. **بدون `__Host-`:** پیش‌نیاز Secure؛ فایده: مصونیت از تزریق cookie توسط subdomain. تا HTTPS/Secure نباشد ممکن نیست.
4. **Max-Age و DB هم‌ارز:** خوب؛ divergence ندارد. clear cookie همیشه در همهٔ مسیرهای logout/error انجام می‌شود (`server.js:499`, `503`).
5. **بدون `Priority`/`Partitioned`:** ضرورتی در baseline ندارد؛ در صورت تخصیص cross-site در آینده، `Partitioned` (CHIPS) گزینهٔ جداگانه است — پیشنهادی.

## ۳. Policy پیشنهادی (به تفکیک تصمیم)

### ۳.۱ پیش‌شرطهای الزامی پیش از production (پیشنهادی — نیازمند CTO)

1. HTTPS اجباری؛ `Secure` در **set و clear** فعال شود؛ assert تستی اضافه شود.
2. topology **same-site** الزامی شود (`app` و `api` روی یک registrable domain با scheme یکسان)؛ اگر روزی cross-site لازم شد، تصمیم جدا با threat-model جدید (نفرت‌برانگیزترین گزینه: `SameSite=None; Secure` + CORS دقیق origin + CSRF token اجباری).
3. `HttpOnly` و `Path=/` و بدون `Domain` حفظ شوند (پیش‌نیاز `__Host-`).

### ۳.۲ گزینه‌های D-08 (تاریخچه — پیش از FP-007.3)

> **FP-007.3:** گزینهٔ E نقش‌محور تصویب شد؛ مقادیر مشتری/کارمند/Super Admin/ادمین-idle ثبت و فرانچایز + absolute ادمین باز است (`FP007_CTO_DECISIONS.md` §۲.۱). جدول زیر به‌عنوان تاریخچه حفظ می‌شود.

| گزینه | عمر cookie/نشست | پیامد |
|---|---|---|
| A — parity فعلی | مطلق ۱۲ ساعت (`server.js:14`) | کمترین تغییر؛ پنجرهٔ طولانی سرقت |
| B — سند امنیت (مشتری) | 60m idle + 7d absolute | نیاز به idle enforcement (A5 ممیزی) |
| C — سند امنیت (کارمند) | 20m idle + 8h absolute | مخصوص staff آینده |
| D — سند امنیت (Super Admin) | 15m idle + 4h absolute | سخت‌گیرانه‌ترین |
| E — ترکیب/عدد جدید | پیشنهاد Product Owner | بازبینی پس از دادهٔ واقعی |

نکته: idle در همهٔ گزینه‌ها جز A نیازمند به‌روزرسانی throttled `lastSeenAt` است (ستون موجود، بدون migration — `schema.prisma:93`) و load test.

### ۳.۳ گزینه‌های rename (پیشنهادی؛ مشروط به Secure + تصمیم D-08)

- `fp_session` حفظ شود (پیش‌فرض parity) یا
- `__Host-fp_session` پس از HTTPS/Secure — بدون Domain، `Path=/`، `Secure`؛ نام در DB نیست پس migration لازم ندارد؛ اثر: dual-cookie در دورهٔ گذار و رفتار logout قدیمی باید پوشش تست داشته باشد.

### ۳.۴ تصمیم‌های صریحاً مصوبِ موجود (دست نمی‌خورند)

HttpOnly دائمی؛ host-only بودن؛ برابری Max-Age با `expiresAt`؛ پاک‌سازی با `Max-Age=0` در همهٔ مسیرها؛ حفظ نام در legacy تا D-08. (کنترل انسجام FP-007.1: ارجاع‌های parity به `FP004_CTO_REVIEW_RESOLUTION.md:96` و `FP004_AUTH_API_CONTRACT.md:62`، و بی‌اثری `Secure` در HTTP طبق `FP004_SECURITY_DECISIONS.md:25` — بدون تعارض بازبینی شد.)

## ۴. اثر تغییرات

- **Backend:** فعال‌سازی `Secure` در production path، (اختیاری) rename، idle check در hook (**E مصوب — FP-007.3**) — همه پس از مجوز CTO.
- **Frontend:** بدون نیاز به خواندن cookie (HttpOnly)؛ در صورت rename، هیچ تغییری جز رفتار logout قدیمی لازم ندارد — **هر تغییر FE فقط با بررسی و تأیید.**
- **DB:** بدون migration در هر دو گزینهٔ نام.

## ۵. معیارهای پذیرش (طراحی‌شده؛ اجرا نشده)

SES-04: attributeهای کامل (HttpOnly, Lax/…, Path=/, بدون Domain, Max-Age=43200) و `Secure` در production-sim. SES-05: clear با همان attributeها و `Max-Age=0`. SES-08: انقضای cookie و DB هم‌زمان. SES-14: topology same-site یا رفتار تصویب‌شدهٔ cross-site. SES-06/07: absolute/idle طبق E مصوب (FP-007.3) — اجرا مشروط مجوز.

## ۶. وضعیت

**سطح محصول:** D-08 تصویب شد (FP-007.3 — E نقش‌محور). **سطح اجرا:** policy بالا همچنان پیشنهادی است؛ اعمال attributes نیازمند **شرط CTO** و مجوز اجرایی جداگانه است (تغییر Cookie ممنوع تا مجوز). Planning؛ Execution: NOT AUTHORIZED.
