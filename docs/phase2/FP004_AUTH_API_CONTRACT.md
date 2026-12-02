# FP-004 — قرارداد پیشنهادی Auth API و سازگاری کلاینت

**وضعیت:** Planning؛ قرارداد پیشنهادی هنوز Freeze نشده است. D-02 «نیازمند اصلاح»؛ D-01/D-09 مشروط؛ D-07 منتظر تصمیم مالک محصول؛ D-08 مشروط. تصمیم محصولی D-04، Option C (Register و Login مستقل)، در FP-005 مصوب است؛ جزئیات API/schema و مجوز اجرا همچنان بازند. مرجع جاری: `FP004_CTO_REVIEW_RESOLUTION.md` و طراحی `FP005_REGISTRATION_FLOW_DESIGN.md`.
**مرجع فنی:** `docs/phase2/NESTJS_MIGRATION_PLAN.md` §§۵–۶؛ `docs/API_SPECIFICATION.md` §§۲–۳ فقط به‌عنوان draft input تا تأیید تاریخ/قرارداد.
**دامنه:** پنج endpoint فعلی Auth، پنج endpoint پیشنهادی v1، خطا، validation، request ID، CSRF و rollout legacy.
**محدودیت:** در FP-004.1 هیچ endpoint/Frontend/OpenAPI/schema/code تغییر نکرده است؛ FP-005 نیز فقط طراحی/اسناد است. API Spec tracked و بدون diff محلی است، header آن `2026-11-25` دارد و آخرین commit مسیر `9c69ff358dd6034ce0f7f2e27c6dcb6affb53045` در `2026-11-25T03:11:34+03:30` است؛ HEAD `87608295f408e29c341665820db9f7be623e3a60` در `2026-11-26T16:11:29+03:30`. تاریخ `2026-11-21` در اسناد FP-004 تاریخِ درج‌شده/ادعاشده است و چون آن اسناد untracked هستند، Git رویداد review را مستقل timestamp نمی‌کند؛ نسبت به تاریخ ثبت‌شدهٔ Resolution در `2026-12-02`، commit و HEAD پیشین‌اند. جزئیات منشأ/اختلاف در Resolution §۲؛ هیچ source date یا history بازنویسی نمی‌شود.

## ۱. تصمیم‌های پیشنهادی قرارداد

- مسیر پیشنهادی draft: `https://<API-host>/api/v1`؛ در جدول‌های زیر مسیر کامل `/api/v1/...` آمده است؛ D-02 هنوز needs modification است.
- Contract target مطابق API Spec/Security: JSON، `lower_snake_case`، success `{ "data": ... }`, error `{ "error": {"code","message","fields?","request_id"} }`, `X-Request-Id`, `no-store` و CSRF برای write احرازشده؛ تا D-02 اصلاح و D-09 بسته نشود، این contract frozen نیست.
- رفتار legacy دقیقاً در مسیرهای فعلی باقی بماند؛ هیچ redirect یا تغییر body/status ناگهانی ندهید. Adapter فقط protocol mapping کند و به use case/service یکسان برسد.
- هیچ‌یک از پنج route legacy حذف نمی‌شود؛ D-03 تأیید شده است. حذف/deprecation فقط با notice، telemetry و پذیرش طبق Resolution.
- `POST /auth/active-role` در API Spec موجود نیست؛ D-01 مشروط است و مسیر پیشنهادی فقط تا ثبت در OpenAPI قابل بحث است، نه canonical.
- D-04 در FP-005 به Option C تصویب شده است. `POST /auth/register` مسیر candidate برای Register مستقل است، نه route موجود یا contract Frozen؛ جزئیات در `FP005_REGISTRATION_FLOW_DESIGN.md`. Phone change، recovery، `logout-all`, session listing و staff login خارج از scope فعلی هستند.
- **Freeze واقعی برقرار نیست:** D-02 نیازمند اصلاح، D-01 و D-09 مشروط، D-07 منتظر مالک محصول و D-08 مشروط است. تصمیم محصول D-04 ثبت شده، اما contract/OpenAPI/schema آن هنوز Frozen یا مجاز به اجرا نیست. D-05 و D-06 تأیید شده‌اند؛ وضعیت کامل در `FP004_CTO_REVIEW_RESOLUTION.md`.

## ۲. مصرف‌کنندهٔ واقعی Frontend و ناسازگاری‌های موجود

`lib/api.ts` (فعلی) این قرارداد را انتظار دارد:

