# FP-004.1 / FP-005 — ثبت بازبینی CTO و تصمیم محصولی D-04

**پروژه:** FRANCHISE PLUS  
**وضعیت مأموریت:** **Planning — منتظر دستور بعدی CTO**  
**تاریخ ثبت‌شده برای بازبینی:** ۲۰۲۶-۱۲-۰۲ (طبق تاریخ اعلام‌شده و ساعت runtime در `Asia/Tehran`; اختلاف منابع زمانی در §۲ مستند است.)  
**مبنای وضعیت‌ها:** فهرست CTO در FP-004.1؛ D-04 بعداً با تصمیم Option C مالک محصول در FP-005 به‌روز شد. نام/سمت امضاکنندهٔ محصول و timestamp امضا در پیام ارائه نشده و حدس زده نمی‌شود.  
**مرجع وضعیت جاری:** این سند بر ماتریس اولیهٔ FP-004 تقدم دارد. «تأیید مشروط» به‌هیچ‌وجه تأیید نهایی یا مجوز اجرا نیست.

> FP-004.1 و پیگیری طراحی FP-005 فقط اسناد را ثبت/اصلاح می‌کنند. هیچ source code، package، API، Frontend، schema یا migration تغییر نمی‌کند؛ هیچ test suite/build/migration اجرا نمی‌شود؛ هیچ Redis، Secret Manager، CI، hosting یا سرویس پولی خریداری/فعال نمی‌شود؛ commit، push و deploy انجام نمی‌شود. معیارهای تست FP-005 فقط test plan هستند. گیت FP-003 پابرجاست: اجرای مهاجرت تا تأیید کتبی جداگانهٔ CTO ممنوع است.

## ۱. وضعیت دقیق ۱۵ تصمیم CTO

| شناسه | وضعیت CTO / تصمیم مالک محصول | دسته‌بندی پرونده | محدوده و اقدام بعدی |
|---|---|---|---|
| D-01 | **تأیید مشروط** | مشروط؛ نهایی نیست | شرط‌های دقیق CTO در ورودی نیامده است. مسیر legacy حفظ شود؛ پیش از Freeze مسیر v1، نقش‌های public/DB، status، envelope و OpenAPI باید روشن شوند. |
| D-02 | **نیازمند اصلاح** | باز؛ Freeze ممنوع | تاریخ/وضعیت مرجع API، قرارداد v1 و هم‌خوانی با Security/Architecture اصلاح و دوباره برای CTO ارائه شود. |
| D-03 | **تأیید** | تأییدشده | پنج مسیر legacy حفظ شوند؛ راه حذف/deprecation فقط با مهلت اعلام‌شده، telemetry و پذیرش مجدد اجرا شود. این تأیید مجوز حذف فوری هیچ route نیست. |
| D-04 | **در FP-004 باز بود؛ در FP-005 Option C به‌تصمیم مالک محصول مصوب شد** | تصمیم محصول ثبت‌شده؛ بسته در سطح تصمیم، نه اجرا | Registration و Login جدا؛ مراحل کاربر جدید/قدیمی و کنترل‌های محصول در §۷ و `FP005_REGISTRATION_FLOW_DESIGN.md`. قرارداد/API/schema، role mapping و مجوز پیاده‌سازی هنوز گیت جدا دارند. |
| D-05 | **تأیید** | تأییدشده | تصمیم فنی permission catalog ثابت/typed و deny-by-default در برش آغازین ثبت است؛ تصمیم برای جدول permission پویا یا مهاجرت schema صادر نشده است. |
| D-06 | **تأیید** | تأییدشده | برای v1: منبع ناموجود/خارج از دامنهٔ دید = 404؛ منبع قابل مشاهده با اقدام ممنوع = 403. رفتار legacy تا migration contract حفظ شود. |
| D-07 | **در FP-006.2 تصمیم مالک محصول ثبت شد** | تصمیم محصول ثبت‌شده؛ اجرا نیازمند مجوز جداگانهٔ CTO | پیشنهاد اصلاح‌شدهٔ CTO در `FP006_CTO_REVIEW_RESOLUTION.md` تأیید شد: TTL=180s، ۵ خطا/challenge با شمارش اتمیک PostgreSQL، cooldown=60s، حداکثر ۳ resend، flow=۱۵m غیرقابل‌تمدید، request 5/20/5 در ۶۰min و verify 30/10m و 10/15m؛ قفل سراسری phone+purpose رد شد. شرط بازبینی پس از اتصال SMS واقعی در همان سند (FP-006.2 §۱۱.۳) ثبت است. جزئیات: `FP006_CTO_REVIEW_RESOLUTION.md`. |
| D-08 | **تأیید مشروط → تصمیم محصول ثبت شد (FP-007.3)** | سطح محصول: **Option E نقش‌محور** تصویب (رکورد: `FP007_CTO_DECISIONS.md` §۲.۱؛ باز: فرانچایز، absolute ادمین)؛ شرط/اجرا: CTO | شرط دقیق CTO اعلام نشده؛ مالک محصول باید طول نشست/idle، تجربهٔ ورود مجدد و پیامد تجاری را انتخاب کند. گزینه‌ها پایین آمده‌اند؛ هیچ policy نهایی انتخاب نشده است. **(تاریخچه — FP-004.) به‌روزرسانی FP-007.3:** PO گزینهٔ E را با مقادیر نقش‌محور و Remember Me غیرفعال در V1 تصویب کرد؛ پیاده‌سازی نیازمند مجوز مستقل CTO. |
| D-09 | **تأیید مشروط** | مشروط؛ نهایی نیست | شرط دقیق CTO اعلام نشده؛ مدل CSRF باید با cookie/session واقعی، کلید مستقل و چرخهٔ rotation/کلاینت منطبق شود؛ بخش ۶ طرح پیشنهادیِ غیرنهایی را ثبت می‌کند. |
| D-10 | **تأیید معماری؛ بدون مجوز خرید** | فقط معماری تأیید شده | استفاده از rate-limit store مشترک/Redis به‌عنوان معماری تأیید است؛ خرید، ایجاد حساب، فعال‌سازی سرویس، پلن، کلید یا تعهد هزینه **مجوز ندارد**. گزینه و cost drivers فقط ثبت می‌شوند. |
| D-11 | **تأیید** | تأییدشده | سیاست فنی HMAC secret مشترک برای OTP و rotation با current/previous key پذیرفته شده است؛ این تأیید، خرید Secret Manager/KMS یا نشر secret را مجاز نمی‌کند. |
| D-12 | **تأیید نشده** | باز؛ هیچ نسخه‌ای pin نشده | ماتریس پیشنهادی قبلی مصوب نیست. بسته‌های Nest/CLI/Adapter، نسخهٔ TypeScript/Node و کل runtime نهایی نشده و هیچ dependency نصب/به‌روزرسانی نمی‌شود. |
| D-13 | **تأیید** | تأییدشده | layout پیشنهادی `api/src` کنار Next root و نگه‌داشتن Prisma در مسیر فعلی ثبت شده است؛ جابه‌جایی repo/workspaces خارج از این تصویب است. |
| D-14 | **تأیید مشروط** | مشروط؛ نهایی نیست | شرط دقیق CTO اعلام نشده؛ معیار code rollback، restore روی clone، RPO/RTO، evidence و آزمون نوشتن/بازگشت باید پیش از cutover امضا و تمرین شود. |
| D-15 | **تأیید مشروط** | مشروط؛ نهایی نیست | شرط دقیق CTO اعلام نشده؛ OpenAPI/CI gate، منبع contract، peer dependencies، provider و هزینه باید روشن شوند. هیچ CI provider یا workflow خرید/فعال/اجرا نشده است. |

