# FP-005 — طراحی جریان ثبت‌نام و ورود (D-04 Option C)

**تصمیم محصول:** طبق اعلام مالک محصول، **Option C — جریان‌های مستقل Registration و Login** مصوب است.  
**وضعیت فنی:** Planning؛ این سند طراحی پیشنهادی است. API و schema هنوز Freeze/تأیید اجرایی نشده‌اند.  
**دامنه:** UX، مرزبندی ثبت‌نام/ورود، API و تغییرات احتمالی DB، کنترل‌های مجوزدهی و معیارهای پذیرش.  
**محدودیت:** فقط مستندات تغییر می‌کنند؛ هیچ کد، package، schema، migration، endpoint، تست اجرایی، commit یا deploy در این مرحله تغییر/اجرا نمی‌شود. جریان OTP و پنج route فعلی تا migration و پذیرش رسمی حفظ می‌شوند.

## ۱. تصمیم مصوب و مرز معنایی

### کاربر جدید — Registration

1. از مسیر مستقل **ثبت‌نام** وارد شود.
2. یکی از دو نقش عمومی را انتخاب کند: **Franchise Receiver** یا **Franchise Franchisor**.
3. اطلاعات اولیهٔ متناسب با همان نقش را تکمیل کند؛ فهرست فیلدها هنوز باید جداگانه محصولی/حقوقی تأیید شود.
4. نسخهٔ جاری Terms of Service را ببیند و صریحاً بپذیرد؛ نسخه و زمان پذیرش باید قابل ممیزی باشد.
5. شمارهٔ موبایل را با OTP تأیید کند.
6. فقط پس از OTP معتبر، حساب، نقش مجاز و پروندهٔ اولیهٔ متناسب با نقش ایجاد شوند.
7. کاربر به تکمیل پروفایل و مراحل احراز هویت هدایت شود.

### کاربر قبلی — Login

1. از مسیر مستقل **ورود** وارد شود.
2. شمارهٔ موبایل را وارد کند.
3. OTP را تأیید کند.
4. حساب و roleهای قبلیِ فعال/مجاز بازیابی شوند؛ در این مسیر حساب، role یا پروندهٔ جدید ساخته نشود.
5. کاربر به پنل متناظر با active role مجاز هدایت شود؛ اگر انتخاب active role لازم است، فقط از roleهای ازپیش‌اختصاص‌یافته انتخاب شود.

### قیود لازم‌الاجرا

- OTP فقط **کنترل مالکیت شمارهٔ موبایل** است؛ احراز هویت قانونی یا KYC نیست. `mobileVerifiedAt` یا پیام «شماره تأیید شد» نباید به‌تنهایی `identity verified`/«احراز هویت‌شده» معنی شود.
- هیچ کاربر یا پرونده‌ای پیش از اثبات موفق شماره نهایی نشود؛ هیچ OTP نامعتبر، منقضی، مصرف‌شده یا مربوط به intent دیگری نباید حساب بسازد.
- role درخواستی فقط از allowlist دو نقش عمومی و mapping مصوب server-side پذیرفته شود؛ کلاینت مرجع مجوزدهی نیست.
- ثبت‌نام یا داشتن یکی از دو role عمومی به‌تنهایی حق ساخت یا انتشار مستقیم **برند رسمی** نمی‌دهد. مجوزهای برند باید مستقل و server-side enforce شوند.
- Terms باید با version مشخص و زمان server-side ثبت شوند؛ timestamp ارسالی کلاینت قابل اعتماد نیست.
- شمارهٔ متعلق به حساب قبلی در مسیر Register نباید user تکراری یا role جدید بسازد. این مسیر باید کاربر را به Login هدایت کند؛ semantics/status دقیق پاسخ پس از تأیید شماره در D-02 نهایی می‌شود.
- مسیرهای فعلی OTP و پنج route legacy تا migration و پذیرش رسمی دست‌نخورده می‌مانند؛ این تصمیم مجوز تغییر رفتار legacy نیست.

## ۲. طرح UX

### ۲.۱ نقطهٔ ورود

صفحهٔ ورود/Auth دو اقدام روشن و مستقل داشته باشد: **ثبت‌نام** و **ورود**. جابه‌جایی بین آن‌ها باید مسیر جدا را باز کند، نه اینکه OTP login پس از verify به‌طور ضمنی حساب بسازد. طراحی فعلی Frontend تغییر نمی‌کند تا مرحلهٔ اجرای مجاز.

