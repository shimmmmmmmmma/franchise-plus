# FP-006 — ممیزی سیاست امنیت OTP و پیشنهاد D-07

**پروژه:** FRANCHISE PLUS
**تاریخ ممیزی (as-of):** ۲۰۲۶-۱۱-۲۱ — تاریخ snapshot رفتار مشاهده‌شده و ثبت اولیهٔ FP-006؛ ویرایش‌های FP-006.1 بعداً به همین سند افزوده شده‌اند، نه اینکه تاریخ جدیدی جایگزین این تاریخ as-of شود.  
**تاریخ ثبت رکورد مستنداتی FP-006.2:** `2026-12-02` (شواهد filesystem/runtime = نوشتنِ سند؛ تاریخ Git ندارد — سند untracked). تاریخ واقعی تصمیم Product Owner بدون شاهد مستقل ادعا نمی‌شود. تفکیک کامل سه تاریخ در `FP006_CTO_REVIEW_RESOLUTION.md` §۱۱.۰ و `FP004_CTO_REVIEW_RESOLUTION.md` §۲.
**وضعیت مأموریت:** Planning؛ نتیجهٔ FP-006.1 در `docs/phase2/FP006_CTO_REVIEW_RESOLUTION.md` ثبت شده و **FP-006.2: خط مبنای اصلاح‌شدهٔ D-07 در سطح محصول به تأیید Product Owner رسیده است** (Approved for Product Policy / Planning). مجوز اجرای جداگانهٔ CTO هنوز لازم است و اجرا NOT AUTHORIZED است.
**وضعیت تصمیم‌های مرتبط:** D-04 Option C (ثبت‌نام و ورود جدا) در سطح محصول مصوب است؛ D-07 در FP-006.2 در سطح محصول تأیید شد (اجرا NOT AUTHORIZED)؛ API/schema Freeze و پیاده‌سازی هنوز gated هستند. D-10 shared rate store و Fail-Closed حفظ می‌شوند، اما خرید/فعال‌سازی Redis مجاز نیست. D-11 shared current/previous OTP key حفظ می‌شود، اما secret store/provider انتخاب یا خریداری نشده است. قفل تجمیعی phone+purpose از FP-006 اولیه در FP-006.1 رد شده است.
**مبنای کد:** `api/server.js`, `prisma/schema.prisma`, `api/auth.test.js`, `app/login/page.tsx`, `tests/auth-ui.test.tsx`, `api/audit.js`, `api/sms-adapter.js`, `api/README.md`.
**مراجع تصمیم:** `docs/phase2/FP004_CTO_REVIEW_RESOLUTION.md`, `docs/phase2/FP004_SECURITY_DECISIONS.md`, `docs/phase2/FP005_REGISTRATION_FLOW_DESIGN.md`.
**قید FP-006.1:** فقط دو سند FP-006 و FP-006.1 ایجاد/به‌روزرسانی می‌شوند. هیچ کد، تنظیم، package، schema، migration، تست اجرایی، سرویس خارجی، commit یا deploy تغییر/اجرا/خریداری/فعال نشده است. تست‌های این اسناد طرح آزمون‌اند و اجرا نشده‌اند.

> «Current» در این سند فقط رفتار قابل مشاهده در مخزن محلی است. «Proposed» توصیهٔ آینده است و تا تکمیل D-02، گیت اجرایی و پذیرش رسمی نباید به مسیرهای legacy اعمال شود. افزودهٔ FP-006.1: CTO مقادیر ۱–۷ و قیدهای ۹–۱۲ را برای نسخهٔ اصلاح‌شده حفظ کرده و قفل phone+purpose را رد کرده است. **افزودهٔ FP-006.2: Product Owner همین مقادیر اصلاح‌شده را در سطح محصول تأیید کرده است (شامل رد قفل phone+purpose)؛ این sign-off سطح محصول است، نه مجوز اجرا.** SMS adapter فعلی mock-only است؛ بنابراین latency، نرخ تحویل و تعرفهٔ واقعی پیامک ایران اندازه‌گیری نشده‌اند و شرط بازبینی پس از اتصال SMS واقعی در `FP006_CTO_REVIEW_RESOLUTION.md` §۱۱.۳ ثبت است.

## ۱. خلاصهٔ توصیهٔ D-07 (FP-006 اولیه؛ تاریخچهٔ پیش از بازبینی حفظ شده)

| کنترل آینده | مقدار پیشنهادی FP-006 اولیه | تعریف دقیق |
|---|---:|---|
| عمر هر challenge | **۱۸۰ ثانیه** | از زمان صدور server-side؛ ساعت client معتبر نیست. resend عمر flow را تمدید نمی‌کند. |
| خطاهای مجاز برای هر challenge | **۵ کد اشتباه** | پنجمین کد اشتباه challenge را قفل می‌کند؛ challenge موفق/مصرف‌شده دوباره قابل استفاده نیست. |
| فاصلهٔ ارسال مجدد | **۶۰ ثانیه، server-side** | برای شمارهٔ canonical، در تمام purposeها؛ شمارش/تصمیم اتمیک باشد. UI فقط countdown نمایش می‌دهد و مرجع اعمال policy نیست. |
| سقف resend در هر flow | **۳ resend** | یعنی حداکثر ۴ صدور/ارسال در یک flow با احتساب درخواست اول؛ quotaهای کلی همچنان اعمال می‌شوند. |
| عمر flow / registration intent | **۱۵ دقیقهٔ ثابت** | از شروع OTP flow؛ با resend تمدید نمی‌شود. challenge آخر نیز پس از پایان flow منقضی است. |
| درخواست OTP به‌ازای phone | **۵ در ۶۰ دقیقهٔ لغزان** | همهٔ purposeها و IPها باهم؛ درخواست اول و resend هر دو شمرده می‌شوند. |
| درخواست OTP به‌ازای IP | **۲۰ در ۶۰ دقیقهٔ لغزان** | همهٔ شماره‌ها و purposeها؛ محدودیت بر `request.ip` باید با مرز proxy مورداعتماد روشن شود. |
| درخواست OTP به‌ازای IP+phone | **۵ در ۶۰ دقیقهٔ لغزان** | جلوی تکرار از یک مبدأ برای یک شماره را می‌گیرد؛ شمارنده با تغییر purpose reset نمی‌شود. |
| Verify به‌ازای IP | **۳۰ درخواست در ۱۰ دقیقهٔ لغزان** | هر verify با challenge/code از نظر ساختاری معتبر، چه درست چه نادرست، شمرده شود. |
| Verify به‌ازای IP+phone | **۱۰ درخواست در ۱۵ دقیقهٔ لغزان** | شمارش مشترک میان challengeهای همان شماره؛ purpose نباید راه دور زدن شود. |
| قفل موقت تجمیعی | **تاریخچهٔ FP-006 اولیه: ۱۰ کد اشتباه برای phone+purpose در ۱۵ دقیقه → قفل ۱۵ دقیقه؛ در FP-006.1 رد شد.** | جایگزین CTO: قفل همان challenge پس از ۵ خطا در PostgreSQL؛ Verify quota فقط برای IP و IP+phone. قفل سراسری phone+purpose اعمال نشود. جزئیات در `FP006_CTO_REVIEW_RESOLUTION.md` §۳. |
| اعتبار challenge در رقابت هم‌زمان | **حداکثر یک verify موفق** | challenge/attempt/consumption در PostgreSQL با عملیات اتمیک؛ پاسخ‌های دیگر موفق نشوند. هر حدس اشتباه هم باید در سقف تلاش شمرده شود. |
| Secret HMAC | **حداقل ۳۲ بایت CSPRNG** | کلید مشترک همهٔ replicaها؛ current+previous طبق D-11؛ در production هیچ default تصادفی process-local نباشد. |
| چرخش برنامه‌ریزی‌شدهٔ کلید | **هر ۹۰ روز** | پیشنهاد چرخهٔ عملیاتی است، نه بخشی از D-11 مصوب؛ compromise به چرخش اضطراری نیاز دارد. previous دست‌کم ۱۰ دقیقه پس از توقف آخرین issuer قدیمی پذیرفته شود، یا بیشتر اگر TTL + rollout/clock skew واقعی بیش از آن است. |