### ۱.۱ دسته‌بندی نهایی برای خواندن وضعیت

- **تأیید بدون قید در فهرست CTO:** D-03، D-05، D-06، D-11 و D-13.
- **تأیید محدود به معماری و بدون اختیار هزینه/خرید:** D-10.
- **تأیید مشروط و غیرنهایی:** D-01، D-08، D-09، D-14 و D-15. چون متن شرط‌های CTO در ورودی نیست، شرطی به ایشان نسبت داده نشده است؛ معیارهای پایین «پیشنهاد برای بستن شرط» هستند، نه شروط نقل‌شده از CTO.
- **تصمیم محصول ثبت‌شده:** D-04 — Option C (جریان ثبت‌نام و ورود جداگانه) در FP-005؛ D-07 — سیاست اصلاح‌شدهٔ OTP در FP-006.2 (مقادیر مصوب و رد قفل سراسری phone+purpose در `FP006_CTO_REVIEW_RESOLUTION.md`؛ اجرا مجوز جداگانهٔ CTO می‌خواهد).
- **باز/نیازمند اصلاح یا تصمیم:** D-02 و D-12؛ D-04 و D-07 دیگر در انتظار انتخاب محصول نیستند، اما جزئیات فنی/اجرایی آن‌ها هنوز تأیید/مجوز جدا می‌خواهد.

## ۲. chronology و منشأ تاریخ‌ها — بدون بازنویسی تاریخ یا Git history

در این پرونده تاریخ‌ها بر اساس منشأشان جدا نگه داشته می‌شوند. تاریخ سند، تاریخ ثبت‌شده در Git، و ساعت اجرای فعلی یک چیز نیستند؛ هیچ commit، header یا تاریخ قبلی بازنویسی نشده است.

1. **تاریخ ادعاشده در اسناد قبلی FP-004:** `FP004_ARCHITECTURE_DECISIONS.md` و `FP004_INFRASTRUCTURE_REVIEW.md` تاریخ بررسی `2026-11-21` را درج می‌کنند؛ `FP004_AUTH_API_CONTRACT.md` نیز همین تاریخ را به‌عنوان مرجع review ذکر می‌کند. این اسناد در worktree حاضر untracked هستند (`git status` با `??` نشانشان می‌دهد)، پس برای آن‌ها commit/author timestamp قابل استخراج نیست. بنابراین `2026-11-21` را به‌عنوان تاریخ درج‌شده/ادعاشده در نسخه‌های قبلی حفظ می‌کنیم، اما آن را بدون شاهد مستقل، timestamp قطعیِ snapshot یا رویداد بازبینی نمی‌دانیم. تاریخ‌های این اسناد تغییر نکرده‌اند.
2. **Header API Spec:** `docs/API_SPECIFICATION.md` نسخهٔ `0.1` و تاریخ `2026-11-25` را درج می‌کند و وضعیتش را draft می‌داند. فایل tracked است و در بررسی فعلی diff محلی ندارد.
3. **Commit آخر مسیر API Spec طبق Git:** `9c69ff358dd6034ce0f7f2e27c6dcb6affb53045`؛ author date و committer date هر دو `2026-11-25T03:11:34+03:30`. Subject: `docs: index with provenance; mark API spec verification after failed producer run`.
4. **HEAD طبق Git:** `87608295f408e29c341665820db9f7be623e3a60`؛ author date و committer date هر دو `2026-11-26T16:11:29+03:30`. Subject: `merge: audited auth slice with logout and role bootstrap (verified 11/11 on PostgreSQL 17)`.
5. **تاریخ ثبت این بازبینی:** درخواست جاری `2026-12-02` را برای این پرونده تعیین می‌کند؛ ساعت runtime هنگام بررسی نیز `2026-12-02T14:11:33+03:30` را در `Asia/Tehran` گزارش کرد. این تاریخ، timestamp یک commit نیست. نسبت به تاریخ ثبت‌شدهٔ این پرونده، commit API Spec در ۲۵ نوامبر و HEAD در ۲۶ نوامبر پیش از بازبینی فعلی‌اند؛ نسبت به تاریخ `2026-11-21` درج‌شده در اسناد قبلی، پس از آن‌اند.
6. **تعارض ساعت‌ها/منابع:** زمینهٔ زمانی مکالمه تاریخ `2026-11-21` را اعلام می‌کند، در حالی که ساعت runtime و تاریخ بازبینیِ تعیین‌شده برای این پرونده `2026-12-02` را نشان می‌دهند. این اختلاف پنهان یا با تغییر دستی تاریخ‌ها حل نمی‌شود؛ این سند هر دو را با منشأشان ثبت می‌کند. به همین دلیل، تاریخ `2026-11-21` در اسناد قبلی نه به‌عنوان Git snapshot قطعی معرفی می‌شود و نه تاریخ‌های Git نسبت به تاریخ ثبت‌شدهٔ `2026-12-02` «آینده» توصیف می‌شوند.
7. **Baseline API Spec:** بخشی از API Spec می‌گوید هیچ API/DB/session در مخزن نیست؛ این ادعا با working tree بررسی‌شده ناسازگار است: Backend محلی پنج route legacy دارد و Prisma schema/migrations موجودند. عبارت را فقط می‌توان به «هیچ‌یک از routeهای v1 آن سند پیاده نشده» محدود کرد؛ ادعای «هیچ API موجود نیست» قابل اتکا نیست.
8. **تاریخ‌های FP-006.2/FP-006.3 (تفکیک‌شده، بدون حدس):** تاریخ as-of رکورد FP-006 همچنان `2026-11-21` است (درج‌شده/ادعاشده؛ بدون شاهد مستقل — بند ۱) و از تاریخ ثبت رکورد مستنداتی `2026-12-02` کاملاً جدا نگه داشته می‌شود. تاریخ ثبت رکورد مستنداتی FP-006.2 با شواهد filesystem برابر `2026-12-02` است (mtime سه سند FP-006/FP-004 در این تاریخ UTC؛ ساعت runtime ممیزی FP-006.3 نیز `2026-12-02T11:38Z` / `15:08+03:30 Asia/Tehran` بود) — این شواهد نوشتنِ سند را نشان می‌دهد، نه لحظهٔ تصمیم؛ **تاریخ واقعی تصمیم Product Owner بدون شاهد مستقل ادعا نمی‌شود.** تاریخ Git برای این سه سند وجود ندارد: همگی untracked و هرگز commit نشده‌اند (`git log --all` برای مسیرها خالی)؛ HEAD همان `8760829` در `2026-11-26T16:11:29+03:30` (بند ۴). جزئیات: `FP006_CTO_REVIEW_RESOLUTION.md` §۱۱.۰. هیچ تاریخی تغییر یا backdate نشده است.