| رفتار `lib/api.ts`/UI | انتظار فعلی |
|---|---|
| درخواست کد | `POST /api/auth/request-otp`؛ body `{mobileE164, purpose}` با purpose بزرگ `LOGIN`/`SIGNUP`; پاسخ مستقیم camelCase شامل `challengeId`, `expiresAt`, `delivery` و `devOtp?` فقط برای محیط development |
| تأیید کد | `POST /api/auth/verify-otp`؛ body `{challengeId, code}`؛ پاسخ مستقیم `{authenticated:true,userId}` |
| اطلاعات حساب | `GET /api/me`؛ پاسخ مستقیم شامل `user`, `roles: [{code,titleFa}]`, `activeRole` |
| انتخاب نقش | `POST /api/me/active-role`؛ body `{roleCode}`؛ پاسخ مستقیم `{activeRole:{code,titleFa}}` |
| خروج | `POST /api/auth/logout`؛ پاسخ مستقیم `{loggedOut:true}` |
| HTTP | `credentials: 'include'`, `cache: 'no-store'`, timeout 12s؛ هدر `Retry-After` ثانیه یا HTTP-date خوانده می‌شود |
| خطا | `lib/api.ts` فقط `body.error` از نوع string را به `ApiError` می‌دهد؛ envelope `{error:{...}}` را parse نمی‌کند |
| CSRF | `X-CSRF-Token` ارسال نمی‌شود. Browser به‌طور خودکار Origin می‌فرستد، اما client خودش Origin allowlist را اعمال نمی‌کند |
| نقش/کد | کدهای role فعلی uppercase و UI برای هر role `{code,titleFa}` لازم دارد؛ API Spec کدهای public مانند `super_admin`/`franchise_receiver` و نمونهٔ `roles: string[]` دارد |

پس تغییر مستقیم Backend به envelope/نسخهٔ جدید، حتی با همان URLهای قدیمی، با client فعلی ناسازگار است. Legacy response mapper باید جدا بماند تا Frontend در change بعدی و با تست مستقل تغییر کند.

## ۳. Inventoried API فعلی — هیچ‌کدام حذف نمی‌شوند

| Method و مسیر فعلی | ورودی/رفتار فعلی | پاسخ و status فعلی | پیشنهاد انتقال |
|---|---|---|---|
| `POST /api/auth/request-otp` | `{mobileE164, purpose?}`؛ `LOGIN` default؛ ارقام محلی ایران نرمال می‌شوند | `201`; `{challengeId,expiresAt,delivery}`؛ `devOtp` فقط `NODE_ENV=development` و `DEV_OTP=1`; ورودی نامعتبر 400/422، محدودیت 429 با `Retry-After`، شکست persistence/delivery 503 | alias legacy با همان body/status/response؛ به همان `OtpService` وصل شود |
| `POST /api/auth/verify-otp` | `{challengeId,code}`؛ code شش رقم ASCII؛ HMAC، ۵ تلاش، ۵ دقیقه در کد فعلی | `200`; `{authenticated:true,userId}` و `Set-Cookie: fp_session=...`; legacy error statuses شامل 400/401/403/409/410/423/503 با `{error:string}` | legacy حفظ؛ v1 mapper جدا و OTP behavior فقط با تصمیم D-07 تغییر کند |
| `GET /api/me` | کوکی نشست؛ `no-store` | `200`; direct `{user:{id,publicId,mobileE164,status},roles:[{code,titleFa}],activeRole}`؛ بدون نشست 401 | legacy حفظ؛ v1 account projection فقط فیلدهای مجاز و ماسک‌شده برگرداند |
| `POST /api/me/active-role` | `{roleCode}`؛ فقط membership معتبر | `200` `{activeRole:{code,titleFa}}`; role واگذار‌نشده 403؛ نقش تکراری 409 | legacy حفظ؛ v1 به مسیر `/auth/active-role` map شود |
| `POST /api/auth/logout` | نشست معتبر را revoke و audit می‌کند؛ cookie را پاک می‌کند | `200` `{loggedOut:true}` و `Set-Cookie` پاک‌کننده؛ نشست نامعتبر/نبود نشست 401 | legacy حفظ؛ v1 پاسخ 204 طبق API Spec |

**Routes دیگری در `api/server.js` وجود ندارد.** Health paths در اسناد آینده‌اند؛ در baseline فعلی به‌عنوان endpoint موجود محسوب نمی‌شوند. مسیرهای `register`, `logout-all`, `auth/sessions`, `staff/login`, phone/password change نیز در Backend فعلی وجود ندارند. `register` اکنون تصمیم محصولیِ مصوب و candidate برای v1 است، اما تا اصلاح D-02/OpenAPI و مجوز اجرایی اضافه نمی‌شود؛ سایر مسیرهای نام‌برده خارج از scope این Auth slice هستند.