### ۱.۱ افزودهٔ FP-006.1 — disposition جاری CTO

- مقادیر TTL=۱۸۰s، ۵ خطا/challenge، cooldown=۶۰s، حداکثر ۳ resend، flow=۱۵m و همهٔ request/verify quotas بالا در خط مبنای پیشنهاد اصلاح‌شده حفظ شده بودند؛ در زمان FP-006.1 این‌ها برای D-07 نیازمند تصمیم Product Owner بودند — **این تصمیم در FP-006.2 گرفته شد** (بند FP-006.2 پایین‌تر).
- قفل سراسری phone+purpose برابر ۱۰ خطا/۱۵m و ۱۵m که در FP-006 اولیه پیشنهاد شده بود، **رد شد**. جایگزین: `lockedAt` همان challenge پس از ۵ خطا در PostgreSQL، همراه با quotaهای Verify محدود به IP/IP+phone؛ هیچ account/phone-wide `lockedUntil` پیشنهاد نمی‌شود. جزئیات trade-off و پاسخ‌های منبع-scoped در resolution §۳ است.
- شمارش هر حدس اشتباه باید با PostgreSQL transaction/row locking یا معادل اثبات‌شده انجام شود؛ Redis صرفاً Rate Limiting مشترک است. در Rate Store outage، request و verify Fail-Closed شوند.
- shared current/previous key مطابق D-11 حفظ می‌شود. چرخهٔ ۹۰روزه و overlap ۱۰ دقیقهٔ FP-006 اولیه همچنان پیشنهاد عملیاتی‌اند و در دستور CTO جداگانه تثبیت نشده‌اند؛ باید در runbook تأیید شوند.
- **FP-006.2 (Product Owner):** مقادیر خط مبنای اصلاح‌شدهٔ بالا — TTL=180s، ۵ خطا/challenge با شمارش اتمیک PostgreSQL، cooldown=60s، حداکثر ۳ resend، flow=۱۵m غیرقابل‌تمدید، request 5/20/5 در ۶۰min، verify 30/10m و 10/15m — و رد قفل سراسری phone+purpose در سطح محصول تأیید شد (Approved for Product Policy / Planning). **اجرا NOT AUTHORIZED است** و نیازمند مجوز اجرایی مستقل CTO. شرط بازبینی پس از اتصال SMS Provider واقعی (نرخ تحویل، p95، انقضای پیش از دریافت، resend، خطاهای کاربر، اثر محدودیت‌ها، هزینه و خطاهای IP/NAT) پیش از تثبیت نهایی تنظیمات عملیاتی لازم است؛ هر تغییر در اعداد مصوب با ثبت تصمیم جدید Product Owner و بررسی CTO انجام شود. جزئیات کامل در `FP006_CTO_REVIEW_RESOLUTION.md` §۱۱.

پنجره‌های لغزان برای جلوگیری از burst در مرز window توصیه می‌شوند؛ rate decision همهٔ bucketهای phone/IP/pair باید در یک عملیات shared و اتمیک گرفته شود. هر درخواست معتبرِ صدور، از جمله درخواست ردشده به‌علت cooldown/quota، برای جلوگیری از hammering در abuse counters لحاظ شود. اندازه/هزینهٔ این طراحی باید با بار و cardinality واقعی سنجیده شود.

**منطق عدد ۱۸۰ ثانیه:** TTL فعلی ۳۰۰ ثانیه است و گزینهٔ قبلی D-07 برابر ۱۲۰ ثانیه بود. ۱۸۰ ثانیه کاهش پنجرهٔ سوءاستفاده نسبت به فعلی را با مقداری زمان برای دریافت/خواندن/ورود کد متعادل می‌کند؛ اما این انتخاب از SLA پیامک واقعی یا دادهٔ کاربر ایران پشتیبانی نمی‌شود، چون provider فعالی نداریم. پس از انتخاب provider، `p95` تحویل، خطاهای resend و نرخ تکمیل باید پیش از تثبیت عدد بازبینی شوند — این بازبینی اکنون شرط مصوب FP-006.2 است (resolution §۱۱.۳) و خودِ عدد ۱۸۰s را بی‌اعتبار نمی‌کند، بلکه شرط تثبیت عملیاتی آن است. اگر اندازه‌گیری، تحویل سریع و UX مناسب را ثابت کرد، ۱۲۰ ثانیه گزینهٔ سخت‌گیرانه‌ترِ تاریخی است (در FP-006.2 مصوب نشد).

## ۲. رفتار فعلی مشاهده‌شده (Current — نه توصیه)

### ۲.۱ تولید، ذخیره، انقضا و اعتبارسنجی کد

| مورد | رفتار فعلی در کد |
|---|---|
| تولید | `crypto.randomInt(100_000, 1_000_000)`؛ کد شش‌رقمی عددی و بدون صفر ابتدایی. کد با CSPRNG ساخته می‌شود. |
| TTL | ثابت `OTP_TTL_MS = 300_000`، یعنی ۵ دقیقه از زمان server-side پیش از ارسال. TTL از env در این مسیر پیکربندی نمی‌شود. |
| حداکثر خطا | پیش‌فرض `MAX_OTP_ATTEMPTS = 5`؛ تابع ساخت سرور امکان override دارد و تست‌ها آستانهٔ ۳ را نیز استفاده می‌کنند. شمارنده، کدهای اشتباه را می‌شمارد. |
| Secret و digest | `otpDigest` از HMAC-SHA-256 روی `challengeId`, شمارهٔ نرمال‌شده، purpose و code استفاده می‌کند. `OtpChallenge.codeHash` به شکل hex شصت‌وچهارکاراکتری در PostgreSQL ذخیره می‌شود؛ کد خام در ستون OTP ذخیره نمی‌شود. |
| Secret جاری | اگر `otpHashSecret` تزریق نشود، هر process یک `crypto.randomBytes(32)` مستقل می‌سازد. پس restart کدهای pending آن process را نامعتبر می‌کند و دو replica با secret متفاوت یکدیگر را verify نمی‌کنند. آزمون‌ها secret تزریقی دارند. |
| مقایسه | digestهای hex به Buffer تبدیل و با `crypto.timingSafeEqual` مقایسه می‌شوند، مشروط به طول ۳۲ بایت. |
| ثبت state | `OtpChallenge` شامل `mobileE164`, `purpose`, `codeHash`, `attempts`, `expiresAt`, `consumedAt`, `lockedAt`, `createdAt` است. در مدل فعلی `flowId` یا رابطه با RegistrationIntent دیده نمی‌شود. Enum شامل `PHONE_CHANGE` و `RECOVERY` نیز هست، اما route صدور فعلی فقط `LOGIN` و `SIGNUP` را می‌پذیرد. |