**تصمیم ثبت‌شده در این پرونده:** Header و تاریخ API Spec، تاریخ‌های اسناد قبلی و Git history تغییر یا backdate نمی‌شوند. API Spec به‌تنهایی تصمیم مصوب/قرارداد Frozen محسوب نمی‌شود. برای بستن D-02، CTO/مالک باید تاریخ مؤثر، نویسنده/مرجع و وضعیت تأیید API Spec را تأیید کنند؛ سپس baseline توصیف‌شده در خود سند با مخزن فعلی اصلاح شود. تا آن زمان، API Spec یک ورودی طراحی draft است و کد فعلی منبع حقیقت مسیرهای legacy است.

## ۳. قرارداد API v1 — قاعدهٔ هم‌راستاسازی برای اصلاح D-02

### ۳.۱ بخش‌هایی که باید با قراردادهای موجود یکسان باشند

| موضوع | قرارداد مشترک پیشنهادی برای v1 | منبع/وضعیت |
|---|---|---|
| Base path و field names | `/api/v1`، JSON، `lower_snake_case` | API Spec draft؛ تا اصلاح D-02 مرجع نهایی نیست |
| پاسخ موفق | `{ "data": ... }`; `meta` فقط در صورت نیاز فهرست | API Spec §۲؛ legacy پاسخ مستقیم می‌ماند |
| پاسخ خطا | `{ "error": { "code", "message", "fields?", "request_id" } }`; پیام فارسی، code پایدار انگلیسی | API Spec §۲؛ shape `fields[]` مطابق نمونهٔ همان سند |
| Request ID | `X-Request-Id` در پاسخ؛ همان مقدار در `error.request_id`; در پاسخ 204 نیز header حفظ شود | API Spec §۲؛ پاسخ‌های v1 باید تست شوند |
| دادهٔ حساس | Auth/session: `Cache-Control: no-store`; token/OTP خام یا phone کامل در log/body برنگردد | Security doc و قرارداد Auth؛ legacy behavior تغییر ناگهانی نکند |
| CSRF | writeهای احرازشده: `X-CSRF-Token` و `Origin` مجاز؛ خطای نامعتبر `403 forbidden`; GET بی‌اثر | API Spec §۲.۷ و Security doc؛ پیاده‌سازی نهایی مشروط به D-09 |
| 403/404 | منبع خارج از دامنه یا ناموجود `404 not_found`; منبع قابل مشاهده ولی action ممنوع `403` | D-06 تأیید CTO؛ فقط قرارداد v1، نه تغییر ناگهانی legacy |
| Auth endpointهای مستند | `POST /auth/otp/request` 202؛ `POST /auth/otp/verify` 200؛ `GET /auth/session` 200؛ `POST /auth/logout` 204 | API Spec draft؛ statusهای v1 فقط پس از اصلاح/Freeze D-02 |
| Registration | `POST /auth/register` در API Spec draft است؛ auto-create فعلی با آن یکسان نیست. Draft فعلی برای phone موجود امکان افزودن/بررسی role را می‌گوید | D-04: Option C مصوب، اما بند افزودن role به حساب موجود با تصمیم ناسازگار است و باید در D-02 اصلاح شود؛ route/DTO/status/DB هنوز Frozen نیست |
| Active-role | مسیر `/auth/active-role` در API Spec فعلی وجود ندارد | D-01 مشروط؛ مسیر/DTO/status باید در OpenAPI و قرارداد اصلاح‌شده درج شود؛ تا آن زمان فقط مسیر legacy معتبر است |
| Error catalog | `otp_locked`, `challenge_state_changed`, `role_already_active` در catalog فعلی API Spec نیامده‌اند | D-02 نیازمند اصلاح؛ یا صریحاً به catalog افزوده شوند یا پس از تصویب به کد موجود map شوند؛ هیچ mapping بی‌صدا/حدسی پذیرفته نیست |

### ۳.۲ اصلاح لازم در سند قرارداد Auth قبلی

`FP004_AUTH_API_CONTRACT.md` محتوای پیشنهادی دارد، اما status آن اکنون **Freeze نشده** است. برای هم‌راستایی:

- envelope، snake_case، `X-Request-Id`، statusهای استاندارد v1، CSRF و سیاست 403/404 مطابق جدول ۳.۱ نگه داشته شوند.
- هر status/error اضافیِ Auth که در API Spec نیست (به‌ویژه `otp_locked`, `challenge_state_changed`, `role_already_active`) به‌عنوان **تغییر لازم در D-02** علامت بخورد؛ تا ثبت در catalog یا تصویب mapping قرارداد نهایی نیست.
- پاسخ `active-role` و mapping کد نقش public↔DB با D-01/D-05 هم‌راستا و در OpenAPI نوشته شود؛ مسیر پیشنهادی به‌تنهایی موجود/مصوب نیست.
- اعداد OTP در نمونهٔ قبلی (`expires_in: 120`, `resend_after: 60`) و lifetime پیشنهادی نشست فقط مثال/گزینه‌اند؛ D-08 آن‌ها را به policy نهایی تبدیل نکرده است و D-07 نیز این اعداد نمونه را مصوب نکرده است (policy مصوب D-07 در FP-006.2: TTL=180s، cooldown=60s — اما این مقادیر هنوز در کد اعمال نشده‌اند).
- رفتار هدف `/auth/register` طبق Option C مصوب D-04 است: ثبت‌نام مستقل، انتخاب یکی از دو نقش مجاز، دادهٔ اولیهٔ متناسب با نقش، ثبت Terms و زمان پذیرش، و ایجاد حساب/پرونده فقط پس از OTP موفق. Login فقط حساب و نقش‌های موجود را بازیابی می‌کند؛ جزئیات wire contract و schema در D-02/FP-005 باز می‌ماند.

## ۴. حفظ دقیق پنج مسیر legacy

D-03 تأیید شده است. در یک مهاجرت اجراییِ جداگانه، «حفظ مسیر» یعنی حفظ روش، path، request/response wire contract، status و cookie برای client فعلی؛ نه redirect، نه حذف، نه تغییر مستقیم کلاینت. هر دو route group باید به use case/serviceهای واحد وصل شوند، بدون دو نسخهٔ business logic.

| مسیر فعلی | ورودی legacy | موفقیت legacy که باید حفظ شود | رفتار خطا/کوکی که باید characterize شود |
|---|---|---|---|
| `POST /api/auth/request-otp` | `{mobileE164, purpose?}`؛ `LOGIN` پیش‌فرض؛ نرمال‌سازی شمارهٔ ایران | `201`; direct camelCase `{challengeId, expiresAt, delivery}`؛ `devOtp` فقط در development با `DEV_OTP=1` | `Retry-After` در 429؛ input/purpose/provider failure و status/messageهای فعلی در golden test ثبت شوند؛ `devOtp` هرگز production یا v1 نیست |
| `POST /api/auth/verify-otp` | `{challengeId, code}`؛ کد ۶ رقمی ASCII | `200`; direct `{authenticated:true,userId}`؛ `Set-Cookie: fp_session=...` | legacy codeهای فعلی از جمله 400/401/403/409/410/423/503 و متن رشته‌ای `{error:string}` حفظ؛ TTL واقعی جاری 300s و 5 تلاش — D-07 در FP-006.2 در سطح محصول بسته شد (هدف 180s) ولی تا مجوز اجرای CTO در کد اعمال نشده است |
| `GET /api/me` | کوکی `fp_session` | `200`; direct `{user, roles:[{code,titleFa}], activeRole}` | نشست نامعتبر/غایب 401؛ casing/سطح فیلدها برای client فعلی عوض نشود |
| `POST /api/me/active-role` | `{roleCode}` | `200`; direct `{activeRole:{code,titleFa}}` | 401/403/409 و audit behavior جاری در test ثبت شود؛ endpoint canonical v1 هنوز مشروط D-01 است |
| `POST /api/auth/logout` | cookie/session جاری | `200`; direct `{loggedOut:true}` و clear cookie | نشست غایب/نامعتبر 401؛ شکست Audit 503؛ clear cookie و attributes دقیق فعلی golden-test شوند |