## ۴. قرارداد v1 پیشنهادی

### ۴.۱ قرارداد مشترک

| مورد | قرارداد پیشنهادی v1 |
|---|---|
| Base path | `/api/v1`؛ در Nest `setGlobalPrefix('api/v1')` با استثنای health |
| Content-Type | request و response JSON؛ `application/json; charset=utf-8` |
| Casing | `lower_snake_case`; برای routeهای legacy casing تغییر نمی‌کند |
| Success body | `{ "data": <object> }`; listها در صورت وجود `meta.pagination`; 204 بدنه ندارد |
| Error body | `{ "error": { "code": "...", "message": "...", "fields": [...], "request_id": "..." } }`; `fields` فقط در validation و اختیاری |
| Request ID | پاسخ هر status، حتی 204، هدر `X-Request-Id`; خطا همان مقدار را در `error.request_id` بازتاب می‌دهد |
| Cache | Auth responseها `Cache-Control: no-store`, `Pragma: no-cache`; proxy/CDN از cache کردن منع شود |
| GET | بدون side effect؛ session read/refresh در `GET`، last-seen update اگر لازم باشد باید بدون تغییر قرارداد و با سیاست روشن انجام شود |
| Cookie | در parity اولیه همان `fp_session` و attributes فعلی حفظ شوند؛ D-08 مشروط است و rename به `__Host-fp_sid`، idle timeout یا forced re-auth مصوب نیست |
| TLS/CORS | HTTPS الزامی در محیط عملیاتی؛ Originهای دقیق، `Access-Control-Allow-Credentials: true`, هرگز `*` همراه credentials |

### ۴.۲ `POST /api/v1/auth/otp/request`

**ورودی پیشنهادی:**

```json
{
  "phone": "09121234567",
  "purpose": "login"
}
```

- `phone` پذیرفته‌شده: رقم ASCII، فارسی یا عربی؛ local `09...`, `+98...`, `0098...` پس از trim/حذف فاصله و `()-` به E.164 ایران نرمال شود. API داخل دامنه فقط `+989...` canonical نگه دارد. این قاعده با normalizer فعلی هماهنگ است.
- `purpose` مقدار کوچک‌حرفی allowlist است. برای v1، `login` فقط حساب موجود را احراز می‌کند؛ `signup` فقط همراه RegistrationIntent معتبر و binding سمت سرور مجاز است (Option C مصوب D-04). در پیشنهاد ترجیحی، OTP اولیهٔ signup از `/auth/register` شروع و این route برای login/resendهای مجاز به‌کار می‌رود. `phone_change` و `recovery` تا پیاده‌سازی/تصویب جداگانه خارج از scope هستند. این طراحی هیچ تغییر فوری در purpose یا رفتار OTP legacy ایجاد نمی‌کند.
- `challenge_id` اختیاری برای resend/جایگزینی challenge قبلی است؛ در درخواست عادی حذف شود و برای resend فقط UUID غیر-null ارسال گردد. اگر ارسال شد، به همان شماره و purpose bind شود؛ هرگز به‌تنهایی مجوز یا proof مالکیت شماره نیست. ناسازگاری/malformed بودن آن با خطای عمومی validation پاسخ داده شود.
- Body ناشناخته در v1 با `422 unknown_parameter` رد شود؛ code نه از query و نه از URL دریافت شود.

**پاسخ موفق پیشنهادی:** `202 Accepted`, no-store, `X-Request-Id`:

```json
{
  "data": {
    "challenge_id": "018f2c1e-7b3a-7c41-9d8e-2f6a1b0c9d42",
    "expires_in": 120,
    "resend_after": 60
  }
}
```

برای شمارهٔ معتبر، response code/shape یکسان باشد و وجود حساب افشا نشود. پیام فقط وقتی dispatch شود که flow همان purpose مجاز باشد؛ هیچ OTP، متن پیام، provider، `devOtp`, `delivery.label` یا شمارهٔ کامل به v1 JSON نرود. `Retry-After` فقط در 429 باشد. این response عمداً با legacy `201 + delivery + camelCase` متفاوت است. مقادیر `expires_in: 120` و `resend_after: 60` در این مثال صرفاً گزینهٔ پیشنهادی قبلی‌اند؛ D-07 منتظر تصمیم مالک محصول است و این اعداد تا آن زمان policy قراردادی نیستند.