### ۲.۲ درخواست و resend

- `POST /api/auth/request-otp` شماره را normalize می‌کند. purpose پیش‌فرض `LOGIN` است؛ تنها `LOGIN` و `SIGNUP` پذیرفته می‌شوند.
- limiterهای فعلی fixed-window و process-local هستند؛ window پیش‌فرض ۶۰ ثانیه و حدها **IP+phone = ۵، phone = ۵، IP = ۲۰** در همان window است. هر سه bucket برای هر درخواست ارزیابی می‌شوند و در رد شدن، `Retry-After` بر پایهٔ بیشترین زمان باقی‌مانده برمی‌گردد.
- هر limiter یک `Map` مستقل با حداکثر ۱۰٬۰۰۰ entry در هر process دارد؛ prune دوره‌ای انجام می‌شود، ولی داده بین replicaها مشترک نیست، با restart پاک می‌شود و با چند worker حدها تجمیع نمی‌شوند. سقف entry نیز در حالت پر بودن می‌تواند درخواست کلید تازه را موقتاً رد کند.
- هر فراخوانی پذیرفته‌شده کد و challenge تازه می‌سازد. در transaction، با PostgreSQL advisory lock بر اساس `phone:purpose`، challengeهای پیشین همان شماره و همان purpose که نه consumed و نه locked هستند consumed می‌شوند. پس از commit، SMS adapter فراخوانی می‌شود. درخواست purpose دیگر با این updateMany باطل نمی‌شود.
- در UI countdown برابر ۶۰ ثانیه وجود دارد، اما در server برای resend cooldown یا max-resend مستقل از همان request limiter مشاهده نشد. کاربر/API می‌تواند با رعایت limiter فعلی درخواست تازه بدهد.
- `sendOtp` پس از transaction اجرا می‌شود؛ اگر adapter خطا دهد، route `503 otp_delivery_unavailable` می‌دهد ولی challenge جدید و مصرف challenge قبلی پیش‌تر commit شده‌اند. در مخزن، SMS adapter صریحاً mock-only است و server برای محیط بیرون از development/test از آن استفاده را رد می‌کند؛ پیامک واقعی/هزینه/latency وجود ندارد.
- verify-by-IP یا verify-by-phone limiter در route فعلی مشاهده نشد.

### ۲.۳ Verify، مصرف، lockout و concurrency

- verify فقط `challengeId` معتبر و code شش‌رقمی را از body می‌گیرد؛ challenge را با ID از DB می‌خواند. body فعلی `phone`, `purpose` یا `intent` را برای تصمیم‌گیری استفاده نمی‌کند؛ فیلد اضافهٔ ارسالی از client نیز در این handler نادیده گرفته می‌شود.
- challenge ناموجود یا consumed پاسخ `400 invalid_or_consumed_challenge` می‌دهد؛ expiry (`expiresAt <= now`) پیش از lock بررسی و `410 otp_expired` برمی‌گرداند؛ challenge locked یا با attempts به سقف رسیده `423 otp_locked` است.
- کد اشتباه در transaction، اگر state هنوز با attempts خوانده‌شده منطبق باشد، attempts را یکی زیاد می‌کند و `auth.otp.failure` می‌نویسد. پنجمین خطا `lockedAt` را ثبت، `auth.otp.locked` را نیز می‌نویسد و `423 otp_locked` می‌دهد؛ خطاهای پیشین `401 invalid_otp` و `attemptsRemaining` می‌دهند. اگر state هم‌زمان عوض شده باشد، `409 challenge_state_changed` می‌آید.
- کد درست، challenge را با شرط‌های state/attempt/expiry در transaction مصرف می‌کند و سپس user/session و `auth.login.success` را همان transaction ثبت می‌کند. آزمون موجود برای دو verify درست هم‌زمان انتظار یک `200`، یک `409` و فقط یک session دارد. استفادهٔ مجدد ترتیبی از challenge مصرف‌شده از pre-check با 400 رد می‌شود.
- **یافتهٔ مهم concurrency:** مقایسهٔ کد اشتباه پیش از transaction انجام می‌شود و update تلاش با `attempts` خوانده‌شده compare-and-set است. در موجی از verifyهای اشتباه هم‌زمان، فقط update برنده attempts را زیاد می‌کند؛ سایر درخواست‌هایی که state قدیمی دیده‌اند `409` می‌گیرند و به attempts اضافه نمی‌شوند، هرچند کدشان مقایسه شده است. بنابراین شمارندهٔ پنج تلاش فعلی را نباید به‌تنهایی تضمین ضد brute-force هم‌زمان دانست. آزمون parallel-success موجود این حالت parallel-wrong را نمی‌پوشاند.

### ۲.۴ Purpose و business flow فعلی

| لایه | مشاهدهٔ واقعی |
|---|---|
| Cryptographic binding | purpose، challenge ID و phone canonical در ورودی HMAC هستند؛ digest یک challenge برای phone/purpose/code دیگر match نمی‌شود. این binding ویژگی رمزنگاری دادهٔ ذخیره‌شده است. |
| Endpoint verify | handler عمومی purpose یا intent مورد انتظار caller را دریافت/تأیید نمی‌کند؛ بر purpose ذخیره‌شده در challenge اعتماد می‌کند و بعد همان منطق را اجرا می‌کند. HMAC به‌تنهایی جلوی استفاده از challenge `SIGNUP` در همان business handler را نمی‌گیرد. |
| `LOGIN` | challenge با `LOGIN` ساخته می‌شود، اما verify برای شمارهٔ ناشناخته user جدید با status=`ACTIVE` و role=`APPLICANT` می‌سازد. برای شمارهٔ موجود، همان handler نشست صادر می‌کند. پس رفتار فعلی Login فقط «ورود به حساب موجود» نیست. |
| `SIGNUP` | purpose در HMAC و رکورد challenge ذخیره می‌شود، اما handler پس از verify به purpose branch نمی‌کند. نتیجهٔ شمارهٔ ناشناخته/موجود همان مسیر عمومی بالاست؛ registration intent، role انتخابی، profile و Terms به challenge bind نشده‌اند. |
| Resend | صدور دوباره، challenge قدیمی همان phone+purpose را باطل می‌کند؛ purpose دیگر مستقل می‌ماند. این جایگزین challenge است، نه enforcement یک business flow یا intent. |
| نتیجهٔ محصولی | D-04 Option C جداکردن Register/Login را در سطح محصول تصویب کرده، ولی کد فعلی هنوز آن جدایی را enforce نمی‌کند. این سند هیچ تغییر legacy را مجاز نمی‌کند. تا migration و پذیرش رسمی، route و رفتار فعلی حفظ می‌شود؛ طرح جدید باید نسخه‌دار باشد. |