**الگوی adapter پیشنهادی، نه پیاده‌سازی‌شده:** `LegacyAuthController`، DTOهای legacy و response mapper فقط protocol translation کنند؛ سپس همان `Auth/Otp/Session/Role/Audit` application services و همان PostgreSQL session را صدا بزنند که controller v1 به آن متصل است. Controller legacy حق ندارد ruleهای OTP/role/session را کپی کند. برای هر پنج path، هیچ 301/302/307، alias proxy به سرویس جدا، status/body rewrite یا حذف endpoint انجام نشود.

**Cookie/session:** در parity اولیه همان cookie نام `fp_session` و همان رکوردهای DB؛ نام جدید یا dual-cookie تا بسته‌شدن D-08 ممنوع از پیش‌فرض‌گرفتن است. v1 و legacy باید session store مشترک داشته باشند؛ logout از هرکدام همان نشست را revoke کند.

**CSRF و سازگاری:** `lib/api.ts` فعلی `X-CSRF-Token` نمی‌فرستد. چون D-09 مشروط است، اجباری‌کردن header روی legacy بدون rollout کلاینت، route را می‌شکند؛ در عین حال حذف کنترل CSRF از production نیز مجاز فرض نمی‌شود. تا تصمیم و client transition ثبت نشده، cutover production مانع دارد. در مدت deprecation، legacy read/write behavior، کنترل Origin، cookie و هر security transition باید در یک برنامهٔ نسخه‌دار و golden-test پوشش داده شود.

**Decommission:** پس از آماده‌شدن کلاینت v1، هدرهای `Deprecation`/`Sunset` و اطلاع حداقل ۹۰ روزه؛ نگهداشت تا مصرف اندازه‌گیری‌شده به حد توافق برسد. نبود telemetry به معنای «مصرف صفر» نیست؛ در آن حالت حذف route ممنوع. این رویه بخشی از D-03 تأییدشده است، نه مجوز حذف در FP-004.1.

## ۵. بررسی جداگانهٔ سازگاری Nest CLI، Core، Fastify Adapter و TypeScript

نسخه‌های پیشنهادی قبلی D-12 **تأیید نشده‌اند**. بررسی زیر شواهد سازگاری است، نه pin نهایی و نه مجوز نصب.

| جزء | واقعیت رسمی/ماتریس بررسی‌شده | وضعیت مخزن و اثر |
|---|---|---|
| Nest CLI و Schematics | Nest 12 migration guide حداقل CLI `nest new/generate/upgrade` را از runtime اپ جدا می‌کند: Node `22.22.3+`، یا `24.15+`، یا `26+`. `@nestjs/schematics` v12 به TypeScript 6 peer نیاز دارد. CLI/schematics نسخهٔ نصب‌شده نیستند. | اگر CLI و schematics در همین root نصب شوند، با TypeScript فعلی `5.9.3` تعارض peer محتمل/اعلام‌شده است. استفاده از Node `22.12` فقط نیاز runtime اپ را برآورده می‌کند، نه generators. هیچ CLI/package نصب نشده است. |
| Nest Core | `@nestjs/core@12.6.0` manifest در tag رسمی `type: module`, `engines.node >=20`, peer `@nestjs/common ^12`, `rxjs ^7.1.0` و `reflect-metadata ^0.1.12 \|\| ^0.2.0` نشان می‌دهد. Nest v12 FAQ برای اجرای اپ حداقل Node `20.19+` یا `22.12+` و RxJS `7.1+` می‌گوید؛ Node package engine به‌تنهایی حد عملی را تعیین نمی‌کند. | `@nestjs/core/common`, `rxjs`, `reflect-metadata` در lock فعلی نیستند. ESM/CJS، test runner و Node module resolution باید در API toolchain جدا بررسی شوند. |
| Fastify Adapter | `@nestjs/platform-fastify@12.6.0` manifest وابستگی مستقیم `fastify: 5.12.8` دارد و peerهای `@nestjs/common ^12.0.0`, `@nestjs/core ^12.0.0`, `rxjs ^7.1.0`; pluginهای multipart/static اختیاری‌اند و peer range مستقل دارند. | Fastify محلی `5.12.8` با نسخهٔ مستقیم اعلام‌شده در این manifest منطبق است؛ این انطباق به‌تنهایی آزمون runtime، cookie plugin، CORS، DI یا application compatibility نیست. Cookie plugin در lock فعلی Nest-related نصب نشده و نسخهٔ آن باید جدا qualify شود. |
| TypeScript برنامه | Nest Core/Common manifests برای TypeScript نسخهٔ peer مستقلی در این metadata فهرست نمی‌کنند؛ TypeScript در برنامه build-time است. Schematics v12 به TS6 peer نیاز دارد. | root روی `5.9.3`، `moduleResolution: bundler` برای Next است و `@types/node` روی `26.6.7` در حالی‌که runtime candidate قبلی Node22 بود. Build شدن Nest application با TS5.9 را نمی‌توان از metadata نتیجه گرفت؛ باید جداگانه compile/test شود. ارتقای root به TS6 بدون آزمون Next 15.5.29 مجاز نیست. |
| Node/Prisma/Fastify | Nest v12 app: `20.19+` یا `22.12+`; Prisma v6 در upgrade guide برای Node22 حداقل `22.11+`; Fastify 5 حداقل Node20. | تقاطع حداقل runtime این سه، Node22.12+ است؛ ولی خط Node22 طبق schedule در `2027-04-30` EOL می‌شود. Node20 در `2026-04-30` EOL شده. Node24/26 را نباید بدون qualification Nest/Prisma/host، سازگار اعلام کرد. برای اجرای CLI، حد بالاتر جدول بالا اعمال می‌شود. |

**نتیجهٔ D-12:** نسخهٔ قبلی Nest `12.6.0` + Fastify `5.12.8` + Prisma `6.19.3` + PG `17.12` + Node `22.12+` + TS `5.9.3` فقط یک candidate اولیه بود؛ CTO آن را **تأیید نکرده** است. قبل از بازگرداندن ماتریس برای approval باید انتخاب runtime با runway مناسب، CLI strategy، TypeScript isolation، peer ranges دقیق `@nestjs/config`/Swagger/testing و `@types/node` روشن شود. Prisma 7 upgrade با Auth port ترکیب نشود. هیچ package یا lockfile در این مرحله تغییر نمی‌کند.

## ۶. CSRF و چرخش کلید با مدل واقعی Session

### ۶.۱ شواهد ذخیره‌سازی فعلی