**تصمیم ثبت‌نام (D-04 / FP-005):** مالک محصول Option C را تصویب کرده است: Register مستقل برای کاربر جدید و Login مستقل برای حساب موجود. API Spec مسیر `POST /auth/register` را پیش‌نویس کرده؛ این مسیر candidate است، نه endpoint موجود یا contract Frozen. پیشنهاد ترجیحی برای D-02 این است که `POST /api/v1/auth/register` intent را ثبت و OTP اولیهٔ signup را یک‌بار آغاز کند و `202`/`challenge_id` برگرداند؛ `/otp/request` برای login و resendهای مجاز باشد. در v1، signup باید role/profile/Terms را به challenge bind کند و پس از OTP معتبر account را بسازد؛ login فقط حساب موجود را بازیابی می‌کند و auto-create یا افزودن role انجام نمی‌دهد. رفتار پنج route legacy، از جمله رفتار فعلی auto-create/OTP، تا migration و پذیرش رسمی تغییر نمی‌کند. status، DTO، duplicate-account response و schema در D-02/OpenAPI هنوز باید بسته شوند. قاعدهٔ draft API Spec که برای شمارهٔ موجود role درخواستی را اضافه/بررسی می‌کند با Option C ناسازگار است و باید اصلاح شود؛ شرح کامل در `FP005_REGISTRATION_FLOW_DESIGN.md` است.

### ۴.۲.۱ `POST /api/v1/auth/register` — مسیر مستقل کاربر جدید (candidate)

**تصمیم محصولی Option C مصوب است؛ endpoint/body/status هنوز D-02/OpenAPI Freeze نشده‌اند.** Shape زیر فقط برای review قرارداد است و فیلدهای initial profile تا تأیید محصول/حقوقی placeholder می‌مانند:

```json
{
  "phone": "+98912xxxxxxx",
  "role_code": "franchise_receiver",
  "initial_profile": { "...": "role-specific fields" },
  "terms_version": "<published-version>",
  "terms_accepted": true
}
```

- فقط `franchise_receiver` و `franchise_franchisor` از allowlist قابل درخواست‌اند؛ public↔DB mapping باید در D-02/D-05 صریح شود. `accepted_at` از client پذیرفته نمی‌شود؛ server آن را هنگام پذیرش صریح ثبت می‌کند.
- پیشنهاد ترجیحی: ایجاد RegistrationIntent و ارسال یک OTP signup، پاسخ `202` با `challenge_id` و next action. این پاسخ به‌تنهایی user نهایی، role، profile، KYC state یا login session ایجاد نمی‌کند؛ تکمیل فقط پس از `/otp/verify` معتبر است.
- وجود account برای phone پیش از proof افشا نشود. پس از OTP معتبر، اگر account موجود باشد، account/role جدید نسازید و کاربر را به Login مستقل هدایت کنید؛ status/error و anti-enumeration shape باید در D-02 نهایی شود.
- semantics این candidate در `FP005_REGISTRATION_FLOW_DESIGN.md` آمده است. پنج route legacy و OTP فعلی در این مرحله تغییر نمی‌کنند.

### ۴.۳ `POST /api/v1/auth/otp/verify`

**ورودی:**

```json
{
  "challenge_id": "018f2c1e-7b3a-7c41-9d8e-2f6a1b0c9d42",
  "code": "123456"
}
```

- `challenge_id`: UUID opaque؛ در v1 generator باید با قرارداد شناسهٔ انتخابی (API Spec ترجیح UUIDv7؛ کد فعلی UUIDv4) هم‌راستا شود. Consumer نباید version bit را برای منطق حساب تفسیر کند.
- `code`: دقیقاً ۶ رقم ASCII بعد از normalization سمت UI؛ server فقط مقدار کانونی را می‌سنجد. رقم Persian/Arabic روی wire یا normalize می‌شود یا با خطای فیلد رد؛ برای یک قرارداد مشخص، پیشنهاد این است UI آن را به ASCII تبدیل کند و Backend نیز در validation تست کند.
- Challenge، purpose و phone باید به هم bind باشند؛ attempt increment/consume/session creation/audit در transaction مرزبندی‌شده باشند. برای v1، purpose=`signup` علاوه بر این‌ها به RegistrationIntent، role انتخابی، profile اولیه و Terms version bind می‌شود. purpose=`login` فقط حساب موجود را می‌پذیرد؛ هیچ auto-create در Login نیست. این تفاوت، proposal اجرای آینده است و تا D-02 نهایی/اجرا نشده است.

**پاسخ موفق:** `200 OK`، `Set-Cookie` نشست، `Cache-Control: no-store`, `X-Request-Id`:

```json
{
  "data": {
    "actor": {
      "user_id": "018f2c1e-7b3a-7c41-9d8e-2f6a1b0c9d42",
      "display_name": null,
      "phone_masked": "+98912***4567"
    },
    "roles": ["<public-role-code>"],
    "active_role": "<public-role-code>",
    "permissions": ["<permission-code>"],
    "profiles": {"receiver": null, "franchisor": null},
    "session_expires_at": "2026-12-02T08:15:00Z",
    "csrf_token": "<opaque-per-session-value>"
  }
}
```