OTP فقط کنترل دسترسی به شمارهٔ موبایل را نشان می‌دهد؛ **هویت قانونی/KYC را ثابت نمی‌کند**. در طراحی آینده، Login فقط حساب و roleهای موجود را بازیابی کند؛ Register فقط پس از OTP معتبر برای شمارهٔ تازه و RegistrationIntent معتبر یک حساب/role مجاز بسازد. شمارهٔ موجود در Register نباید user تکراری بسازد یا role بگیرد. این اصول با Option C و قیود FP-005 هم‌راستاست، اما API/schema و اجرای آن هنوز gated است.

### ۲.۵ Audit و آزمون‌های موجود

- برای هر کد اشتباه `auth.otp.failure`، برای پنجمین خطا `auth.otp.locked` و برای احراز موفق `auth.login.success` (با `purposeCode` چالش) ثبت می‌شود. audit mutationها در transaction مربوطه است.
- `api/audit.js` IP را با SHA-256 ساده hash می‌کند؛ OTP در event نوشته نمی‌شود. در مسیرهای بررسی‌شده، رویداد OTP audit مجزایی برای صدور/resend، expire، replay/consumed، رد 429 یا failure ارسال SMS مشاهده نشد. این گزاره دربارهٔ eventهای OTP در این call siteها است و ادعای نبود هر نوع access log عمومی نیست.
- آزمون‌های موجود در `api/auth.test.js` expiry، lock threshold قابل پیکربندی، محدودیت‌های request، parallel issuance و parallel verify موفق را پوشش می‌دهند؛ UI testها cooldown شصت‌ثانیه‌ای را می‌سنجند. تست cross-purpose/intent، verify limiter مشترک، cooldown سمت سرور، max resend، Redis outage و parallel wrong guesses در بازبینی پیدا نشد. هیچ‌یک در FP-006 اجرا نشده است.

## ۳. سابقهٔ پیشنهاد D-07 و وضعیت پس از FP-006.1 و FP-006.2

> **یادداشت FP-006.3:** ستون «Proposed» جدول زیر پس از FP-006.2 همان policy مصوب محصول است؛ برچسب «Proposed» تاریخی است، نه پیشنهادِ باز. اجرا همچنان NOT AUTHORIZED است.

در `FP004_SECURITY_DECISIONS.md`/Resolution، گزینهٔ قبلیِ **تأییدنشده** شامل TTL=۱۲۰ ثانیه، ۵ خطا، cooldown=۶۰ ثانیه، ۵ درخواست به‌ازای phone در ساعت، ۲۰ به‌ازای IP در ساعت، و ۳۰ verify به‌ازای IP در ۱۰ دقیقه بود. این اعداد policy مصوب نبودند.

FP-006 اولیه توصیه کرد ۵ تلاش، cooldown=۶۰s، request phone=۵/h، IP=۲۰/h و verify IP=۳۰/۱۰m حفظ شود؛ TTL=۱۸۰s، IP+phone، حداکثر resend، عمر flow، verify pair و قفل تجمیعی phone+purpose نیز به proposal افزوده شدند. FP-006.1 دستور داد **همهٔ مقادیر به‌جز قفل phone+purpose** در خط مبنای پیشنهاد اصلاح‌شده باقی بمانند. قفل تجمیعی ۱۰ خطا/۱۵m→۱۵m رد شد و جایگزین منبع-scoped در بخش بعد/`FP006_CTO_REVIEW_RESOLUTION.md` ثبت شده است. گزینهٔ تاریخی ۱۲۰s و پیشنهاد ۱۸۰s از هم متمایزند؛ عددهای D-07 پیش از FP-006.2 منتظر تصمیم Product Owner بودند و اکنون در سطح محصول تأیید شده‌اند (اجرا مجوز جداگانهٔ CTO می‌خواهد).

| تصمیم | Current | Proposed | دلیل، ریسک و اثر UX |
|---|---|---|---|
| TTL challenge | ۳۰۰s | ۱۸۰s | پنجرهٔ حدس/سرقت کوتاه‌تر؛ ولی پیامک دیررس یا ورود دستی را سخت‌تر می‌کند. mock فعلی دادهٔ تحویل ندارد. |
| attempt budget | ۵ خطای اشتباه/challenge، process مستقل ندارد؛ race هم‌زمان می‌تواند شمارش را دور بزند | ۵ خطا/challenge با شمارش serial/اتمیک | حفظ مقدار آشنا؛ پنج حدس از فضای ۹۰۰٬۰۰۰ کد تقریباً `5/900,000` احتمال حدس تصادفی برای یک challenge است، نه تضمین در برابر چند challenge/parallelism. نیازمند aggregate limits است. |
| cooldown | فقط UI=۶۰s؛ server cooldown جدا ندارد | ۶۰s server-side، per phone و بین purposeها | جلوگیری از دور زدن UI با API/چند tab؛ یک resend فوری پس از درخواست ناموفق را محدود می‌کند. |
| max resend | بدون سقف flow مستقل | ۳ بار در ۱۵ دقیقه؛ حداکثر ۴ صدور با درخواست اول | کنترل هزینه و SMS abuse؛ دریافت ناموفق چهار پیام راه خودکار بیشتری ندارد و ممکن است نیازمند صبر/پشتیبانی شود. |
| عمر flow | فیلد/flow مستقل مشاهده نشد | ۱۵ دقیقهٔ غیرقابل‌تمدید از شروع OTP | intent ثبت‌نام را محدود و از reuse دیرهنگام جلوگیری می‌کند؛ فرم طولانی یا interrupted flow باید از نو آغاز شود. ثبت‌نام ناتمام ممکن است به schema/retention design نیاز داشته باشد. |
| Request phone | ۵ در ۶۰s، local | ۵ در ۶۰min، across purpose/IP | کاهش شدید هزینه/abuse؛ در ساعات شلوغ می‌تواند کاربر واقعی را تا reset پنجره متوقف کند. |
| Request IP | ۲۰ در ۶۰s، local | ۲۰ در ۶۰min، across numbers | کاهش flood از یک مبدأ؛ NAT، دانشگاه/اداره یا خانواده‌های پشت IP مشترک ممکن است false positive ببینند. |
| Request IP+phone | ۵ در ۶۰s، local | ۵ در ۶۰min، across purpose | هزینه/حملهٔ یک pair را محدود می‌کند؛ با quota phone/IP ترکیب شود تا کاربر برای retry بیش از حد محدود نشود. |
| Verify IP | limiter در مسیر verify مشاهده نشد | ۳۰ در ۱۰min | سقف سراسری برای حمله از یک IP؛ proxy/IP extraction اشتباه می‌تواند همهٔ کاربران پشت NAT را محدود کند. |
| Verify IP+phone | limiter مشاهده نشد | ۱۰ در ۱۵min | در برابر موج حدس روی یک شماره، حتی با چند challenge؛ هر submission معتبر از نظر ساختار شمرده شود. |
| Phone lockout | تا قفل همان challenge پس از ۵ خطا؛ قفل تجمیعی phone-wide مشاهده نشد | **تاریخچهٔ FP-006 اولیه؛ در FP-006.1 رد شد:** ۱۰ خطا/۱۵min → ۱۵min قفل phone+purpose | جایگزین CTO: بدون قفل سراسری phone/account؛ ۵ خطا همان challenge را در PostgreSQL قفل کند و Verify quota به IP/IP+phone محدود بماند. Pair/IP همچنان می‌توانند منبع خود را موقتاً محدود کنند؛ ریسک NAT و phone request quota باقیمانده است. |
| Concurrent verify | درست: transaction تک‌مصرف؛ اشتباه: مقایسه قبل از transaction و احتمال کم‌شماری حدس‌های هم‌زمان | serialize روی ردیف challenge؛ هر خطای پذیرفته‌شده پیش از پاسخ در budget ثبت شود؛ مصرف و session در یک transaction | حملهٔ parallel و race ایجاد session را می‌بندد؛ row lock کمی contention per challenge ایجاد می‌کند. PostgreSQL منبع حقیقت باقی می‌ماند. |
| HMAC key | default تصادفی مستقل در هر process؛ restart/replica مشکل | key مشترک ۳۲-byte+، current/previous؛ no-default در production | cross-replica verify قابل اتکا می‌شود؛ توزیع/rotation key و compromise پیامد عملیاتی دارد. D-11 روش را تأیید کرده، نه محل secret یا خرید را. |
| Flow/intent binding | فیلد/رابطهٔ flow مشاهده نشد؛ verify generic | challenge به flow ID + phone canonical + purpose + intent مرجع bind شود؛ دادهٔ intent server-side منبع تصمیم باشد | جلوگیری از تعویض شماره، role، Terms یا purpose بین صدور و verify؛ نیاز به D-02/API و طراحی schema/versioning دارد. |