- `Session` شامل `tokenHash` یکتای `char(64)`, `activeRoleId`, `lastSeenAt`, `expiresAt`, `revokedAt` و فیلدهای audit محیطی است؛ ستون `csrfTokenHash` یا CSRF token version وجود ندارد.
- سرور یک session token تصادفی ۳۲‌بایتی می‌سازد و raw value را فقط در cookie `fp_session` می‌فرستد؛ در PostgreSQL فقط `SHA-256(rawToken)` به‌عنوان `tokenHash` ذخیره می‌شود. هر درخواست raw cookie را برای lookup hash می‌کند.
- TTL فعلی absolute برابر ۱۲ ساعت است. Middleware جاری `lastSeenAt` را در هر request به‌روز نمی‌کند؛ logout آن را update می‌کند. پس idle timeout پیشنهادی با وجود ستون، هنوز implementation/DB-write policy ندارد.
- `OtpChallenge.codeHash`، HMAC-SHA-256 با ستون `char(64)` است؛ در challenge هیچ `pepper_key_id` ذخیره نمی‌شود. اگر secret به‌صراحت تزریق نشود، کد محلی برای هر process `randomBytes(32)` می‌سازد؛ این default برای multi-instance تولیدی پذیرفتنی نیست.

### ۶.۲ CSRF — مسیر پیشنهادی مشروط D-09

پیشنهاد قبلی به‌صورت دقیق، token را از **raw session cookie دریافتی در همان request** و یک CSRF HMAC key مستقل می‌سازد:

```text
csrf_token = base64url(HMAC-SHA-256(CSRF_HMAC_KEY, "csrf:v1\n" + raw_fp_session_cookie))
```

- ابتدا raw cookie به `SHA-256` تبدیل و session فعال با `Session.tokenHash` پیدا/اعتبارسنجی شود؛ سپس token CSRF با کلید مستقل محاسبه/مقایسه شود.
- **CSRF token را از مقدار DB یعنی `Session.tokenHash` مشتق نکنید** و raw session token را در DB/JSON/log ذخیره نکنید. Hash دیتابیس یک digest lookup است، نه raw cookie و نه CSRF secret.
- `CSRF_HMAC_KEY` از `OTP_HMAC_KEY` و از هر `SESSION_SECRET` احتمالی مجزا باشد. Session token فعلی JWT/HMAC امضاشده نیست؛ صرفاً secret تصادفی است که DB hash آن را نگه می‌دارد.
- در صورت پذیرش این روش، token پس از OTP verify و از `GET /auth/session` به client داده می‌شود؛ کلاینت فقط در memory نگه می‌دارد و در `X-CSRF-Token` می‌فرستد. هر write احرازشده همچنین exact Origin/JSON policy را رعایت می‌کند. این طراحی stateless در DB است و به migration نیاز ندارد؛ هنوز به دلیل D-09 مشروط تصویب نهایی/اجرا نشده است.
- چرخش CSRF key: current و حداکثر previous را به‌صورت constant-time verify کنید. ترتیب rollout امن: (۱) همهٔ instanceها ابتدا با قابلیت verify دوکلیدی deploy شوند، generation همچنان با K1؛ (۲) K2 روی همهٔ instanceها به‌عنوان accepted secondary بارگذاری و sync تأیید شود؛ (۳) سپس current=K2 و previous=K1 شود؛ (۴) پس از overlap مصوب، previous حذف شود. Instanceهایی که کلید همدیگر را نمی‌پذیرند هم‌زمان مخلوط نشوند.
- مدت overlap باید با D-08 session policy و client refresh behavior سازگار شود، پس اکنون عددی تعیین نمی‌شود. پس از حذف previous، صفحهٔ دارای token قدیمی `GET /auth/session` را برای token تازه فراخوانی کند؛ اگر client recovery تعریف نشده باشد، آن write 403 می‌گیرد. Emergency retirement می‌تواند writeهای تب‌های باز را موقتاً متوقف کند، ولی session DB خودبه‌خود revoke نمی‌شود.
- جایگزین stateful: token تصادفی per-session و ذخیرهٔ hash در فیلد `csrfTokenHash`؛ قابل revoke/rotate مستقل، اما schema migration و transaction/read/write اضافه لازم دارد. CTO برای D-09 باید روش را روشن کند.
- OTP request/verify پیش از نشست header CSRF ندارند؛ ولی Origin/Fetch-Metadata، `Content-Type`, shared rate limits و anti-enumeration باید اعمال شوند. CSRF جای XSS defense نیست.

### ۶.۳ OTP HMAC key rotation — D-11 تأییدشده، بدون خرید سرویس

1. یک OTP HMAC key مشترک بین تمام processهای API، با تفکیک محیط local/test/staging/production؛ در production نبود/ضعف secret باید startup را fail کند و random-per-process default به‌کار نرود.
2. پیش از flip کلید، همهٔ replicaها باید نسخهٔ dual-key-capable داشته باشند و K2 را به‌عنوان accepted secondary بشناسند، درحالی‌که generation هنوز با K1 است. فقط پس از sync کل fleet، `CURRENT=K2` و `PREVIOUS=K1` شود؛ در verify digest candidate با هر دو key به‌صورت constant-time مقایسه شود.
3. چون DB برای challenge KID ندارد، هنگام rotate فقط یک PREVIOUS key نگه دارید؛ K1 پس از rollout همهٔ replicaها + حداکثر عمر challengeهای صادرشده با K1 + clock/deployment skew حذف شود. از instanceهای با current-key متفاوت و verify incompatibility جلوگیری کنید.
4. D-07 در FP-006.2 در سطح محصول بسته شد (هدف TTL=180s)، اما تا مجوز اجرای CTO و اعمال در کد، TTL جاری همچنان ۵ دقیقه است؛ گزینهٔ ۱۲۰ ثانیهٔ سند امنیت نیز مصوب نشده است. پس تا زمان اعمال واقعی policy جدید، overlap را بر مبنای **حداکثر TTL واقعی تنظیم‌شده، دست‌کم ۳۰۰ ثانیه، به‌علاوهٔ rollout/clock skew** محاسبه کنید؛ مقدار نهایی runbook را پس از اعمال D-07 ثبت کند.
5. در rotation اضطراری بدون PREVIOUS، challengeهای فعال با کلید قدیمی قابل اعتبارسنجی نیستند؛ آن‌ها را fail/reissue کنید و اثر UX را ثبت کنید. افزودن `pepper_key_id` به `OtpChallenge` migration می‌خواهد و در این طرح دوکلیدی لازم نیست.
6. Secret Manager انتخاب/خرید نشده است. D-11 فقط روش فنی را تأیید می‌کند؛ محل تزریق، مجوزها، هزینه و بازیابی key باید پس از انتخاب host/provider جدا تأیید شود.

## ۷. تصمیم محصول D-04/D-07 و گزینهٔ باز D-08

### D-04 — Option C: Registration و Login مستقل (مصوب مالک محصول در FP-005)

**وضعیت:** تصمیم محصولی D-04 بسته شد؛ این تصویب به‌تنهایی API contract را Freeze، schema/migration را تصویب، یا شروع پیاده‌سازی را مجاز نمی‌کند. API/field names، mapping role public↔DB، مدل consent/profile/KYC و مجوز اجرای تغییرات در `FP005_REGISTRATION_FLOW_DESIGN.md` به‌عنوان طراحی پیشنهادی ثبت شده‌اند.