`<public-role-code>` و `<permission-code>` placeholder هستند و در پاسخ واقعی نباید برگردند. D-05 تصمیم static/typed catalog را تأیید کرده؛ mapping دقیق wire-code↔DB role و allowlist دو نقش عمومی باید در اصلاح D-02 ثبت شود. `APPLICANT` را بدون تصمیم مستند معادل `franchise_receiver` فرض نکنید. `display_name` در schema فعلی وجود ندارد و برای login فعلی null/حذف می‌شود؛ نام واقعی فقط پس از signup/profile approval. `profiles` فعلاً فقط `null` می‌تواند باشد چون مدل Profile نداریم. تأیید OTP فقط phone proof است و نباید وضعیت KYC یا identity verification را `verified` کند؛ فیلدهای response باید این دو مفهوم را جدا کنند. شمارهٔ کامل، raw session token، OTP و DB fieldهای اضافی برنگردند. اگر پس از اثبات شماره حساب suspended باشد، پیشنهاد v1 `423 account_suspended` و عدم ساخت session است؛ وضعیت closed/deleted یا نقش تخصیص‌نیافته نباید جزئیات اضافی افشا کند. Legacy فعلی `account_unavailable`/`roles_not_assigned` را با 403 برمی‌گرداند.

### ۴.۴ `GET /api/v1/auth/session`

- احراز فقط از cookie/session DB؛ permission list برای راهنمایی UI است و هیچ‌گاه مرجع authorization سمت سرور نیست.
- `200` همان projection امن بالا، به‌اضافهٔ `csrf_token` تازه/معتبر و `session_expires_at`; `Cache-Control: no-store`.
- نبود/نامعتبر/لغوشدهٔ نشست: `401 unauthenticated`؛ نشست شناخته‌شدهٔ منقضی: `401 session_expired`. پاسخ نباید توکن یا علت داخلی DB را لو بدهد.
- اگر role revoke شد، active role باید در هر request بی‌اثر شود؛ `roles` و `active_role` از DB بازسازی شوند.

### ۴.۵ `POST /api/v1/auth/active-role` — مسیر نیازمند تأیید D-01

**ورودی:** `{"role_code":"<public-role-code>"}`. Role فقط از membership revokeنشدهٔ همین user پذیرفته شود؛ session و audit در یک transaction به‌روز شوند.

**پاسخ:** `200` با `{ "data": { "active_role": "<public-role-code>" } }`, `no-store`, `X-Request-Id`. کد syntactically نامعتبر `422 validation_error`; role معتبر ولی واگذار‌نشده `403 role_not_allowed`/کد مصوب؛ نقش از قبل فعال `409 role_already_active` در compatibility اول. «خود role» هرگز از `X-Role` یا JWT/body آزاد به‌عنوان authorization trust نشود.

### ۴.۶ `POST /api/v1/auth/logout`

- نشست جاری در DB revoke و audit در همان transaction؛ سپس cookie clear با attributeهای دقیقاً همسان.
- موفق: `204 No Content`، بدون response JSON، `Set-Cookie` پاک‌کننده، `X-Request-Id`.
- نبود/نشست نامعتبر: پیشنهاد API Spec `401 unauthenticated`; audit/store unavailable: `503 service_unavailable` و خطای عمومی. Legacy همچنان `200 {loggedOut:true}` می‌دهد.
- Endpoint اضافهٔ `logout-all` در این scope نیست و از API Spec هم به‌عنوان implemented برداشت نشود.

## ۵. HTTP status و کدهای خطای Auth