### ۳.۱ رفتار پیشنهادی Register/Login/resend در نسخهٔ آینده

این بند **طراحی پیشنهادی** است، نه تغییر route legacy:

1. برای Login، intent=`LOGIN` باید به حساب موجود resolve شود و هرگز user/role/profile جدید نسازد. شمارهٔ ناموجود پیش از proof افشا نشود؛ پس از verify نیز ایجاد حساب به Login انجام نشود.
2. برای Register، `SIGNUP` باید به RegistrationIntent server-side معتبر متصل باشد. شماره، purpose، intent، role allowlist، نسخهٔ Terms و data reference در flow ثابت بمانند. OTP فقط mobile control را تأیید کند؛ KYC جداست.
3. اگر phone از قبل به user تعلق دارد، ثبت‌نام نباید user تکراری یا role اضافه بسازد؛ کاربر به Login هدایت شود. Option C در سطح محصول مصوب است؛ wire behavior و statusها هنوز به D-02 وابسته‌اند.
4. Verify در مسیر نسخه‌دار باید `expectedPurpose` و intent را از route/session/state معتبر بررسی کند؛ صرف وجود purpose در HMAC کافی نیست. code/challenge مربوط به Login نباید registration را نهایی کند و برعکس.
5. resend همان flow/phone/purpose را حفظ کند؛ body تازه نتواند phone، role، Terms یا intent را تغییر دهد. صدور کد جدید، challenge پیشین همان flow را یک‌بارمصرف/غیرقابل‌استفاده کند و شمارندهٔ resend را زیاد کند. purposeهای دیگر نیز نباید راه دور زدن phone-wide quota شوند.
6. اگر OTP delivery fail شد، response نباید کد یا secret افشا کند؛ state قبلی و challenge تازه باید با semantics صریح و قابل retry مدیریت شوند. چون SMS adapter فعلی mock-only است، این حالت پیش از provider واقعی باید طراحی و تست شود.

### ۳.۲ Secret، rotation و دادهٔ حساس

- روش D-11 مصوب: secret مشترک بین replicaها و key ring دوگانهٔ current/previous؛ issue فقط با current و verify با هر دو، constant-time. startup production بدون secret معتبر باید fail-fast باشد؛ default `randomBytes(32)` per process برای تولید مناسب نیست.
- این سند برای برنامه‌ریزی چرخهٔ عملیاتی، rotation هر ۹۰ روز را **پیشنهاد** می‌کند. secret از CSPRNG و حداقل ۳۲ بایت؛ محل نگهداری/تزریق فقط پس از انتخاب میزبان و secret store تعیین شود. هیچ مقدار secret در Git، DB، log، Redis key یا client قرار نگیرد.
- Rotation بدون KID در `OtpChallenge`: ابتدا تمام replicaها باید dual-verify capable و K2 را دریافت کرده باشند؛ سپس generation به K2 flip شود. previous دست‌کم `max(10 دقیقه، TTL مصوب + حداکثر rollout/clock skew مشاهده‌شده)` از آخرین صدور با K1 نگه داشته شود. چون ستون key ID وجود ندارد، نگه‌داری چند کلید قدیمی/rotation نامحدود بدون migration راهکار این سند نیست.
- در compromise، previousِ compromised را برای سازگاری نگه ندارید؛ challengeهای pending وابسته به کلید قبلی invalidate و resend لازم شود. با schema بدون KID پاک‌سازی selective ممکن نیست؛ این پیامد باید در runbook ثبت شود.
- Redis rate store نباید کد خام، secret، full phone یا token بگیرد. phone/IP keyها pseudonymous/HMAC‌شده، محدود به purpose/namespace لازم و TTLدار باشند؛ key-HMAC جدا از OTP-HMAC ترجیح داده می‌شود.

## ۴. Redis / shared rate store — امنیت، هزینه، تاب‌آوری و ایران

**نتیجه:** برای چند process/replica، `Map` محلی کافی نیست. معماری shared rate store با D-10 تأیید شده، اما Redis هنوز فقط candidate است. هیچ سرویس/پلن/اکانت/کلیدی خریداری یا فعال نشده و در FP-006 امکان‌سنجی اتصال واقعی از ایران انجام نشده است.

| گزینه/موضوع | مزیت | ریسک/هزینه و شرط |
|---|---|---|
| `Map` فعلی | ساده و بدون سرویس/هزینهٔ بیرونی | limit با replica و restart reset می‌شود؛ نرخ واقعی کل سرویس را کنترل نمی‌کند. برای production multi-instance کافی نیست. |
| Redis مدیریت‌شده | شمارندهٔ مشترک، TTL و script اتمیک؛ بار count را از PostgreSQL جدا می‌کند | وابستگی شبکه/provider، هزینهٔ ماهانه/HA/monitoring، دسترسی/پرداخت/قرارداد/اقامت داده و latency از ایران نامعلوم؛ provider یا region انتخاب نشده است. |
| Redis self-host | امکان استقرار در شبکهٔ private همان میزبانِ انتخابی و کنترل بیشتر بر location | صفرهزینه نیست: patching، TLS/ACL، HA/failover، alert، backup/recovery و on-call نیاز دارد. میزبان یا شبکهٔ عملیاتی انتخاب نشده است. |
| PostgreSQL counters | سرویس جدید لازم ندارد و state می‌تواند durable/قابل audit باشد | جدول/index/migration، hot row، write amplification و فشار بر DB احراز هویت؛ باید load/performance و transaction design تأیید شود. |
| Redis outage/failover | rate counters ephemeral هستند؛ RDB/AOF را می‌توان با نیاز durability تنظیم کرد | replication Redis به‌صورت پیش‌فرض asynchronous است؛ failover ممکن است آخرین counterهای تأییدشده را از دست بدهد یا limiter را موقتاً reset کند. challenge consumption و attempts هر challenge باید در PostgreSQL بماند؛ Redis منبع حقیقت آن‌ها نیست. |