### ۲.۲ مسیر ثبت‌نام

| گام | UI/تعامل | رفتار قابل مشاهده و قاعده |
|---|---|---|
| ۱ | انتخاب «ثبت‌نام» | فرم ورود و ثبت‌نام از هم جدا هستند؛ ثبت‌نام برای کاربر جدید است. |
| ۲ | انتخاب نقش | فقط Franchise Receiver یا Franchise Franchisor نمایش داده شود؛ roleهای مدیریتی/کارمندی قابل انتخاب نیستند. |
| ۳ | فرم نقش‌محور | فیلدهای اولیه بر اساس role نمایش داده شوند. فهرست دقیق، الزام و validation هر فیلد پیش از OpenAPI/DB نهایی باید تأیید شود؛ در این سند فیلد تازه‌ای قطعی فرض نشده است. |
| ۴ | Terms | متن/نسخهٔ جاری قابل مشاهده باشد؛ checkbox از پیش انتخاب‌شده نباشد. ارسال بدون پذیرش صریح رد شود. نسخهٔ مشاهده و زمان پذیرش ثبت شود. |
| ۵ | شماره و OTP | شمارهٔ canonical تأیید و challenge همان phone، purpose و registration intent را داشته باشد. کد/زمان‌بندی OTP از D-07 و سیاست موجود پیروی می‌کند؛ این سند threshold تازه تعیین نمی‌کند. |
| ۶ | تأیید و ایجاد | فقط پس از OTP موفق، account + role assignment + initial profile + consent نهایی شوند. نشست جاری v1 می‌تواند برقرار شود تا ادامهٔ onboarding ممکن باشد؛ status/response دقیق در D-02 بررسی شود. |
| ۷ | Onboarding/KYC | هدایت به گام‌های تکمیل پروفایل و احراز هویت. پیام مجزا: «شمارهٔ موبایل تأیید شد»؛ KYC تا بررسی مستقل «شروع‌نشده/در انتظار» می‌ماند، نه «تأییدشده». |

**فیلدهای نقش‌محور هنوز بازند.** Franchise Receiver و Franchisor می‌توانند profile و مراحل بعدی متفاوت داشته باشند؛ نام، نوع، requiredness و قواعد نگهداری اطلاعات باید توسط Product/Legal تأیید شوند. هیچ National ID یا مدرک هویتی صرفاً به‌دلیل این تصمیم اضافه/الزامی فرض نمی‌شود.

### ۲.۳ مسیر ورود

| گام | UI/تعامل | رفتار قابل مشاهده و قاعده |
|---|---|---|
| ۱ | انتخاب «ورود» | کاربر به login flow می‌رود؛ role یا Terms جدید از او درخواست نمی‌شود. |
| ۲ | شمارهٔ موبایل | شماره نرمال‌سازی می‌شود؛ ورود فقط حساب موجود را resolve می‌کند. |
| ۳ | OTP | کد purpose=`login` و phone همان challenge را تأیید می‌کند؛ thresholdها تا تصمیم D-07 تغییر نمی‌کنند. |
| ۴ | بازیابی حساب | همهٔ roleهای قبلاً واگذار‌شده، وضعیت حساب و active role از DB خوانده می‌شوند؛ هیچ role/profile جدید grant نمی‌شود. |
| ۵ | پنل | به پنل active role معتبر هدایت شود. اگر چند role وجود دارد، انتخاب فقط از میان همان roleهای مجاز باشد؛ اگر role فعال/مجاز وجود ندارد، مسیر خطای امن/پشتیبانی اجرا شود، نه auto-provision. |

شمارهٔ ناشناخته در Login نباید موجب ساخت account شود. برای جلوگیری از account enumeration، پاسخ پیش از اثبات شماره تا حد ممکن یکسان بماند؛ پیام/کد نهایی برای حساب موجود/ناموجود باید در اصلاح API و تست anti-enumeration مشخص شود. حساب suspended/closed نیز با OTP به active تبدیل یا از محدودیت‌های خودش عبور نمی‌کند.

### ۲.۴ حالت‌های مرزی UX