| HTTP | کد v1 پیشنهادی | کاربرد |
|---:|---|---|
| 200 | — | verify/session/active-role با body |
| 202 | — | درخواست OTP پذیرفته شد؛ response ضد-enumeration |
| 204 | — | logout موفق؛ بدون body |
| 400 | `malformed_request` | JSON خراب یا structure نامعتبر قبل از field validation |
| 401 | `unauthenticated` | مسیر session بدون نشست معتبر/نامعتبر |
| 401 | `session_expired` | نشست شناخته‌شده منقضی شده |
| 401 | `otp_invalid` | challenge نامعتبر/مصرف‌شده یا کد نادرست به شکل عمومی؛ مقدار کد افشا نشود |
| 403 | `forbidden` | CSRF نامعتبر یا action در دامنهٔ قابل مشاهده ممنوع |
| 403 | `role_not_allowed` | role فعال برای action معتبر نیست یا role اختصاص نیافته، بر اساس policy نهایی |
| 409 | `challenge_state_changed` | race هم‌زمانی مصرف challenge |
| 409 | `role_already_active` | انتخاب مجدد نقش فعال در compatibility اول |
| 410 | `otp_expired` | challenge واقعاً منقضی شده، بدون جزئیات اضافی |
| 415 | `unsupported_media_type` | body نوشتنی غیر JSON |
| 422 | `validation_error` | phone/OTP/role format نادرست |
| 422 | `unknown_parameter` | فیلد اضافی در DTO v1 |
| 423 | `otp_locked` | ۵ تلاش؛ کد جدید درخواست شود (این کد باید در error catalog API Spec ثبت شود) |
| 423 | `account_suspended` | پس از اثبات شماره، حساب تعلیق‌شده؛ طبق API Spec، بدون ایجاد session |
| 429 | `rate_limited` | محدودیت shared؛ هدر `Retry-After` ثانیه‌ای |
| 500 | `internal_error` | خطای ناشناخته؛ بدون stack/table/query |
| 503 | `service_unavailable` | DB/audit/OTP storage/provider برای عملیات ضروری unavailable |

همهٔ پیام‌های `message` فارسی و عمومی؛ `code` انگلیسی پایدار. در 5xx هیچ SQL، stack trace، secret، OTP، full phone، session ID/token یا provider detail خارج نمی‌شود. `fields[].path` به نام field wire اشاره می‌کند، اما ورودی کاربر را echo نمی‌کند.

## ۶. Validation، Request ID و envelope

### ۶.۱ Validation

- JSON body حداکثر `16 KiB` (حد فعلی Fastify) تا تصویب اندازهٔ دیگر؛ `Content-Type` الزامی.
- DTOها strict allowlist؛ v1 با whitelist و رد unknown؛ legacy رفتار فعلی را حفظ کند.
- Phone: Persian/Arabic/ASCII digits → normalization server-side؛ `+989...` خروجی canonical؛ کشور/نوع پشتیبانی‌نشده 422.
- OTP: رشتهٔ ۶ رقمی ASCII؛ trim یا coercion آزاد به عدد انجام نشود تا leading zero حفظ شود.
- `challenge_id`: UUID/string محدود؛ max lengths برای role/purpose؛ body fields خارج از allowlist ممنوع.
- `GET` body و query برای PII/OTP ممنوع. هیچ owner/status/role/permission از body authority نمی‌گیرد.

### ۶.۲ Request ID

- اگر `X-Request-Id` ورودی مطابق allowlist `[A-Za-z0-9._-]{1,80}` باشد، صرفاً correlation value است؛ در غیر این صورت server یک ID cryptographically random تولید کند. هیچ‌گاه authorization، idempotency یا actor identity از آن استخراج نشود.
- پاسخ تمام requestها `X-Request-Id` دارد؛ در خطا `error.request_id` عین همان مقدار است. 204 هم header دارد.
- IP/forwarded headers فقط از proxy allowlist معتبر خوانده شوند؛ request ID و log نباید body/headerهای حساس را dump کنند.

### ۶.۳ Envelope نمونه

```json
{
  "error": {
    "code": "validation_error",
    "message": "ورودی معتبر نیست.",
    "fields": [
      {"path": "phone", "code": "invalid_format", "message": "شمارهٔ همراه معتبر نیست."}
    ],
    "request_id": "req_01J8Z3K4M5N6P7Q8R9S0T1"
  }
}
```

`fields` فقط در validation؛ هیچ‌گاه مقدار phone/code یا JSON ارسالی را برنمی‌گرداند. Success bodyهای Auth با `{data:...}`، مگر 204. Request ID در body موفق لازم نیست؛ header همیشه هست.

## ۷. CSRF و CORS در قرارداد — طراحی مشروط D-09

D-09 از CTO **تأیید مشروط** گرفته، نه نهایی. طراحی قبلی با مدل واقعی Session دقیق می‌شود:

- Schema `sessions` فقط `token_hash` یکتای SHA-256 از raw cookie را نگه می‌دارد؛ raw session token فقط در cookie `fp_session` است. `csrf_token_hash` وجود ندارد. بنابراین پیشنهاد stateless زیر از **raw cookie دریافتی در request** و کلید مستقل استفاده می‌کند؛ هرگز از مقدار DB `token_hash` به‌عنوان CSRF token/secret مشتق نشود:

```text
csrf_token = base64url(HMAC-SHA-256(CSRF_HMAC_KEY, "csrf:v1\n" + raw_fp_session_cookie))
```