### ۴.۱ طرح فنی پیشنهادی (اجرا نشده)

- هر سه bucket درخواست phone/IP/IP+phone در یک operation اتمیک بررسی و به‌روزرسانی شوند. برای چند-bucket و cooldown از Lua/script اتمیک یا معادل transactional استفاده شود؛ `INCR` و `EXPIRE` جداگانه race ایجاد می‌کنند. در Redis Cluster، key placement/slot و محدودیت script باید پیش از اجرا سنجیده شود.
- verify rate limit هم shared باشد؛ attempt counter هر challenge و مصرف نهایی در PostgreSQL بماند. هیچ مسیر fail-open به limiter process-local نداشته باشیم.
- اگر store لازم برای تصمیم auth در دسترس نیست، صدور SMS و verify با پاسخ موقتِ سرویس unavailable متوقف شوند؛ limit دور زده نشود. این fail-closed می‌تواند login را هنگام اختلال Redis متوقف کند، بنابراین monitoring، timeout و recovery لازم است.
- فقدان counter پس از failover می‌تواند پنجره‌ای از quota را از دست بدهد. challenge-level پنج تلاش durable در DB همچنان باید پابرجا بماند. FP-006.1 قفل phone-wide را رد کرده است؛ اگر در آینده counter تجمیعی دیگری برای تحلیل abuse یا کنترل جدید پیشنهاد شود، تصمیم جداگانه لازم دارد و نباید بی‌صدا به phone-wide lockout تبدیل شود.
- private network only؛ Redis را public اینترنت نکنید؛ TLS و ACL least privilege؛ runtime API فقط command/key namespace لازم را داشته باشد؛ اتصال/secret در log نرود. `trustProxy`/CIDRهای مورداعتماد و منبع `request.ip` باید با topology واقعی مشخص شوند؛ هدر X-Forwarded-For از client نامعتبر نباید مبنای limit باشد.

### ۴.۲ قابلیت و هزینه از ایران — محدودیت نتیجه‌گیری

- صفحهٔ رسمی regionهای Redis Cloud که در این ممیزی بررسی شد Iran را در فهرست نداشت؛ Bahrain و UAE و برخی گزینه‌های Qatar برای planهای مشخص دیده می‌شدند و صفحه برای AWS `me-central-1` وضعیت موقتاً unavailable نشان می‌داد. این فهرست متغیر است و فقط regionهای همان offering را بیان می‌کند؛ **نه** دسترسی شبکه از Nuremberg/ایران، نه availability برای کاربر ایرانی، نه مجازبودن حقوقی/تحریمی و نه امکان پرداخت را اثبات می‌کند.
- صفحهٔ قیمت رسمی در زمان بررسی Free تا ۳۰MB و Essentials از حدود ۵ دلار در ماه را نمایش می‌داد؛ این فقط عدد راهنمای صفحه است، quote یا هزینهٔ عملیاتی نیست. region، اندازه، HA، support، egress، مالیات و حداقل plan هزینه را تغییر می‌دهند. بدون بار، cardinality، provider و region نمی‌توان بودجهٔ قابل اتکا داد.
- تصمیم عملی فعلاً: خرید/فعال‌سازی ممنوع؛ ابتدا مالک زیرساخت/حقوقی دسترسی، residency، پرداخت، latency و failure mode را بررسی کند. PostgreSQL atomic counters نیز فقط گزینهٔ جایگزین پس از طراحی/تأیید migration و load test است.

## ۵. ریسک‌ها و کاهش ریسک پیشنهادی

| ریسک | شدت/اثر | کاهش ریسک پیشنهادی |
|---|---|---|
| شش رقم entropy محدود دارد | High: حدس در چند challenge یا موازی‌سازی | شمارش اتمیک در PostgreSQL، قفل همان challenge پس از ۵ حدس، Verify IP/pair، shared limiter و alert؛ parallel-wrong test چند replica اجباری. Phone-wide lockout در FP-006.1 رد شده است. |
| limiter و HMAC key process-local | High در multi-instance | shared rate store و key مشترک؛ D-10/D-11 را با cross-replica acceptance test ثابت کنید. |
| generic handler، purpose را به business intent enforce نمی‌کند | High: Register/Login semantics مخلوط | flow/version جدید با intent/purpose server-side و آزمون ضد cross-flow؛ legacy تا مهاجرت و پذیرش رسمی حفظ شود. |
| parallel wrong guesses به شمارنده اضافه نمی‌شوند | High: budget پنج تلاش در burst قابل اتکا نیست | مقایسه/مصرف challenge را روی row lock/transaction serialize کنید؛ هر حدس پذیرفته‌شده در DB بودجه بگیرد. |
| قفل challenge و quotaهای source-scoped هنوز می‌توانند اصطکاک/DoS محدود بسازند | Medium: همان challenge با ۵ خطا قفل می‌شود؛ IP+phone/NAT یا phone send quota ممکن است موقتاً کاربر را محدود کند | قفل phone-wide رد شده است؛ Verify cap فقط IP/IP+phone باشد و تا پایان rolling window همان source محدود بماند؛ challenge قبلی در درخواست 429 باطل نشود؛ false-positive و phone quota پایش و با Product Owner بازبینی شود. |
| TTL ۱۸۰s بدون SLA واقعی پیامک | Medium: تأخیر باعث انقضا/resend می‌شود | ۱۸۰s در FP-006.2 مصوب محصول است، اما هنوز اعمال نشده و SLA ندارد؛ پس از provider واقعی، p95 delivery و completion funnel طبق شرط بازبینی (resolution §۱۱.۳) گرفته شود و هر تغییر عدد با تصمیم جدید PO و بررسی CTO باشد. |
| Redis outage/failover | High availability؛ fail-open امنیت را کم می‌کند، fail-closed login را می‌بندد | fail-closed، alert، recovery drill و DB attempt state durable؛ هزینه/تاب‌آوری provider انتخابی را قبل از production بسنجید. |
| Audit coverage محدود | Medium: دشواری تشخیص ارسال/limit/replay abuse | eventهای حداقلی lifecycle/denial و متریک‌های aggregate اضافه‌کردن را قبل از implementation طراحی کنید؛ OTP، کد، secret و شمارهٔ کامل log نشوند. IP-hash فعلی ساده است؛ طراحی audit/privacy با Security review شود. |
| SMS provider و تعرفه/دسترسی ایران نامعلوم | High تجاری/عملیاتی | quote، شرایط دسترسی/پرداخت، delivery SLA و data handling بررسی؛ تا قبل از approval هیچ provider خریداری/فعال نشود. |