| جریان مصوب | مراحل | نتیجهٔ مورد انتظار |
|---|---|---|
| کاربر جدید — Register مستقل | انتخاب Franchise Receiver یا Franchise Franchisor؛ تکمیل اطلاعات اولیهٔ متناسب با نقش؛ پذیرش Terms؛ تأیید شماره با OTP؛ ایجاد حساب/نقش/پروندهٔ اولیه فقط پس از OTP موفق | انتقال به تکمیل پروفایل و مراحل احراز هویت |
| کاربر قبلی — Login مستقل | واردکردن شماره؛ OTP؛ بازیابی حساب و roleهای موجود؛ استفاده از active role مجاز | ورود به پنل متناظر با active role؛ بدون ثبت‌نام مجدد یا ایجاد user/role تکراری |

**قیدهای محصولی لازم‌الاجرا در طراحی:** OTP فقط شماره را اثبات می‌کند، نه هویت قانونی؛ «شماره تأیید شد» هرگز برابر `identity verified` نیست. Terms با version و server-side timestamp قابل ممیزی باشد. نقش عمومی فقط از allowlist و policy مجاز grant شود؛ هیچ نقش ثبت‌نامی مجوز مستقیم ساخت/انتشار برند رسمی نیست. شمارهٔ موجود در Register هرگز user تکراری یا role اضافه ایجاد نکند؛ جریان فعلی OTP و پنج route legacy تا migration و پذیرش رسمی بدون تغییر حفظ شوند.

گزینه‌های A (auto-create پس از OTP) و B (ثبت‌نام بدون جداسازی کامل مسیر Login) انتخاب نشدند؛ Option C تصمیم نهایی مالک محصول برای رفتار کسب‌وکار است. مراحل UX، API/DB delta و acceptance criteria در سند FP-005 آمده‌اند.

### D-07 — OTP، resend و ضد سوءاستفاده

**وضعیت (FP-006.2):** تصمیم محصول ثبت شد — پیشنهاد اصلاح‌شدهٔ FP-006.1 تأیید شد و مقادیر مصوب (TTL=180s، ۵ خطا/challenge، cooldown=60s، ۳ resend، flow=۱۵m، request 5/20/5 در ۶۰min، verify 30/10m و 10/15m؛ رد قفل سراسری phone+purpose) در `FP006_CTO_REVIEW_RESOLUTION.md` §۱۱ ثبت است. جدول زیر تاریخچهٔ گزینه‌های پیش از تصمیم است؛ مقادیر مصوب FP-006.2 جایگزین انتخاب سادهٔ A/B/C شده‌اند. اجرا همچنان مجوز جداگانهٔ CTO می‌خواهد و شرط بازبینی پس از اتصال SMS واقعی باقی است.

| گزینه | عدد/رفتار | سود/هزینهٔ تجاری و امنیتی | محدودیت/پیامد |
|---|---|---|---|
| A — رفتار کد legacy | TTL=300s، حداکثر ۵ تلاش؛ UI cooldown=60s؛ request limiter درون process در پنجرهٔ 60s: phone=5، pair=5، IP=20 | اصطکاک ورود کمتر و نزدیک به رفتار فعلی؛ ولی limiter با restart/replica reset می‌شود. افزایش مجاز درخواست می‌تواند هزینهٔ پیامک و abuse را بالا ببرد | این limiter production/multi-instance safe نیست؛ در کد فعلی shared verify-per-IP limiter مشاهده نشد. برای cutover باید policy امن مشترک فراهم شود |
| B — گزینهٔ سند امنیت | TTL=120s، ۵ تلاش/challenge، resend=60s؛ request: 5/phone/hour، 20/IP/hour؛ verify: 30/IP/10min؛ response عمومی 202 | پنجرهٔ حدس و مصرف SMS کنترل‌پذیرتر؛ thresholdهای واضح‌تر برای بودجه و پایش | expiry کوتاه‌تر، lockout/retry و پیامک مجدد برای کاربران واقعی؛ باید رفتار شبکه، ساعات مصرف و درصد تحویل بررسی شود |
| C — سیاست جایگزین مالک | مالک محصول حدها را بر پایهٔ funnel، support و تعرفهٔ واقعی پیشنهاد می‌کند؛ امنیت/CTO حداقل قابل قبول و abuse cap را جدا review می‌کند | می‌تواند با بازار/کاربران و بودجه سازگار شود | عدد/قیمت/provider واقعی در مخزن موجود نیست؛ بدون quote، cost/volume forecast دقیق ممکن نیست |

در همهٔ گزینه‌ها شمارندهٔ phone/IP/challenge باید بین replicaها مشترک و atomic باشد؛ D-10 معماری Redis را پذیرفته ولی خرید/فعال‌سازی را مجاز نکرده است. در زمان FP-004، انتخاب گزینه، threshold، نرخ SMS، پیام UX، error/`Retry-After` و سقف هزینه **فقط با تصمیم مالک محصول** بسته می‌شد — **این تصمیم در FP-006.2 گرفته شد** (مقادیر نهایی: `FP006_CTO_REVIEW_RESOLUTION.md` §۱۱؛ گزینهٔ سادهٔ A/B/C جایگزین نشد، بلکه خط مبنای اصلاح‌شدهٔ CTO مصوب شد). عدد نمونهٔ 120s (و `resend_after: 60` در contract) در قرارداد/امنیت قبلی مصوب نبود و در FP-006.2 نیز TTL=120s مصوب نشد؛ مصوب: TTL=180s و cooldown=60s.

### D-08 — نشست و cookie

| گزینه | شرح فنی/امنیتی | اثر کاربر/کسب‌وکار | هزینه/وابستگی داده |
|---|---|---|---|
| A — parity فعلی | absolute 12h، cookie `fp_session`, `HttpOnly`, `SameSite=Lax`, `Path=/`; Secure فقط در production config (که اکنون برای API مجاز نیست) | ورود مجدد کمتر؛ در صورت سرقت cookie، پنجرهٔ استفاده حداکثر تا expiry/revoke بیشتر است | مدل `expiresAt` موجود؛ کمترین تغییر. idle timeout وجود ندارد |
| B — idle + absolute برای مشتری | گزینهٔ Security doc: 60m idle/7d absolute؛ کارکنان در آینده 20m/8h و Super Admin 15m/4h | پنجرهٔ idle-session سرقت‌شده کمتر؛ کاربران کم‌تکرار/کارهای طولانی ممکن است بیشتر دوباره احراز شوند و تبدیل/پشتیبانی تحت تأثیر قرار گیرد | `lastSeenAt` و `expiresAt` موجودند، ولی handler فعلی `lastSeenAt` را در هر request به‌روز نمی‌کند؛ sliding idle policy به DB writes/قواعد throttle و load test نیاز دارد. هزینهٔ توسعه/DB/load |
| C — سیاست واحد یا تفکیکی دیگر | مالک محصول مدت ثابت/role-specific و سیاست دستگاه/remember-me را مشخص می‌کند؛ عدد تازه در این پرونده تعیین نمی‌شود | امکان توازن بین امنیت، ماندگاری کاربر و نوع سفر کاربر | cookie `Max-Age`، server expiry و refresh باید یک‌دست شوند؛ تغییر نام به `__Host-fp_sid`/forced re-login یک rollout جداست |

**تصمیم مالک محصول لازم است:** مدت مطلق/idle، رفتار «remember me»، تحمل re-auth، و آیا logout اجباری/تغییر نام cookie پذیرفتنی است. D-08 مشروط CTO نیز تا ثبت شرط‌های فنی/امنیتی و آزمون سازگاری نهایی نیست. هیچ‌یک از گزینه‌ها انتخاب نشده است.