- ابتدا cookie به hash تبدیل و session فعال از DB resolve شود؛ سپس CSRF token با keyring مستقل `CSRF_HMAC_KEY_CURRENT`/`PREVIOUS` ساخته و به‌صورت constant-time بررسی شود. OTP verify و `GET /api/v1/auth/session` می‌توانند token را داخل envelope بدهند؛ UI فقط در memory نگه دارد، نه localStorage.
- `CSRF_HMAC_KEY` از `OTP_HMAC_KEY` و از هر session token مجزا باشد. Session token فعلی JWT یا HMAC-signed نیست؛ یک مقدار تصادفی ۳۲‌بایتی است و DB فقط hash آن را نگه می‌دارد.
- Rotation: current + حداکثر previous، با overlap محدود که باید با D-08 session lifetime و client refresh policy تعیین شود. پس از حذف previous، صفحهٔ باز باید `GET session` برای token جدید انجام دهد؛ 403 recovery و rollout client هنوز مصوب/پیاده‌سازی نشده‌اند. این روش به migration DB نیاز ندارد. جایگزین per-session random token با `csrfTokenHash` نیازمند schema migration و transaction/write است.
- تمام writeهای authenticated v1: `X-CSRF-Token` معتبر + exact allowed Origin + JSON content type؛ `GET` بدون side effect. CSRF token دفاع XSS نیست.
- `otp/request` و `otp/verify` پیش از login از CSRF header معاف‌اند، اما exact Origin/Fetch Metadata، JSON و anti-abuse rate limit نیاز دارند.
- CORS: originهای دقیق، credentials=true، هرگز `*` همراه credentials، `Vary: Origin`; preflight فقط header/methodهای لازم (`GET`, `POST`, `Content-Type`, `X-CSRF-Token`).
- `lib/api.ts` فعلی CSRF header نمی‌فرستد. D-03 حفظ مسیر/status/body را الزام می‌کند؛ D-09 هنوز نحوهٔ transition را تصویب نکرده. نه header را بی‌rollout روی legacy اجباری کنید، نه legacy را به‌عنوان bypass امنیتی برای production نگه دارید. تا client transition و CSRF gate تصویب نشده، production cutover no-go است.

## ۸. سازگاری و مهاجرت route

| Legacy route | v1 counterpart | پاسخ legacy حفظ‌شده؟ | نکتهٔ rollout |
|---|---|---:|---|
| `/api/auth/request-otp` | `/api/v1/auth/otp/request` | بله | status/body/casing جدا؛ `devOtp` فقط همان مسیر local development، هرگز v1/production |
| `/api/auth/verify-otp` | `/api/v1/auth/otp/verify` | بله | D-04 Option C مصوب؛ signup/login semantics فقط برای v1 و پس از D-02؛ legacy behavior تا migration و پذیرش رسمی ثابت بماند |
| `/api/me` | `/api/v1/auth/session` | بله | legacy full phone behavior تغییر نکند تا client upgrade؛ v1 phone masked |
| `/api/me/active-role` | candidate: `/api/v1/auth/active-role` (هنوز در API Spec نیست؛ D-01 مشروط) | بله | تا افزودن/تصویب OpenAPI، فقط legacy path قطعی است؛ wire↔DB role mapping در D-02 ثبت شود |
| `/api/auth/logout` | `/api/v1/auth/logout` | بله | legacy 200 JSON؛ v1 204؛ cookie clear روی هر دو |

- `LegacyAuthController`/route adapter فقط DTO و response mapping انجام دهد و به همان `OtpService`, `SessionService`, `RolesService`, `AuditService` وصل شود؛ منطق business، transaction یا DB writer موازی نسازد.
- Path/method/request shape/status/body/cookieهای legacy با golden contract test ثبت و حفظ شوند؛ redirect (301/302/307) ندهید، چون method/body/cookie semantics و client parser ممکن است عوض شود.
- `X-Request-Id` فقط پس از هماهنگی header/error mapper اضافه شود؛ هر تغییر header/body دیگر با golden test و D-02 بررسی شود.
- Deprecation/Sunset حداقل ۹۰ روز notice؛ حذف فقط پس از client inventory، شاهد مصرف قابل مشاهده، صفرشدن/کاهش به حد توافق و امضای CTO/مالک. در نبود telemetry، حذف ممنوع.
- **Cookie rename تصویب نشده است.** برای parity همان `fp_session` و DB Session مشترک باقی بماند؛ نام `__Host-fp_sid`، dual-cookie و forced re-auth فقط در صورت بستن D-08 و rollout جدا قابل بررسی است.
- حفظ protocol legacy به معنای معافیت امنیتی دائمی نیست. چون client فعلی CSRF header ندارد و D-09 مشروط است، client rollout/security transition پیش از production cutover باید حل شود؛ تا آن زمان این سند مجوز بالا آوردن legacy writes در production نیست.