## ۶. ماتریس تست پیشنهادی (طراحی شده؛ اجرا نشده)

| ID | حوزه/وضعیت | سناریو | انتظار پذیرش برای نسخهٔ هدف |
|---|---|---|---|
| OTP-01 | Verify؛ موجود/گسترش | challenge معتبر و کد درست | challenge فقط یک‌بار مصرف؛ برای Login موجود یک session ساخته شود؛ هیچ OTP/secret در response، log یا audit نباشد. binding جدید باید جدا اضافه شود. |
| OTP-02 | Invalid؛ موجود/گسترش | کد اشتباه ۱ تا ۴، سپس پنجمین خطا | هر خطای پذیرفته‌شده دقیقاً یک attempt اتمیک حساب شود؛ ۱–۴ رد، پنجم challenge را lock کند؛ audit failure/lock درست و بدون code باشد. تست فعلی threshold=۳ را با override می‌سنجد؛ threshold پیشنهادی ۵ باید افزوده شود. |
| OTP-03 | Expiry؛ موجود/گسترش | verify قبل از expiry و دقیقاً در/پس از `expiresAt` | پیش از expiry در صورت کد درست قابل قبول؛ از لحظهٔ `now >= expiresAt` رد؛ نه session/user/role جدید. تست فعلی انقضای چالش را می‌سنجد؛ مرز دقیق و TTL هدف ۱۸۰s باید افزوده شود. |
| OTP-04 | Consumed/replay؛ جدید | پس از verify موفق همان challenge دوباره ارسال شود | verify دوم هرگز session جدید نسازد؛ challenge consumed بماند؛ پاسخ عمومی reject؛ legacy golden test وضعیت 400 فعلی را حفظ کند. UI فعلی فقط متن حالت consumed/replaced را می‌سنجد؛ API replay test دیده نشد. |
| OTP-05 | Parallel correct؛ موجود/گسترش | دو verify صحیح هم‌زمان از دو connection/process | دقیقاً یک success، یک مصرف و یک session؛ loser هیچ side effect تکراری نسازد. تست فعلی یک 200/یک 409 را در یک app انتظار دارد؛ اجرای دو process/shared DB باید افزوده شود و status نسخهٔ جدید مطابق D-02 باشد. |
| OTP-06 / FP006-PWG-01 | **Parallel wrong؛ test اختصاصی چند replica** | دو replica مستقل، یک PostgreSQL، Redis مشترک و shared OTP key؛ challenge با attempts=0؛ ۲۰ کد اشتباه یکتا از barrier هم‌زمان، ۱۰ Verify از IP-A و ۱۰ از IP-B (در quotaهای ۱۰/pair و ۳۰/IP) | DB دقیقاً `attempts=5`, `lockedAt != null`; فقط ۵ HMAC comparison و ۵ `auth.otp.failure` + یک `auth.otp.locked`; هیچ session/login success، `409` ناشی از stale CAS یا بیش از ۵ guess بررسی‌شده. انتظار legacy با verifier serial: ۴×401 و ۱۶×423. Redis فقط IP/pair counts را نگه دارد. تست طراحی شده و اجرا نشده است. |
| OTP-07 | Request quota؛ جدید | از یک IP+phone درخواست‌ها را در پنجرهٔ لغزان بفرستید؛ سپس purpose را عوض کنید | ۵ درخواست phone، ۲۰ IP و ۵ IP+phone در ۶۰ دقیقه؛ درخواست بعدی بر اساس هر bucket محدود و `Retry-After` درست؛ تغییر LOGIN/SIGNUP quota را reset نکند. |
| OTP-08 | Verify quota؛ جدید | ۳۱ verify از یک IP در ۱۰ دقیقه و ۱۱ verify برای pair در ۱۵ دقیقه | سقف ۳۰/IP/10m و ۱۰/IP+phone/15m در چند process یکسان اعمال شود؛ invalid و valid request طبق تعریف شمارش شوند؛ limit را دور نزنند. |
| OTP-09 | Server cooldown/resend؛ جدید | درخواست اول، resend پیش از ۶۰s، سپس در موعد؛ چهارمین resend | پیش از cooldown صدور/SMS دوم نشود و Retry-After برگردد؛ تا ۳ resend در flow پذیرفته شود؛ resend چهارم رد؛ code قبلی پس از جایگزینی کار نکند. |
| OTP-10 | Flow expiry؛ جدید | تا ۱۵ دقیقه resendها انجام شوند و بعد intent/challenge را verify کنند | flow از شروع ۱۵min ثابت بماند؛ resend آن را تمدید نکند؛ پس از انقضا هیچ account/session/role/consent ساخته نشود؛ دادهٔ موقت طبق retention مصوب پاک/غیرفعال شود. |
| OTP-11 | Cross-purpose business flow؛ gap | challenge `LOGIN` را برای finalize کردن Register و `SIGNUP` را برای Login ارائه کنید | هر دو در route/use case نامنطبق رد؛ هیچ account، role، profile یا session side effect؛ HMAC purpose-binding به‌تنهایی جای assertion business flow را نگیرد. |
| OTP-12 | Phone/intent tampering؛ gap | پس از صدور، phone، intent ID، role یا Terms version در client body تغییر کند | server فقط intent/phone/role/Terms ذخیره‌شده و معتبر را بپذیرد؛ تغییر یا reuse از flow دیگر رد؛ هیچ duplicate account یا grant ساخته نشود. |
| OTP-13 | D-04 semantics؛ جدید | `LOGIN` برای شمارهٔ ناموجود؛ `SIGNUP` برای شمارهٔ موجود | Login user نسازد؛ Register برای phone موجود user تکراری نسازد و role اضافه نکند؛ کاربر به flow درست هدایت شود؛ OTP به معنی KYC نشود. |
| OTP-14 | Purpose-specific replacement؛ موجود/گسترش | درخواست‌های موازی یک phone+LOGIN و سپس phone+SIGNUP | داخل همان purpose فقط challenge آخر active؛ قفل DB issuance بین processها برقرار؛ flowهای مختلف به‌طور تصادفی به intent دیگر bind نشوند و quota کلی phone مشترک باشد. |
| OTP-15 | Multi-instance key rotation؛ جدید | صدور روی replica A و verify روی B؛ سپس rotation K1→K2 | همهٔ replicaها با key مشترک verify کنند؛ previous تا overlap مصوب کار کند؛ پس از overlap/در compromise، challengeهای K1 مطابق runbook رد شوند؛ secret در fixture/log دیده نشود. |
| OTP-16 | Redis unavailable/failover؛ جدید | rate store قطع/timeout یا restart/failover | request/verify در نبود store fail-closed؛ SMS/جلسه صادر نشود؛ alert/recovery مشخص؛ PostgreSQL consumed/attempt state از دست نرود. reset counter به‌عنوان تضمین امنیتی پذیرفته نشود. |
| OTP-17 | SMS failure؛ جدید | adapter/provider ارسال را پس از ساخت challenge رد کند | پاسخ کد را افشا نکند؛ challenge/previous challenge state طبق contract یکسان و قابل retry باشد؛ event/metric خطای delivery ثبت شود؛ session ساخته نشود. |
| OTP-18 | Audit/privacy؛ موجود/گسترش | request، resend، 429، invalid، expired، consumed/replay، lock و success | failure/lock/success فعلی regression شوند؛ proposal lifecycle/denial events با حداقل metadata قابل بازبینی باشد؛ OTP، raw phone، secret، code و request body در audit/log نباشند. |