**به‌روزرسانی FP-007.3 (ثبت تصمیم محصول — متن بالا به‌عنوان تاریخچه حفظ می‌شود):** PO **گزینهٔ E (سیاست نقش‌محور)** را تصویب کرد: مشتری 60m/7d؛ کارمند 20m/8h؛ ادمین 30m idle (absolute باز: 4–8h)؛ Super Admin 15m/4h؛ فرانچایز باز (B یا C). تکمیلی مصوب: Remember Me غیرفعال در V1؛ مبنا = Highest Role؛ تغییر activeRole نشست را تمدید نمی‌دهد؛ تغییر/لغو نقش در مجوزها لحاظ شود؛ absolute/idle فقط سمت سرور؛ انقضای cookie و DB هماهنگ. موارد باز: فرانچایز، absolute ادمین، همزمانی، logout-all/فهرست دستگاه‌ها، UX انقضا. رکورد کامل: `FP007_CTO_DECISIONS.md` §۲.۱ و `FP007_D08_DECISION_BRIEF.md` §۸. **پیاده‌سازی نیازمند مجوز اجرایی مستقل CTO است؛ Planning / Execution: NOT AUTHORIZED.**

## ۸. D-14 — معیار دقیق code rollback و recovery rehearsal

### ۸.۱ مرز rollback

- rollback عادی = بازگرداندن **artifact دقیق نسخهٔ قبلی** و نگه‌داشتن DB روی schema جدیدِ backward-compatible. DB را برای خطای کد reset/restore نکنید.
- restore = disaster recovery به **database instance/clone جدید**، نه overwrite کردن primary. اگر بعد از backup write انجام شده، WAL/PITR تا recovery point و delta reconciliation لازم است؛ backup snapshot به‌تنهایی «صفر اتلاف داده» را تضمین نمی‌کند.
- قبل از اجرای هر rollback باید تنها یک writer فعال باشد؛ `migrate reset` روی DB غیر `_test`, حذف/دستکاری `_prisma_migrations`, down migration مخرب و force restore روی primary ممنوع.
- working tree اکنون تغییرات FP-002 و فایل‌های untracked قبلی دارد. Artifact قبلی باید از working tree واقعی به‌همراه manifest/hash آن‌ها ساخته شود؛ `git reset/clean/checkout` روش rollback نیست.

### ۸.۲ تمرین restore پیشنهادی (آینده، فقط پس از مجوز جداگانه)

1. CTO/مالک، provider/region، encryption، retention و مقادیر RPO/RTO را کتبی تعیین کنند؛ این مقادیر اکنون نامعلوم‌اند.
2. در staging/test جدا، artifactهای قبلی/جدید و config غیرمحرمانه را با digest ثبت کنید؛ dataset مصنوعی بسازید و sentinelهای شناسه‌دار برای user/role/session/OTP/audit اضافه کنید.
3. backup encrypted در T0 و قابلیت PITR/WAL را ثبت؛ سپس writeهای مصنوعی بعد از T0 ایجاد و recovery point هدف را به‌طور دقیق مشخص کنید.
4. recovery را به DB clone تازه اجرا کنید؛ primary را لمس نکنید. زمان backup/restore، recovery point، migration ID/checksum، row counts و sentinelها ثبت شوند.
5. روی clone: FK/unique/check constraints، migration history، role seeds و trigger append-only audit را بررسی کنید؛ دادهٔ مصنوعی قبل/بعد recovery مطابق همان recovery point باشد؛ هیچ secret/OTP/session raw در artifact/log نباشد.
6. artifact قبلی و candidate مجاز را جداگانه روی schema clone smoke کنید. Test-only OTP/session/login/logout، routeها، audit و health باید pass شوند. سپس یک code-only rollback روی همان clone با writeهای مصنوعی پس از candidate انجام دهید؛ همهٔ writeهای commit‌شده باید روی DB باقی بمانند.
7. **Pass:** restore duration `<= RTO` امضاشده؛ data-loss window `<= RPO` امضاشده؛ تمام sentinelها/row counts در recovery point حاضر؛ integrity/audit checks pass؛ artifact قبلی روی schema قابل پشتیبانی کار کند؛ primary هیچ‌گاه overwrite نشود؛ manifest/evidence/approver ثبت شوند.
8. اگر provider PITR/WAL یا restore time قادر به عبور از اعداد امضاشده نیست، یا old artifact روی expanded schema بالا نمی‌آید، **cutover no-go**. راه ترجیحی forward-fix است؛ restore به‌تنهایی جای reconciliation داده را نمی‌گیرد.

**مقادیر RPO/RTO و آزمون واقعی ارائه نشده‌اند.** بنابراین این معیارها قابل اجرا/قبولی نیستند تا مالک/CTO عدد هدف، provider و اجازهٔ تمرین را تعیین کنند. هیچ backup/restore یا migration در FP-004.1 اجرا نشده است.

## ۹. هزینه‌محرک‌ها و وابستگی‌ها — بدون vendor/خرید

| جزء | وضعیت تصمیم | cost drivers | وابستگی/مانع |
|---|---|---|---|
| Redis / rate store | D-10 معماری تأیید؛ خرید/فعال‌سازی ممنوع | instance/HA، memory، network/egress، monitoring، support، عملیات self-host | endpointهای production به store مشترک atomic و failure policy نیاز دارند؛ provider/region/budget نداریم |
| Secret Manager/KMS | D-11 key design تأیید؛ provider انتخاب/خرید نشده | secret versions/reads/audit, KMS operations, support, recovery | secrets per-env، access control و rotation؛ روش injection به host وابسته |
| CI/OpenAPI | D-15 مشروط؛ provider/workflow فعال نیست | build minutes، artifact retention، test DB/Redis، scanning، logs/secrets | repo remote/provider/permissions و OpenAPI generator/peer deps باید روشن شوند |
| Backend hosting | topology/provider نامعلوم؛ D-12 runtime تأیید نشده | vCPU/RAM-hours، disk/registry، TLS/gateway/WAF، IP/domain، egress, backup/monitoring | Node/OS/region/data residency، private DB/Redis، health/rollout؛ RPO/RTO و قیمت quote نشده |

هیچ هزینهٔ عددی، پلن رایگان production، ارائه‌دهنده یا region فرض نشده است. این بخش نه درخواست خرید است و نه مجوز فعال‌سازی.

## ۱۰. موارد تأییدشده، مشروط، باز و موانع شروع

### موارد تأییدشده

- D-03، D-05، D-06، D-11، D-13.
- D-10 فقط تصمیم معماری rate-limit store مشترک؛ بدون تعهد/خرید Redis یا جایگزین.

### تصمیم محصولی مصوب

- D-04: Option C — Registration و Login مستقل. این تأیید رفتاری/محصولی است؛ قرارداد، API، schema و مجوز اجرا را Freeze نمی‌کند.

### موارد مشروط

- D-01، D-08، D-09، D-14، D-15؛ هیچ‌کدام final نیستند. شرط‌های CTO هنوز دریافت/ثبت نشده‌اند؛ برای هرکدام closure criteria در این سند فقط پیشنهادند.

### موارد باز/نیازمند اصلاح