- **شماره در Register از قبل وجود دارد:** پیش از proof، وضعیت account افشا نشود. پس از proof معتبر، account/role جدید نسازید و کاربر را به مسیر مستقل Login راهنمایی کنید؛ در این جریان session ورود صادر نشود مگر Login مستقل کامل شود. شکل پاسخ/API در D-02 تعیین شود.
- **OTP موفق ولی KYC انجام‌نشده:** وضعیت شماره و وضعیت هویت جدا نشان داده شوند؛ کاربر به onboarding هدایت می‌شود، نه صفحه/نشان «احراز هویت شد».
- **Terms version عوض شده قبل از تکمیل OTP:** intent قدیمی با نسخهٔ منسوخ نهایی نشود؛ پذیرش نسخهٔ جاری دوباره گرفته و audit شود. error/status دقیق پس از قرارداد D-02 تعیین شود.
- **چالش منقضی/مصرف‌شده یا resend:** پیام و رفتار از policy مصوب D-07 پیروی کند؛ کد OTP در UI/log ذخیره نشود.
- **role واگذارنشده/تغییر role در body:** رد شود؛ تغییر نقش فرایند مجاز جداگانه می‌خواهد، نه ثبت‌نام مجدد یا دست‌کاری Login.

## ۳. API پیشنهادی و مرزهای contract

تمام مسیرهای این بخش **candidate** برای نسخهٔ آینده‌اند. `docs/API_SPECIFICATION.md` draft است و D-02 هنوز نیازمند اصلاح است؛ بنابراین اینجا نام/shape پیشنهادی، قرارداد Frozen یا route اجراشده محسوب نمی‌شود.

### ۳.۱ ثبت‌نام مستقل

API Spec موجود `POST /auth/register` را پیش‌بینی می‌کند؛ candidate کامل آن زیر `/api/v1` است:

```http
POST /api/v1/auth/register
Content-Type: application/json
```

نمونهٔ مفهومی، نه schema نهایی:

```json
{
  "phone": "+98912xxxxxxx",
  "role_code": "franchise_receiver",
  "initial_profile": { "...": "فیلدهای نقش‌محور پس از تأیید محصول" },
  "terms_version": "<نسخهٔ منتشرشده>",
  "terms_accepted": true
}
```

- فقط دو public role اعلام‌شده مجازند؛ public code ↔ DB role mapping باید صریح و allowlisted باشد و از روی `APPLICANT` یا عنوان فارسی حدس زده نشود.
- `terms_version` باید نسخه‌ای باشد که server واقعاً منتشر/مجاز می‌داند. پذیرش باید صریح باشد. `accepted_at` از client گرفته نمی‌شود؛ server زمان دریافت پذیرش را ثبت می‌کند.
- **پیشنهاد ترجیحی برای D-02:** `POST /register` یک pending intent می‌سازد، OTP اولیهٔ purpose=`signup` را یک‌بار از مسیر shared OTP آغاز می‌کند و `202 Accepted` با `challenge_id` و `next` برمی‌گرداند (هم‌راستا با draft فعلی API Spec). `/otp/request` برای Login یا resend مجاز است؛ resend signup فقط همان intent/challenge را هدف می‌گیرد. اگر D-02 به ترتیب route دیگری برسد، باید تضمین کند OTP دوبار ارسال نمی‌شود.
- تا OTP verify موفق، user نهایی، role assignment، profile نهایی و session ایجاد نشوند. دادهٔ موقت باید به phone/role/terms/challenge متصل، محدود و پس از انقضای policy مصوب D-07 پاک/منقضی شود؛ هیچ expiry عددی جدیدی در FP-005 تعیین نشده است.

### ۳.۲ OTP مشترک با purpose جدا