برچسب «موجود/گسترش» فقط می‌گوید بخشی از assertion در فایل تست فعلی دیده شده است، نه اینکه همهٔ معیارها اجرا/پاس شده باشند. تست‌های marked جدید باید پس از تصمیم‌ها و مجوز implementation اضافه شوند. Integrationهای PostgreSQL/Redis باید روی محیط test اختصاصی اجرا شوند؛ هیچ تستی در FP-006 اجرا نشده است.

## ۷. تصمیم‌های لازم از Product Owner و CTO

### Product Owner — بستن D-07

> **به‌روزرسانی FP-006.2:** موارد ۱–۳ و ۵ در سطح محصول بسته شدند (TTL=180s، thresholdها/UX پیشنهادی، request/verify limits و رد قفل phone+purpose)؛ مورد ۴ به شرط بازبینی پس از اتصال SMS واقعی منتقل شد. متن زیر به‌عنوان تاریخچهٔ پرسش‌ها حفظ می‌شود. مجوز اجرای CTO همچنان لازم است.

1. انتخاب TTL نهایی: توصیهٔ FP-006 برابر ۱۸۰s است؛ ۱۲۰s گزینهٔ قبلی و ۳۰۰s current هستند. چون SMS واقعی نداریم، انتخاب فعلی به‌معنی پذیرش trade-off UX است و پس از مشاهدهٔ SLA بازبینی شود.
2. تأیید یا رد ۵ خطا/challenge، cooldown server-side=۶۰s، حداکثر ۳ resend، flow expiry=۱۵m و نحوهٔ پیام/راه پشتیبانی.
3. تأیید request limits (۵ phone/h، ۲۰ IP/h، ۵ pair/h) و verify limits (۳۰ IP/10m، ۱۰ pair/15m). قفل تجمیعی phone+purpose (۱۰ خطا/۱۵m → ۱۵m) در FP-006.1 رد شده و دیگر روی میز تأیید نیست؛ جایگزین challenge-scoped و quotaهای IP/IP+phone برای پذیرش PO گذاشته شده‌اند. به‌ویژه ریسک باقیماندهٔ NAT، phone send quota و اصطکاک عمدی/غیرعمدی روشن شود.
4. انتخاب هزینه/فunnel هدف SMS و معیار بازنگری thresholdها بعد از provider واقعی. هیچ قیمت واقعی، provider یا سقف هزینه در این ممیزی تأیید نشده است.
5. Option C برای D-04 قبلاً در سطح محصول مصوب است و باز نمی‌شود؛ flowهای دقیق و business acceptance در FP-005 هستند. OTP به‌تنهایی KYC نیست و duplicate user/role assignment ممنوع می‌ماند.

### CTO/Security — شروط فنی و gate اجرا

1. تأیید الگوریتم shared limits، atomicity، trusted proxy boundary، fail-closed بودن و پذیرش اثر availability؛ D-10 فقط معماری shared store را تأیید کرده، نه خرید Redis یا انتخاب provider.
2. تأیید اصلاح concurrency verifier: شمارش هر حدس زیر row lock/transaction و تست parallel-wrong؛ Redis منبع حقیقت مصرف/attempt challenge نشود.
3. تأیید key lifecycle پیشنهادی (۹۰ روز و overlap minimum ۱۰min یا مدت بیشتر طبق rollout/clock skew)، emergency invalidation و محل secret. D-11 روش current/previous را تأیید کرده، نه secret manager یا provisioning.
4. بستن D-02/OpenAPI و طراحی versioned intent/purpose/RegistrationIntent، status/error و حفظ بی‌تغییر routeهای legacy تا migration و پذیرش رسمی.
5. صدور مجوز کتبی جدا برای هر تغییر code/package/schema/migration/service/test/deploy. تا آن زمان، وضعیت Planning می‌ماند و هیچ proposal در این سند policy تولیدی/اجراشده محسوب نمی‌شود. (FP-006.2: تصمیم محصول D-07 بسته شد؛ اما بدون این مجوز، حتی policy مصوب نیز در کد/سرویس اعمال‌شده محسوب نمی‌شود.)

## ۸. منابع فنی بررسی‌شده

منابع Redis زیر برای trade-offهای این سند بررسی شده‌اند؛ availability و قیمت ممکن است عوض شوند:

- [Redis security](https://redis.io/docs/latest/operate/oss_and_stack/management/security/) — محدودکردن دسترسی به شبکهٔ مورداعتماد، ACL و TLS.
- [Redis Lua scripting](https://redis.io/docs/latest/develop/programmability/eval-intro/) و [INCR](https://redis.io/docs/latest/commands/incr/) — script اتمیک برای چند عمل؛ `INCR` و `EXPIRE` جدا می‌توانند race داشته باشند.
- [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/) — replication پیش‌فرض async و امکان از دست‌رفتن writeهای اخیر در failover.
- [Redis persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/) — موازنهٔ RDB/AOF و هزینه/اثر persistence.
- [Redis Cloud supported regions](https://redis.io/docs/latest/operate/rc/supported-regions/) — snapshot بررسی‌شده Iran را فهرست نمی‌کرد؛ این نتیجه، reachability/payment/legal approval را ثابت نمی‌کند.
- [Redis pricing](https://redis.io/pricing/) — snapshot قیمت عمومی فقط indicative است؛ quote/خرید در این مرحله انجام نشده است.

## ۹. وضعیت نهایی FP-006

**D-07 در سطح محصول تأیید شد (FP-006.2) و همچنان در Planning است.** Current و Proposed در این سند جدا شده‌اند؛ اعداد ۱۸۰s/۶۰s/سه resend/quotaها و قفل همان challenge پس از ۵ خطا اکنون policy مصوب محصول‌اند، نه فقط پیشنهاد؛ قفل تجمیعی phone+purpose رد شده است. شرط بازبینی پس از اتصال SMS واقعی (FP006_CTO_REVIEW_RESOLUTION.md §۱۱.۳) پیش از تثبیت نهایی تنظیمات عملیاتی لازم‌الاجراست. D-04 Option C مصوب محصول باقی می‌ماند، ولی مسیرهای legacy تا migration و پذیرش رسمی بدون تغییرند. هیچ تستی اجرا نشده و هیچ source/config/package/schema، Redis/سرویس پولی، secret، commit یا deploy تغییر/فعال نشده است. **اجرا NOT AUTHORIZED است؛ منتظر مجوز اجرایی صریح CTO بمانید.**