## ۹. Contract testهای لازم پیش از Freeze/اجرا

- Golden test برای هر پنج legacy route: status، raw body، casing، `Set-Cookie`, `Cache-Control`, `Retry-After`, invalid input, 401/403/409/410/423/429/503.
- v1 OpenAPI conformance برای method/path/schema/status/header/error envelope؛ `X-Request-Id` در موفقیت، خطا و 204.
- Anti-enumeration: valid known/unknown phone هر دو 202 و response shape/status identical؛ delivery side effect در mock/test فقط در adapter.
- CSRF: نبود/غلط token، Origin خارج allowlist، CORS wildcard با credentials، content type غیر JSON؛ همه رد شوند.
- OTP/session: expiry/attempts/one-time consume، concurrent verify، cookie secure flags، logout/replay=401، role revoke.
- RBAC/IDOR: دو کاربر هم‌نقش و نقش متفاوت؛ هیچ رکورد خارج scope افشا نشود.
- Registration/Login: ثبت‌نام جدا با role allowlist، Terms version/time، intent-bound OTP و no-create-on-login؛ duplicate phone و role race نباید user/role تکراری بسازند.
- Phone/KYC separation و authorization: OTP فقط `mobileVerifiedAt`; KYC مستقل؛ Receiver/Franchisor نباید با registration مجوز مستقیم create/publish brand بگیرند.
- Browser→API: فقط در فاز اجرای مجاز و پس از client update؛ `lib/api.ts` فعلی با response legacy همچنان سازگار بماند.
- جزئیات سناریوهای D-04 و acceptance criteria در `FP005_REGISTRATION_FLOW_DESIGN.md`؛ اینها طرح تست‌اند و در FP-005 اجرا نشده‌اند.

## ۱۰. وضعیت Freeze پس از FP-004.1 و تصمیم محصولی FP-005

- **D-02 نیازمند اصلاح:** API Spec date/baseline، error catalog و مسیرهای missing باید تصحیح/تأیید شوند. `otp_locked`, `challenge_state_changed`, `role_already_active` یا باید به error catalog افزوده شوند یا با تصویب به code موجود map شوند.
- **D-01 مشروط:** active-role route و role-code mapping در OpenAPI هنوز canonical نیستند؛ D-05 static catalog و D-06 403/404 تأیید شده‌اند، اما mapping public↔DB و endpoint در D-02 ثبت شود.
- **D-04 تصمیم محصول بسته:** Option C (Register/Login مستقل) در FP-005 تصویب شده؛ API route/DTO/status، duplicate-account/anti-enumeration behavior، DB intent/profile/Terms/KYC و public↔DB role mapping هنوز طراحی/نیازمند اصلاح D-02 هستند. هیچ implementation یا migration تصویب نشده است.
- **D-07 باز:** TTL/attempt/rate/resend و error behavior عدد نهایی ندارند؛ نمونه‌های 120s/60s در این سند غیرالزام‌آورند.
- **D-08 مشروط:** current 12h/cookie parity در برابر idle/absolute/rename/re-auth باید با مالک محصول تعیین شود؛ `lastSeenAt` موجود است اما runtime policy ندارد.
- **D-09 مشروط:** HMAC-CSRF از raw cookie با key مستقل یا token ذخیره‌شده؛ overlap rotation و UI refresh هنوز بسته نشده‌اند.
- **D-12 تأیید نشده:** runtime/package/tooling/TypeScript matrix انتخاب نشده؛ هیچ package نصب نمی‌شود.
- **D-14/D-15 مشروط:** rollback drill و OpenAPI/CI gates باید پیش از مهاجرت/production بسته شوند.
- **تأییدشده:** D-03 legacy preservation, D-05 static/typed permission approach, D-06 403/404 semantics, D-11 key rotation, D-13 layout؛ D-10 فقط معماری shared limiter و بدون خرید.
- UUIDv4 فعلی در برابر UUIDv7 پیشنهاد API Spec، OpenAPI 3.0.3/3.1، و نقش‌های wire↔DB باید در اصلاح D-02/D-12 روشن شوند؛ هیچ موردی از روی نمونه‌ها خودکار فرض نشود.

**این سند قرارداد را اجرا یا Freeze نمی‌کند.** وضعیت‌ها در `FP004_CTO_REVIEW_RESOLUTION.md` ثبت شده‌اند؛ پس از اصلاح D-02 و بسته‌شدن شرط‌های مربوطه، OpenAPI و contract tests فقط با scope/مجوز جدا ساخته شوند.