- در v1، purpose=`signup` فقط در حضور registration intent معتبر مجاز است؛ purpose=`login` فقط حساب موجود را resolve می‌کند. phone، purpose، challenge و registration intent به هم bind می‌شوند.
- `POST /api/v1/auth/otp/request` برای درخواست OTP در Login و resendهای مجاز candidate است؛ OTP اولیهٔ signup در پیشنهاد ترجیحی با `POST /register` آغاز می‌شود. resend signup نباید intent/role/profile/terms را با body جدید عوض کند.
- `POST /api/v1/auth/otp/verify` برای `signup`: کد و intent را verify کند؛ اگر phone جدید است، transaction واحدی برای user، phone-verified timestamp، role assignment، profile، ToS record و session اجرا شود. اگر phone از قبل به حساب تعلق دارد، duplicate/role grant انجام نشود و کاربر به Login هدایت شود. این قاعده عمداً با بند فعلی API Spec draft که امکان افزودن/بررسی role در حساب موجود را مطرح می‌کند تفاوت دارد؛ آن بند باید در D-02 اصلاح شود.
- `POST /api/v1/auth/otp/verify` برای `login`: فقط کاربر موجود و مجاز را session کند؛ هرگز user/profile/role ایجاد نکند. حساب غیرقابل‌استفاده session نمی‌گیرد.
- OTP فقط `mobileVerifiedAt` را توجیه می‌کند؛ `identity/KYC status` مستقل است. در response/UI از `verified` مبهم برای نمایش KYC استفاده نشود.
- status/error برای duplicate، حساب ناموجود، suspended و intent منقضی‌شده، و قاعدهٔ anti-enumeration باید در اصلاح D-02 ثبت شوند؛ نمونه‌های این سند مجوز تغییر legacy نیستند.

### ۳.۳ ورود و ادامهٔ onboarding

- `GET /api/v1/auth/session` پس از Login نقش‌های موجود، active role و وضعیت onboarding را برگرداند. اگر فیلدهای phone/KYC در response افزوده شوند، باید دو مفهوم `mobile_verified` و `identity_verification_status` را تفکیک کنند؛ نام/shape در OpenAPI تعیین شود.
- پس از signup، response/route می‌تواند client را به onboarding role-specific هدایت کند؛ «شماره تأیید شد» هرگز به‌تنهایی مجوز دسترسی به create/publish brand نیست.
- active role از D-01 و membership معتبر می‌آید؛ signup role آزاد را از body به‌عنوان مجوز اجرای business action قبول نمی‌کند.

### ۳.۴ حفظ مسیرهای فعلی

پنج route legacy (`request-otp`, `verify-otp`, `/me`, `active-role`, `logout`) و behavior جاری OTP تا migration و پذیرش رسمی بدون تغییر می‌مانند. در migration آینده، adapter legacy و v1 می‌توانند به use case مشترک وصل شوند، اما response/status/cookie legacy جدا حفظ می‌شود. این سند هیچ endpointی اضافه یا اجرا نمی‌کند.

## ۴. تغییرات احتمالی پایگاه داده

بررسی schema محلی نشان می‌دهد `User.mobileE164` یکتا است و `User.mobileVerifiedAt`، مدل‌های `Role`، `UserRole`، `Session`، `OtpChallenge` و `AuditEvent` وجود دارند. در schema فعلی مدل مشخصی برای RegistrationIntent، role-specific profile، ToS acceptance یا KYC/VerificationCase دیده نمی‌شود. موارد زیر **نیازهای طراحی محتمل‌اند، نه تصمیم schema یا migration مصوب**:

| نیاز | گزینهٔ DB محتمل | دلیل/گیت |
|---|---|---|
| ثبت‌نام ناتمام و بستن داده به challenge | `RegistrationIntent` با phone نرمال، public/DB role مرجع، دادهٔ اولیهٔ نقش، `terms_version`, `terms_accepted_at`, state و expiry؛ رابطه/شناسهٔ challenge | جلوی تعویض role/profile بین درخواست و OTP، replay و ثبت‌نام نیمه‌کارهٔ یتیم را می‌گیرد. نگهداری/expiry و کمینه‌سازی PII باید تعیین شود. |
| OTP به intent | FK/مرجع از `OtpChallenge` به intent، یا مدل رابطهٔ equivalent | جدول فعلی OTP فقط phone و purpose دارد؛ intent binding در schema فعلی قابل اثبات نیست. تغییر نهایی بعد از طراحی transaction/retention. |
| ثبت رضایت قابل ممیزی | `TermsAcceptance` append-only با `user_id`, version، `accepted_at` server-side و ترجیحاً شناسه/hash سند/locale؛ ارتباط به intent برای trace | schema فعلی فیلد/جدول Terms ندارد. زمان پذیرش باید لحظهٔ اقدام صریح کاربر را نشان دهد، نه timestamp ایجاد حساب یا دادهٔ client. Legal باید نسخه/retention را تعیین کند. |
| پروندهٔ اولیهٔ roleها | `ReceiverProfile` و `FranchisorProfile` مجزا یا مدل typed معادل | هیچ Profile model فعلی پیدا نشد. ساختار فیلدها، requiredness و privacy تا sign-off محصول/حقوقی باز است؛ JSON موقت فقط پس از validation/retention review. |
| KYC/هویت قانونی | `VerificationCase`/state جدا از `mobileVerifiedAt` و `User.status` | OTP دلیل KYC نیست. schema فعلی status پروندهٔ هویت مستقلی نشان نمی‌دهد؛ مالک domain باید state/actor/evidence lifecycle را تعیین کند. |
| جلوگیری از race/عضویت تکراری | transaction + unique `mobile_e164` موجود؛ invariant یکتایی role assignment فعال | index فعلی `UserRole(userId, roleId)` non-unique است. شیوهٔ regrant تاریخی در برابر قید یکتایی باید طراحی شود؛ دو signup همزمان نباید دو user/عضویت فعال بسازند. |