- D-02: API Spec version/date/baseline، error catalog، Active-role و Security mapping باید اصلاح و دوباره ارائه شود.
- D-07: در FP-006.2 در سطح محصول بسته شد (تصمیم Owner دربارهٔ OTP thresholds و rate ثبت شد؛ شرط بازبینی پس از SMS واقعی و مجوز اجرای CTO باز است). D-04 در سطح محصول با Option C بسته شده؛ API/schema و اجرای آن هنوز به D-02 و مجوز جدا وابسته است.
- D-12: نسخه‌های Nest/CLI/Core/Adapter/TypeScript/Node، `@types/node` و peer packages تأیید نشده‌اند.
- D-10/D-11/D-15: معماری یا key policy می‌تواند تأیید شده باشد، اما provisioning provider/بودجه و secrets هنوز مجاز نیست.

### موانع صریح قبل از هر مهاجرت

1. **مجوز اجرایی CTO:** status review به‌تنهایی مجوز کدنویسی/نصب/migration/deploy نیست؛ گیت کتبی FP-003 همچنان برقرار است.
2. بستن D-02 و ثبت تاریخ/مرجع مؤثر API Spec؛ تعیین OpenAPI v1 و تکمیل status/error additions.
3. دریافت شرط دقیق CTO برای D-01/D-08/D-09/D-14/D-15 و تصمیم محصولی باز D-08 (D-07 در FP-006.2 در سطح محصول بسته شد)؛ برای پیاده‌سازی D-04، طرح API/schema و مجوز اجرایی جدا لازم است.
4. تأیید یا جایگزینی version matrix D-12؛ compile/package peer validation جدا از CLI لازم است.
5. تعیین روش CSRF، cookie rollout، CORS/Origin allowlist، client update و rotation window؛ client فعلی CSRF header ندارد.
6. تعیین rate-limit provider/cost و fail-closed runtime؛ D-10 هیچ خریدی مجاز نکرده است.
7. تعیین میزبان/DB/region، RPO/RTO و موفقیت recovery rehearsal؛ فعلاً production hosting/backup/restore اثبات نشده است.
8. مشخص‌کردن CI/OpenAPI generator و acceptance gate؛ هیچ provider/wf در این review فعال نشده است.
9. artifact baseline دقیق با حفظ تمام تغییرهای محلی قبلی و golden tests برای هر پنج legacy route.

## ۱۱. ثبت امضا و اختیار

تصمیم Option C مالک محصول در FP-005 اعلام شده است، اما نام/سمت امضاکننده و timestamp امضای دیجیتال در پیام ارائه نشده؛ این metadata جعل یا حدس زده نمی‌شود. خانه‌های امضا فقط برای ثبت رسمی هویت/تاریخ امضاکننده‌اند و تصمیم اعلام‌شده را دوباره باز نمی‌کنند. این ثبت به‌تنهایی مجوز اجرایی نیست.

| تأییدکننده | موضوعی که باید صریحاً امضا کند | نام/سمت | امضا/شناسهٔ ثبت | تاریخ |
|---|---|---|---|---|
| CTO | پذیرش وضعیت‌های D-01…D-15؛ تعیین شرط‌های D-01/D-08/D-09/D-14/D-15؛ اصلاح/Freeze D-02؛ تصمیم بعدی D-12 | خالی | خالی | خالی |
| مالک محصول | D-04 Option C در FP-005 و D-07 سیاست OTP در FP-006.2 اعلام/ثبت شده؛ در صورت نیاز، تکمیل هویت/امضای رسمی. D-08: idle/absolute/remember-me/re-auth | نام/سمت ارائه نشده | خالی | تاریخ امضا ارائه نشده |
| Infra/Finance (در صورت درخواست هزینه) | quote و تعهد هزینه برای Redis، Secret Manager، CI، hosting، backup/region | خالی | خالی | خالی |
| CTO — مجوز اجرای مرحلهٔ بعد | scope دقیق package/code/API/Frontend/schema/tests/migration/deploy که جداگانه اجازه داده می‌شود | خالی | خالی | خالی |

## ۱۲. منابع شواهد

### مخزن محلی

- `docs/phase2/NESTJS_MIGRATION_PLAN.md` — مرجع معماری FP-003/FP-004 و ۱۵ تصمیم باز.
- `docs/phase2/FP005_REGISTRATION_FLOW_DESIGN.md` — تصمیم محصولی D-04 (Option C) و طراحی UX/API/DB/acceptance؛ proposal است، نه مجوز implementation.
- `docs/API_SPECIFICATION.md` — v0.1، draft؛ تاریخ/commit chronology در §۲ ثبت شد؛ کد v1 فعلی ندارد.
- `docs/TECHNICAL_ARCHITECTURE.md`, `docs/SECURITY_AND_ACCESS_CONTROL.md`, `docs/DEPLOYMENT_AND_OPERATIONS.md` — معماری، security و عملیات.
- `api/server.js`, `api/authz.js`, `lib/api.ts`, `prisma/schema.prisma` — وضعیت محلی Auth/session/client/schema؛ فقط‌خواندنی در این مرحله.
- `package.json`, `package-lock.json`, `tsconfig.json` — نسخه‌های موجود؛ هیچ dependency تغییر نکرد.

### مستندات رسمی سازگاری

- [NestJS version compatibility FAQ](https://docs.nestjs.com/faq/versions) — runtime Node/RxJS و companion-package peer policy.
- [NestJS migration guide v12](https://docs.nestjs.com/migration-guide) — جداسازی runtime از CLI/Schematics، Node CLI minimum و TypeScript 6 peer برای Schematics v12.
- [`@nestjs/core@12.6.0` manifest](https://raw.githubusercontent.com/nestjs/nest/v12.6.0/packages/core/package.json) — ESM, engines و peer dependencies.
- [`@nestjs/platform-fastify@12.6.0` manifest](https://raw.githubusercontent.com/nestjs/nest/v12.6.0/packages/platform-fastify/package.json) — Fastify 5.12.8 و peer ranges.
- [`@nestjs/common@12.6.0` manifest](https://raw.githubusercontent.com/nestjs/nest/v12.6.0/packages/common/package.json) و [`@nestjs/testing@12.6.0` manifest](https://raw.githubusercontent.com/nestjs/nest/v12.6.0/packages/testing/package.json) — package peer metadata.
- [Fastify v5 migration guide](https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/) — Node/runtime baseline.
- [Node.js release schedule](https://github.com/nodejs/Release) — EOL lines.
- [Prisma ORM v6 upgrade guide](https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-6) و [system requirements](https://www.prisma.io/docs/orm/v6/reference/system-requirements) — Node/TypeScript requirements.

## ۱۳. وضعیت نهایی مأموریت

**مأموریت در Planning باقی می‌ماند.** تصمیم مالک محصول برای D-04 (Option C) در FP-005 و برای D-07 در FP-006.2 ثبت شده است؛ D-08 و گیت‌های فنی/CTO همچنان بازند (پیاده‌سازی D-07 مجوز اجرایی مستقل CTO می‌خواهد و شرط بازبینی پس از SMS واقعی باقی است). این پرونده هیچ کد، package، schema/migration یا سرویس را تغییر نمی‌دهد و هیچ اختیار commit/deploy یا اجرای مرحلهٔ بعد استنباط نمی‌کند. پس از ارائه، منتظر دستور بعدی CTO بمانید.