**ترتیب پیشنهادی transaction در آینده:** validate intent/challenge و Terms version → consume OTP یک‌بار → اطمینان از phone یکتا/حساب مجاز → ساخت User + `mobileVerifiedAt` → grant تنها role allowlisted → ساخت profile اولیه و consent record → audit → session. هر مرحله باید all-or-nothing باشد؛ شکست میانی نباید account ناقص یا OTP قابل replay بسازد. این طرح به‌تنهایی schema/transaction strategy را تصویب نمی‌کند.

## ۵. معیارهای پذیرش و طرح تست (اجرا نشده)

این معیارها برای تست آینده‌اند؛ هیچ test suite در FP-005 اجرا نشده است.

| ID | سطح | سناریو / Given–When | معیار پذیرش |
|---|---|---|---|
| AC-01 | UX/E2E | کاربر به Auth وارد می‌شود | دو اقدام مستقل Register و Login دیده می‌شوند؛ Login خودکار به ثبت‌نام تبدیل نمی‌شود. |
| AC-02 | UX/API | Register role را انتخاب می‌کند | فقط `franchise_receiver` یا `franchise_franchisor`؛ role مدیریتی، کد ناشناخته یا role دلخواه رد شود. |
| AC-03 | UX/validation | هر role انتخاب می‌شود | فقط فرم/فیلدهای تأییدشدهٔ همان role نمایش و server-side validate شوند؛ دادهٔ role دیگر پذیرفته نشود. |
| AC-04 | API/DB | پذیرش Terms انجام/حذف یا version دست‌کاری می‌شود | بدون پذیرش صریح/نسخهٔ جاری ثبت‌نام نهایی نشود؛ `accepted_at` از server باشد؛ نسخه و زمان دقیق قابل query/audit باشند. |
| AC-05 | Integration | registration intent ساخته شده ولی OTP نامعتبر/منقضی/مصرف‌شده است | هیچ user، UserRole، profile نهایی، consent نهایی یا session ساخته نشود؛ challenge replay نشود. |
| AC-06 | Integration | OTP signup معتبر و intent هم‌خوان است | user + فقط یک role مجاز + profile اولیه + consent version/time در یک transaction ایجاد شوند؛ `mobileVerifiedAt` فقط بعد از proof تنظیم شود. |
| AC-07 | Security | OTP signup معتبر است | نتیجه هرگز KYC/identity verified نیست؛ state هویت شروع‌نشده/در انتظار باقی می‌ماند و UX به مراحل احراز هدایت می‌شود. |
| AC-08 | API/DB | شمارهٔ قبلی در Register وارد یا دو درخواست همزمان ارسال می‌شود | user تکراری ساخته نشود، role به حساب قبلی افزوده نشود، profile/Terms قبلی بازنویسی نشود؛ کاربر به Login هدایت شود. |
| AC-09 | Integration | Login با شمارهٔ حساب موجود و کد معتبر | همان user و roleهای قبلی بازیابی شوند؛ هیچ User، UserRole یا registration profile جدید ایجاد نشود؛ active role فقط از membership معتبر باشد. |
| AC-10 | Integration | Login با شمارهٔ ناشناخته | verify حساب ایجاد نکند و session نسازد؛ UX مسیر Register را پیشنهاد دهد بدون افشای وضعیت قبل از proof. |
| AC-11 | Security/RBAC | Receiver یا Franchisor مستقیماً API ایجاد/انتشار برند رسمی را صدا می‌زند | server-side authorization درخواست را رد کند؛ پنهان‌کردن دکمه در UI کافی نیست. |
| AC-12 | Audit | کاربر Terms را می‌پذیرد و signup کامل می‌شود | رکورد consent شامل user، version و server timestamp قابل حسابرسی باشد؛ client نتواند زمان/version معتبر را جعل کند. |
| AC-13 | Regression | پنج route legacy و OTP جاری آزمایش می‌شوند | method/path/body/status/cookie و behavior موجود تا migration و پذیرش رسمی عوض نشوند؛ golden contract فعلی پاس شود. |
| AC-14 | Security/Concurrency | OTP با purpose/phone/intent ناهماهنگ، replay یا concurrent verify می‌شود | رد شود؛ حداکثر یک account/role/profile/session حاصل شود؛ هیچ cross-intent assignment رخ ندهد. |
| AC-15 | E2E | ثبت‌نام جدید با هر یک از دو role کامل می‌شود | پس از verify به onboarding و KYC مناسب نقش می‌رود و پیام phone verification از identity verification جدا است. |
| AC-16 | E2E/Regression | حساب موجود چند role یا active role دارد | Login تمام roleهای مجاز موجود را برمی‌گرداند/نمایش می‌دهد و پنل active role را باز می‌کند؛ role جدید بدون workflow مجاز ساخته نمی‌شود. |

### Test suites پیشنهادی

- **Unit:** role allowlist/mapping, registration intent validation, ToS version lookup, no-create login rule, mobile/identity state separation.
- **Integration:** OTP ↔ intent binding، transaction rollback، consent persistence، unique-phone race، active role membership، audit.
- **Contract/OpenAPI:** candidate register/login/OTP payloads, anti-enumeration, status/error, no-store/request-id؛ پس از اصلاح D-02.
- **E2E:** دو مسیر مستقل، هر دو نقش، duplicate phone → Login، onboarding/KYC step, screen-reader/form validation, legacy smoke.
- **Authorization:** direct API tests برای create/publish brand؛ Receiver/Franchisor به‌تنهایی دسترسی ندارند.

## ۶. تصمیم‌های باز و گیت‌های پیش از پیاده‌سازی

1. **D-02:** مسیر قطعی، field names، `202/409` و خطاهای duplicate/unknown account، anti-enumeration و قرارداد دقیق `/register` در OpenAPI.
2. **Role mapping:** public `franchise_receiver`/`franchise_franchisor` به roleهای DB موجود؛ هیچ mapping از `APPLICANT` یا seed فرض نشود.
3. **Profile design:** فهرست اطلاعات اولیهٔ هر نقش، validation، حداقل‌گرایی داده و نگهداری PII.
4. **Terms/Legal:** نسخهٔ جاری، locale، متن/hash/مرجع immutable و retention. این سند نسخه یا محتوای حقوقی نمی‌سازد.
5. **KYC model:** stateها، پرونده/مدارک، actors و policy؛ هرگز با OTP یکی نشود.
6. **D-07:** TTL, attempt, resend, rate limit و SMS/UX؛ این سند هیچ threshold تازه‌ای تصویب نمی‌کند.
7. **D-01/D-05/D-08/D-09:** active-role behavior، role permission catalog/mapping، session/cookie policy و CSRF/client transition.
8. **اجازهٔ اجرایی:** CTO باید scope implementation، package/code، schema/migration، تست و rollout را صریحاً جداگانه مجاز کند. تصمیم محصولی D-04 به‌تنهایی مجوز اجرای هیچ‌یک نیست.

## ۷. وضعیت مأموریت

**Planning باقی می‌ماند.** Option C برای D-04 مصوب و ثبت شده؛ این فایل UX/API/DB/test design را فقط به‌صورت پیشنهاد مستند می‌کند. جریان OTP فعلی و legacy تا migration و پذیرش رسمی حفظ می‌شوند. هیچ کد، package، schema/migration، endpoint، test run، سرویس پولی، commit یا deploy در FP-005 انجام نشده؛ منتظر دستور بعدی CTO بمانید.
