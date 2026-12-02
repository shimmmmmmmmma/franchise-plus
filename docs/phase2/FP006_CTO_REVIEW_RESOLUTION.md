# FP-006.1 / FP-006.2 — نتیجهٔ بازبینی امنیتی CTO و تأیید نهایی Product Owner برای D-07

**پروژه:** FRANCHISE PLUS  
**تاریخ as-of ممیزی FP-006/FP-006.1:** ۲۰۲۶-۱۱-۲۱ — تاریخ درج‌شده/ادعاشدهٔ snapshot ممیزی؛ بدون شاهد مستقل (منشأ و قاعدهٔ نگهداری: `FP004_CTO_REVIEW_RESOLUTION.md` §۲). تغییر نکرده و جایگزین نشده است.  
**وضعیت پروژه:** Planning؛ این سند resolution مستنداتی است، نه مجوز اجرای کد یا راه‌اندازی سرویس.  
**تأیید Product Owner (FP-006.2):** پیشنهاد اصلاح‌شدهٔ D-07 در این سند در سطح محصول تأیید شد — Approved for Product Policy / Planning. **Execution: NOT AUTHORIZED**؛ پیاده‌سازی نیازمند مجوز اجرایی مستقل CTO است.  
**تاریخ ثبت رکورد مستنداتی FP-006.2 (شواهد، نه حدس):** `2026-12-02` — mtime سه سند FP-006 در این تاریخ (UTC) و ساعت runtime ممیزی FP-006.3 نیز `2026-12-02` بود؛ این تاریخِ نوشتنِ رکورد است، نه تاریخ as-of و نه شاهدِلحظهٔ تصمیم Product Owner (تاریخ واقعی تصمیم: بدون شاهد مستقل ادعا نمی‌شود).  
**تاریخ Git:** ندارد — هر سه سند untracked و هرگز commit نشده‌اند (`git log --all` برای این مسیرها خالی)؛ HEAD مخزن `8760829` در `2026-11-26T16:11:29+03:30`. تفکیک کامل: §۱۱.۰ و `FP004_CTO_REVIEW_RESOLUTION.md` §۲.  
**مرجع ممیزی:** `docs/phase2/FP006_OTP_SECURITY_POLICY.md`  
**مرجع تصمیم‌های بالادستی:** `docs/phase2/FP004_CTO_REVIEW_RESOLUTION.md` و `docs/phase2/FP005_REGISTRATION_FLOW_DESIGN.md`  
**منشأ تصمیم:** دستور CTO در FP-006.1. این سند وضعیت Product Owner approval یا مجوز اجرایی را از خودِ آن دستور استنباط نمی‌کند؛ approval در FP-006.2 (§۱۱) جداگانه ثبت شد و مجوز اجرایی همچنان استنباط نشده است.

> FP-006 اولیه به‌عنوان تاریخچه حفظ شده است. این resolution، توصیهٔ اصلاح‌شدهٔ D-07 و مرز تصمیم‌ها را ثبت می‌کند. در زمان FP-006.1 مقادیر امنیتی مورد تأیید CTO تا تصمیم Product Owner policy عملیاتی نبودند؛ **این گیت در FP-006.2 بسته شد** (§۱۱) و اکنون همان مقادیر policy مصوب محصول‌اند، اما اجرا همچنان NOT AUTHORIZED است. D-04 Option C همچنان تصمیم محصولی مصوب است؛ API/schema Freeze، پیاده‌سازی و cutover همچنان گیت جدا دارند.

## ۱. خلاصهٔ نتیجهٔ CTO

1. TTL برابر **۱۸۰ ثانیه** حفظ شود.
2. حداکثر **۵ کد اشتباه در هر challenge**؛ شمارش باید اتمیک باشد.
3. cooldown ارسال مجدد **۶۰ ثانیه، server-side** باشد.
4. سقف **۳ resend در هر flow** حفظ شود.
5. عمر flow **۱۵ دقیقه و غیرقابل تمدید** باشد.
6. سقف درخواست OTP به‌ازای phone/IP/IP+phone مطابق پیشنهاد FP-006 حفظ شود: **۵ phone/۶۰ دقیقه، ۲۰ IP/۶۰ دقیقه، ۵ IP+phone/۶۰ دقیقه**.
7. سقف Verify مطابق FP-006 حفظ شود: **۳۰ IP/۱۰ دقیقه و ۱۰ IP+phone/۱۵ دقیقه**.
8. قفل تجمیعی **phone+purpose** پس از ۱۰ خطا در ۱۵ دقیقه برای ۱۵ دقیقه **تأیید نشد**. جایگزین در §۳ تعریف شده است: قفل فقط در سطح challenge با پنج خطا در PostgreSQL؛ quotaهای rate limit روی منبع IP و pair اعمال شوند، نه قفل سراسری شماره.
9. تلاش‌های اشتباه challenge در PostgreSQL، با transaction و row lock یا روش معادل اثبات‌شدهٔ atomicity نگهداری شوند.
10. Redis فقط shared store برای Rate Limiting باشد؛ منبع حقیقت OTP، مصرف challenge یا شمارندهٔ تلاش challenge نباشد.
11. اگر Rate Store در دسترس نیست، request و verify **Fail-Closed** شوند؛ مسیر local-map/fail-open نداریم.
12. کلید OTP بین replicaها مشترک باشد و روش current/previous مطابق D-11 حفظ شود. تأیید D-11 خرید یا انتخاب Secret Manager را مجاز نمی‌کند.

**مرز وضعیت (FP-006.1):** این‌ها دستورها/قیدهای CTO برای نسخهٔ اصلاح‌شدهٔ پیشنهاد و طراحی آینده بودند. Product Owner باید آثار UX، SMS و نرخ‌ها را می‌پذیرفت — **بسته شد در FP-006.2 (§۱۱)** — و CTO نیز باید مجوز اجرایی جداگانه صادر کند — **همچنان باز**. در FP-006.1 هیچ تست اجرایی یا تغییر فنی انجام نشده است؛ در FP-006.2 و FP-006.3 نیز فقط مستندات اصلاح شده‌اند.

## ۲. جدول Current / Proposed / CTO Recommendation

> **پس از FP-006.2:** ستون «CTO Recommendation / Resolution» همان policy مصوب محصول است (به‌استثنای مواردی که صراحتاً گیت/شرط خورده‌اند، مثل بازبینی پس از SMS واقعی). برچسب «Proposed» ستون میانی تاریخی است و به معنای پیشنهادِ باز نیست. اجرا NOT AUTHORIZED است.

| کنترل | Current — مشاهده در مخزن | Proposed — پیشنهاد اولیهٔ FP-006 | CTO Recommendation / Resolution |
|---|---|---|---|
| TTL challenge | ۳۰۰ ثانیه ثابت (`OTP_TTL_MS`)، server-side | ۱۸۰ ثانیه | **حفظ ۱۸۰ ثانیه** — در FP-006.2 تأیید Product Owner؛ اثر تحویل پیامک و UX در سطح محصول پذیرفته شد و بازبینی پس از SMS واقعی (§۱۱.۳) باقی است. |
| تلاش اشتباه هر challenge | پیش‌فرض ۵؛ attempts در PostgreSQL است، اما مقایسه قبل از transaction انجام می‌شود و compare-and-set می‌تواند حدس‌های موازی را در counter نشمارد | حداکثر ۵ تلاش با شمارش اتمیک | **۵ خطای اشتباه**؛ هر کد ساختاری معتبر در برابر challenge باید در اجرای serial ارزیابی شود و خطا دقیقاً یک‌بار در PostgreSQL شمرده شود. راهکار §۴؛ Redis counter جایگزین نیست. |
| cooldown resend | UI برابر ۶۰ ثانیه؛ cooldown اجباری server-side مشاهده نشد | ۶۰ ثانیه server-side | **حفظ ۶۰ ثانیه**؛ server معیار است، UI فقط نمایش‌دهنده. شمارش اتمیک و بین purposeها مقاوم به دور زدن باشد. |
| سقف resend | سقف per-flow مشاهده نشد؛ request limit فعلی تنها ترمز است | ۳ resend؛ چهار صدور با احتساب درخواست اول | **حفظ حداکثر ۳ resend/flow**. Flow ID/شمارنده باید در طرح versioned/intent تعریف شود؛ در این مرحله schema تغییر نمی‌کند. |
| عمر flow | flow مستقل/`flowId` در schema فعلی دیده نشد؛ challenge TTL=۳۰۰s | ۱۵ دقیقهٔ ثابت، غیرقابل تمدید | **حفظ ۱۵ دقیقه** از آغاز flow؛ resend آن را تمدید نکند. پیاده‌سازی به D-02/طراحی intent وابسته است. |
| OTP request — phone | limiter process-local: ۵ در پنجرهٔ ۶۰ ثانیه | ۵ در ۶۰ دقیقهٔ لغزان، همهٔ purposeها | **حفظ ۵ در ۶۰ دقیقهٔ لغزان**، shared و اتمیک. این سقف، quota صدور SMS است و همچنان می‌تواند صدور جدید را موقتاً محدود کند؛ ریسک باقی‌مانده در §۵ ثبت شده است. |
| OTP request — IP | limiter process-local: ۲۰ در ۶۰ ثانیه | ۲۰ در ۶۰ دقیقهٔ لغزان | **حفظ ۲۰ در ۶۰ دقیقهٔ لغزان**؛ trusted proxy/IP source باید پیش از rollout روشن شود. |
| OTP request — IP+phone | limiter process-local: ۵ در پنجرهٔ ۶۰ ثانیه | ۵ در ۶۰ دقیقهٔ لغزان | **حفظ ۵ در ۶۰ دقیقهٔ لغزان**؛ key با purpose قابل دور زدن نباشد. |
| OTP Verify — IP | limiter Verify در مسیر فعلی مشاهده نشد | ۳۰ در ۱۰ دقیقهٔ لغزان | **حفظ ۳۰ در ۱۰ دقیقه**، در Rate Store مشترک؛ تصمیم به کد اشتباه محدود نشود، طبق تعریف FP-006 هر verify ساختاری معتبر شمرده شود. |
| OTP Verify — IP+phone | limiter Verify در مسیر فعلی مشاهده نشد | ۱۰ در ۱۵ دقیقهٔ لغزان | **حفظ ۱۰ در ۱۵ دقیقه**، در Rate Store مشترک. با تمام‌شدن quota فقط همان source pair throttled شود؛ این رفتار phone-wide lockout نیست. |
| قفل تجمیعی phone+purpose | قفل مستقل phone-wide مشاهده نشد؛ فقط `lockedAt` همان challenge پس از ۵ خطا | ۱۰ خطا/۱۵m → قفل سراسری phone+purpose برای ۱۵m | **رد شد.** قفل phone+purpose اضافه نشود. جایگزین: پنج خطا و قفل همان challenge در PostgreSQL، به‌علاوهٔ request/verify quotaهای IP و IP+phone. IP/pair cooldown فقط همان window/source را محدود کند؛ شماره/حساب در همهٔ IPها قفل نشود. |
| شمارش Verify و مصرف challenge | challenge/attempt در PostgreSQL؛ success مصرف اتمیک است، اما wrong-guess concurrency gap وجود دارد | transaction/atomic verify | **PostgreSQL منبع حقیقت**؛ row lock/transaction یا معادل اثبات‌شده، serialize میان تمام replicaها. مصرف success و ایجاد session در همان transaction بماند. |
| Shared Rate Store | سه `Map` محلی؛ reset با restart و مستقل از replica؛ Verify limiter دیده نشد | Redis یا جایگزین مشترک؛ Redis candidate | **Redis فقط برای Rate Limiting**، نه challenge/attempt/consumption. D-10 معماری shared store را تأیید کرده؛ provider/خرید هنوز مجاز نیست. |
| شکست Rate Store | Rate limiter مشترک وجود ندارد؛ رفتار multi-process اثبات نشده | Fail-Closed | **حفظ Fail-Closed**؛ در عدم دسترسی، OTP request/SMS و Verify/session متوقف شوند. Fail-open یا fallback به `Map` ممنوع است. |
| OTP HMAC secret | پیش‌فرض secret تصادفی جدا برای هر process؛ challenge کلید ID ندارد | shared key ≥۳۲ byte؛ current/previous؛ FP-006 چرخهٔ ۹۰روزه و overlap پیشنهادی نیز ثبت کرده بود | **shared current/previous مطابق D-11 حفظ شود**. Provider/Secret Manager خرید یا انتخاب نشود. چرخهٔ ۹۰روزه و minimum overlap پیشنهادی FP-006، چون در دستور CTO جداگانه تعیین نشده‌اند، تا ثبت runbook تصمیم عملیاتی نهایی نیستند؛ overlap حداقل باید TTL فعال + rollout/clock skew را پوشش دهد. |
| Purpose/business flow | HMAC شامل challenge ID، phone و purpose است؛ verify generic است و branch business flow ندارد | intent/purpose server-side در flow نسخه‌دار | **قیود FP-005 حفظ شوند:** D-04 Option C مصوب است؛ Login حساب جدید نسازد، Register حساب/role تکراری نسازد، OTP فقط مالکیت شماره است نه KYC. تغییر legacy تا migration و پذیرش رسمی ممنوع. |

### تعریف پنجره‌ها و شمارش

- request quotas: phone **۵/۶۰ دقیقه**، IP **۲۰/۶۰ دقیقه**، IP+phone **۵/۶۰ دقیقه**؛ درخواست اول و resend هر دو جزو سقف‌اند. هر purpose باید از quota مشترک phone عبور کند.
- verify quotas: IP **۳۰/۱۰ دقیقه** و IP+phone **۱۰/۱۵ دقیقه**؛ طبق proposal FP-006، verify ساختاری معتبر اعم از code درست/غلط شمرده شود. Rate decision برای bucketهای مربوط باید shared و atomic باشد و `Retry-After` بر مبنای همان store محاسبه شود.
- پنجره‌های پیشنهادی rolling هستند تا burst در لبهٔ fixed window ایجاد نشود. روش اجرای دقیق، key privacy، Redis Cluster/slot و trust boundary باید در design اجرایی بررسی شود؛ هیچ store یا package در این مرحله فعال نمی‌شود.
- phone send quota یک محدودیت صدور است، نه قفل اعتبارسنجی: اگر OTP request با 429 رد شد، نباید challenge فعال قبلی را مصرف/باطل کند. Verify فعال تا expiry و قفل همان challenge باید مستقل از تلاش برای resend باقی بماند.

## ۳. جایگزین قفل phone-wide با حداقل خطر محروم‌سازی

پیشنهاد FP-006 اولیه، قفل تجمیعی phone+purpose را بعد از ۱۰ خطای Verify در ۱۵ دقیقه برای ۱۵ دقیقه اضافه می‌کرد. CTO آن را **تأیید نکرده است**؛ در نسخهٔ اصلاح‌شده این مکانیزم حذف می‌شود و به‌عنوان proposal ردشده در تاریخچه باقی می‌ماند.

### ۳.۱ کنترل پیشنهادی جایگزین

1. **قفل فقط در سطح challenge:** پنج کد اشتباه، همان challenge را در DB با `lockedAt` قفل می‌کند. قفل به `User.status` یا کل phone+purpose سرایت نمی‌کند. challenge جدید فقط از مسیر resend مجاز و تحت cooldown، سه-resend/flow و phone/IP/pair request quotas صادر می‌شود.
2. **شمارش durable در PostgreSQL:** همهٔ replicaها row همان `OtpChallenge` را lock/serialize می‌کنند؛ code comparison و increment attempts زیر همان transaction قرار می‌گیرند. پس از پنجمین خطا، درخواست‌های queued state تازه را می‌خوانند و بدون مقایسهٔ code رد می‌شوند.
3. **محدودیت روی منبع درخواست، نه روی قربانی:** verify سقف ۳۰/IP/۱۰m و ۱۰/IP+phone/۱۵m را از shared Rate Store می‌گیرد. رسیدن به سقف، فقط همان IP یا همان IP+phone را تا آزادشدن window محدود می‌کند؛ شماره از IPهای دیگر به‌خاطر خطای یک attacker قفل عمومی نمی‌شود. در هیچ user/phone-wide `lockedUntil` نگهداری نمی‌شود.
4. **بدون تشدید ساکت:** پاسخ rate limit و `Retry-After` روشن و عمومی باشد؛ شماره/وجود حساب افشا نشود. event/metric رفتار abuse را بدون OTP، code یا شمارهٔ کامل ثبت کند. برای quota pair، counter با purpose عوض نمی‌شود.
5. **ارسال 429 نباید challenge را باطل کند:** limiter قبل از mutation/صدور بررسی شود؛ درخواست ردشده هیچ challenge تازه‌ای نسازد و challenge قبلی را مصرف نکند. همین‌طور verify ردشده به‌علت Rate Store outage نباید code را مقایسه یا DB attempt را تغییر دهد.

### ۳.۲ ریسک باقیمانده و دلیل انتخاب

- این طرح remote attacker را از قفل‌کردن همهٔ مسیرهای Verify برای یک phone فقط با یک IP محروم می‌کند؛ اما مهاجم همچنان می‌تواند یک challenge شناخته‌شده را با پنج کد اشتباه قفل کند یا همان IP+phone را تا پایان quota محدود کند. این اثر به همان challenge/source محدود است، نه قفل سراسری phone.
- quota صدور phone برابر پنج درخواست در ساعت همچنان حفظ می‌شود و می‌تواند صدور OTP تازه برای کاربر واقعی را موقتاً متوقف کند؛ این ریسک از دستور CTO برای حفظ phone limit حذف نمی‌شود. اگر quota پر شود، challenge قبلی باید تا expiry قابل verify بماند. نرخ، alert و recovery/support متناظر را Product Owner بپذیرد — در FP-006.2 در سطح محصول پذیرفته/ثبت شد (بازبینی پس از SMS واقعی §۱۱.۳ باقی است).
- کاربران پشت NAT مشترک ممکن است با IP/IP+phone limiter اصطکاک ببینند. به همین دلیل limiter باید بر IP واقعی در trusted proxy boundary تنظیم و آمار false-positive پایش شود؛ X-Forwarded-For خام از client قابل اعتماد نیست.
- حذف phone-wide lockout، brute force توزیع‌شده را به‌تنهایی متوقف نمی‌کند؛ سقف ۵ تلاش durable برای هر challenge، سقف ارسال phone، حداکثر resend و Verify quotaهای مشترک مکمل هم‌اند. هر تغییر آتی به این مقادیر باید با abuse telemetry و Product Owner review شود.

## ۴. قاعدهٔ atomic verification برای طراحی آینده

این بخش معیار طراحی/پذیرش است؛ در FP-006.1 پیاده‌سازی یا migration انجام نشده است.

1. Route ابتدا Rate Store مشترک را بررسی کند. اگر Store unavailable است، فوراً Fail-Closed؛ هیچ کدی مقایسه و هیچ session صادر نشود.
2. در PostgreSQL transaction، challenge با lock ردیف (`SELECT ... FOR UPDATE`) یا سازوکار serializable معادل خوانده شود؛ replicaها روی همان DB row همگرا شوند.
3. زیر lock، state تازه بررسی شود: missing/consumed، expiry، `lockedAt` و `attempts >= 5`. برای state ردشده هیچ code comparison انجام نشود.
4. برای challenge فعال، کد با HMAC شامل challenge ID، phone و purpose ذخیره‌شده و `timingSafeEqual` سنجیده شود. Wrong code، attempts را دقیقاً یک‌بار افزایش دهد؛ پنجمین خطا همان challenge را قفل و audit کند. Audit و update در transaction واحد باشند.
5. کد درست، `consumedAt` را با همان guard در همان transaction ثبت کند و business side effect/session/audit را اتمیک انجام دهد؛ از هر replica در کل حداکثر یک Verify موفق حاصل شود.
6. هر رقابت/درخواست منتظر، پس از گرفتن lock state به‌روز را دوباره بخواند؛ پاسخ `409` به‌علت state قدیمی نباید راهی برای مقایسهٔ بی‌شمار کد یا کم‌شماری attempt باشد. error mapping/status نهایی به D-02/OpenAPI وابسته است.

استفاده از row lock بر روی یک challenge به‌ازای یک شماره/کد، contention را همان‌جا محدود می‌کند و شمارندهٔ attempt را در منبع durable نگه می‌دارد. جایگزین optimistic/CAS فقط وقتی پذیرفتنی است که retry/re-read آن برای تمام concurrent submissions ثابت کند هر code comparison بودجهٔ attempt می‌گیرد و تست barrier-driven آن را پاس کند؛ صرف «فقط یک update برنده شد» کافی نیست.

## ۵. طراحی اختصاصی Parallel Wrong Guess در چند replica

**شناسهٔ آزمون آینده:** `FP006-PWG-01`. این تست فقط طراحی شده و اجرا نشده است.

### محیط و آماده‌سازی

- دو API replica مستقل (دو process/app instance و دو Prisma client) به یک PostgreSQL test database و یک Redis test rate store وصل شوند.
- هر دو replica همان OTP current/previous keys را داشته باشند؛ این پیش‌نیاز آزمون shared key است، نه وضعیت فعلی production. Redis فقط request/verify rate buckets نگه دارد.
- clock آزمایش ثابت/قابل‌کنترل، challenge معتبر با `attempts=0`, `lockedAt=null`, expiry آینده و purpose مشخص آماده شود. code واقعی فقط در test harness/mock adapter بماند؛ ۲۰ کد اشتباه شش‌رقمی یکتا و متفاوت از code واقعی ساخته شوند.
- دو source IP مجزا استفاده شود: ۱۰ درخواست `IP-A+phone` و ۱۰ درخواست `IP-B+phone`. این دقیقاً تا سقف verify pair=۱۰ برای هر IP است؛ هر IP نیز زیر سقف ۳۰/IP می‌ماند. پیش از تست هیچ event/counter قبلی در window نباشد.

### اجرای هم‌زمان

1. با barrier، ۲۰ درخواست Verify از هر دو replica تقریباً هم‌زمان start شوند؛ هرکدام challenge ID یکسان و code اشتباه متفاوت داشته باشند.
2. barrier باید رقابت را در ورودی Verify بازتولید کند؛ test seam/observer آینده تعداد مقایسه‌های HMAC را بشمارد تا ثابت شود هیچ درخواست queued پس از lock شدن challenge code را مقایسه نکرده است.
3. تست حداقل چند بار با جابه‌جایی ترتیب replica/IP اجرا شود؛ پس از یک run اعداد و پاسخ‌ها را reset نکنید، بلکه هر iteration با challenge تازه و windowهای تمیز باشد.

### معیار قبولی

- نتیجهٔ DB در همهٔ iterationها: `OtpChallenge.attempts === 5`, `lockedAt != null`; مقدار هیچ‌گاه از ۵ عبور نکند.
- دقیقاً پنج مقایسهٔ code اشتباه/پنج `auth.otp.failure` و یک `auth.otp.locked` برای همان challenge؛ هیچ code/OTP در audit/log/response نباشد.
- در قرارداد legacy فعلی، با serial row-lock رفتاری مورد انتظار برای ۲۰ ورودی غلط این است: چهار درخواست اول `401 invalid_otp`، پنجم و پانزده درخواست بعدی `423 otp_locked`؛ **هیچ** پاسخ `200` یا `409 challenge_state_changed` از race و هیچ session ساخته نشود. اگر D-02 response جدید تعیین کند، فقط status/error assertion مطابق قرارداد نسخه‌دار عوض می‌شود، نه invariant شمارش.
- شمارندهٔ attempts فقط از PostgreSQL خوانده شود؛ Redis counters تنها تعداد درخواست‌های IP/pair را نشان دهند. پاک/منقضی‌شدن Rate Store نباید attempts challenge را به صفر برگرداند.
- companion case: پس از رسیدن `IP-A+phone` به سقف ۱۰ verify/۱۵m، یک challenge تازه در سهم مجاز از منبع دیگر صادر و با کد درست از IP-C verify شود؛ در نبود قفل phone-wide، pair-A limit نباید IP-C را مسدود کند. phone send quota، challenge expiry و D-04 business rules در setup لحاظ شوند.
- companion case: Redis unavailable باشد → request و verify با پاسخ موقت Fail-Closed متوقف؛ نه HMAC comparison، نه افزایش DB attempt، نه SMS/session. پس از بازگشت Store، مقدار PG قبل از اختلال پابرجا باشد.

اگر test harness فعلی امکان تعیین source IP، دو process، barrier یا شمارش test-only comparison را ندارد، این موضوع هنگام implementation به‌عنوان نیاز harness ثبت شود؛ در FP-006.1 هیچ کد/test harness تغییر نمی‌کند و هیچ تستی اجرا نمی‌شود.

## ۶. ریسک‌ها و trade-offها

| ریسک/تصمیم | سود کنترل | هزینه/اثر و باقیمانده |
|---|---|---|
| ۱۸۰s TTL و flow ثابت ۱۵m | پنجرهٔ OTP کوتاه‌تر و intent منقضی‌شونده | ممکن است SMS دیررس یا فرم طولانی باعث resend/restart شود؛ provider فعلی mock-only است و latency واقعی نداریم. |
| ۵ خطا با row lock در PostgreSQL | attempt budget durable و مقاوم به رقابت replicaها | transaction/row contention per challenge و هزینهٔ طراحی/تست؛ DB خط احراز هویت باقی می‌ماند. |
| حذف global phone lockout | مهاجم از IP دلخواه نمی‌تواند تمام Verifyهای یک شماره را ۱۵ دقیقه قفل کند | پنج خطا همچنان همان challenge را باطل می‌کند؛ pair limit و phone send quota نیز می‌توانند موقتاً اصطکاک بسازند. |
| Rate limits phone/IP/pair | کنترل هزینهٔ SMS و شدت brute force | phone quota ریسک توقف صدور را برای شماره دارد؛ NAT و trusted proxy می‌توانند false-positive بسازند. Product Owner اثر کاربر/پشتیبانی را در FP-006.2 در سطح محصول پذیرفت (بازبینی پس از SMS واقعی §۱۱.۳ باقی است). |
| Redis صرفاً rate store + fail-closed | separation منبع حقیقت؛ OTP consumption/attempt در PostgreSQL durable | اختلال Redis، login/OTP را متوقف می‌کند؛ async failover ممکن است rate counter را از دست بدهد. alert/recovery و acceptance availability لازم است. |
| shared current/previous key | Verify بین replicaها و rotation بی‌وقفه‌تر | secret distribution/compromise و overlap عملیاتی؛ D-11 provider/Secret Manager نمی‌خرد. cadence/overlap باید در runbook مشخص شود. |
| business purpose binding نسخه‌دار | Login/Register از هم جدا و duplicate user/role جلوگیری می‌شود | نیازمند D-02، flow/intent design و acceptance؛ هیچ تغییر legacy یا schema اکنون مجاز نیست. |

## ۷. تصمیم‌های Product Owner (پیش از FP-006.2؛ اکنون بسته‌شده)

> **به‌روزرسانی FP-006.2:** همهٔ موارد این بخش در سطح محصول بسته شدند و متن زیر به‌عنوان تاریخچهٔ پرسش‌های پیش از تصمیم حفظ می‌شود. مقادیر مصوب، رد قفل phone+purpose و شرط بازبینی پس از اتصال SMS واقعی در §۱۱ ثبت شده‌اند؛ گیت اجرای CTO (§۸) همچنان باز است.

1. **Thresholdها و UX D-07:** پذیرش TTL=۱۸۰s، ۵ تلاش، cooldown=۶۰s، حداکثر ۳ resend و flow expiry=۱۵m؛ تعیین پیام انقضا، cooldown، resend تمام‌شده و پشتیبانی. دستور CTO برای اصلاح پیشنهاد، به‌خودی‌خود Product Owner sign-off نیست.
2. **Quota و trade-off تجاری:** پذیرش phone=۵/h، IP=۲۰/h، pair=۵/h در صدور و IP=۳۰/۱۰m، pair=۱۰/۱۵m در Verify؛ به‌ویژه اثر NAT و phone send quota بر ورود واقعی. نرخ/حجم SMS، بودجه و provider واقعی در دسترس نیست.
3. **Alternative lockout:** قفل global phone+purpose در ۱۰/۱۵m→۱۵m حذف می‌شود؛ PO اثر راهکار challenge-scoped و محدودیت‌های منبع را تأیید کند. قفل ۱۵ دقیقه‌ای account/phone-wide در این resolution پیشنهاد نمی‌شود.
4. **Flow/registration UX:** معنای ۱۵ دقیقه برای ثبت‌نام ناتمام، پاک‌سازی/retention intent و رفتار بعد از انقضا با FP-005 و D-02 نهایی شود. D-04 Option C همچنان مصوب است و دوباره باز نمی‌شود؛ هیچ role به حساب موجود افزوده نشود و OTP برابر KYC نیست.
5. **حجم و هزینهٔ SMS/پشتیبانی:** معیار واقعی تحویل (`p95`)، تعرفه، تعامل با resend و دسترسی/قانون/پرداخت پیش از انتخاب provider بررسی شود. این مرحله نه provider را انتخاب می‌کند و نه خرید را مجاز می‌سازد.

## ۸. گیت‌های فنی/اجرایی که همچنان بازند

> **به‌روزرسانی FP-006.2:** تصمیم محصولی D-07 بسته شد (§۱۱)، اما گیت‌های اجرایی زیر — از جمله مجوز اجرای مستقل CTO — همچنان بازند و این سند هیچ‌یک از آن‌ها را برداشته نیست.

- قرارداد D-02/OpenAPI برای purpose، challenge/flow ID، error/status و anti-enumeration باید Freeze شود؛ پنج route legacy تا migration و پذیرش رسمی بدون تغییر بمانند.
- راهکار shared Rate Store و proxy/IP trust باید طراحی، threat-model و cost/resilience review شود؛ D-10 صرفاً معماری shared store را تأیید کرده، نه Redis purchase/activation.
- key injection/rotation runbook، secret custody و emergency invalidation مطابق D-11 تعیین شود؛ هیچ secret یا Secret Manager در FP-006.1 ایجاد/فعال نمی‌شود.
- PostgreSQL row-lock strategy، rollback/audit invariants و تست‌های `FP006-PWG-01` و cross-replica باید پس از مجوز، در محیط test اختصاصی طراحی/اجرا شوند.
- برای هر code, package, schema/migration, service purchase/activation, test execution, commit, push یا deploy، مجوز کتبی و صریح مرحله‌ای لازم است. هیچ مجوزی در این resolution استنباط نمی‌شود.

## ۹. سابقه و منابع

### سابقهٔ تصمیم بدون حذف یا بازنویسی

- **FP-004:** D-07 باز بود؛ option قبلی TTL=۱۲۰s/۵ تلاش/cooldown=۶۰s و quotaهای اولیه مصوبه نبودند.
- **FP-006 اولیه:** TTL=۱۸۰s، ۵ تلاش، cooldown=۶۰s، ۳ resend، flow=۱۵m، request/verify limits و قفل تجمیعی phone+purpose (۱۰ خطا/۱۵m → ۱۵m) را به‌عنوان توصیه ثبت کرد. این مقدار lockout در FP-006.1 **رد شد**؛ باقی مقادیر در این resolution به‌عنوان پیشنهاد اصلاح‌شده حفظ می‌شوند، نه policy تولیدی.
- **FP-006.1 CTO:** موارد ۱–۷ و ۹–۱۲ به‌عنوان constraints/recommendation baseline برای طراحی اصلاح‌شده ثبت شدند؛ مورد ۸ به‌دلیل خطر DoS جایگزین شد. Product Owner و مجوز اجرایی همچنان gate هستند.

### منابع workspace

- `docs/phase2/FP006_OTP_SECURITY_POLICY.md` — ممیزی Current/Proposed، Redis research، source behavior و ماتریس آزمون.
- `docs/phase2/FP004_CTO_REVIEW_RESOLUTION.md` — وضعیت D-10/D-11 و گیت‌های خرید/اجرا.
- `docs/phase2/FP005_REGISTRATION_FLOW_DESIGN.md` — Option C، عدم duplicate user/role grant و تفکیک mobile verification از KYC.
- `api/server.js`, `prisma/schema.prisma`, `api/auth.test.js`, `api/audit.js` — منابع مشاهدهٔ پیاده‌سازی فعلی؛ در این مرحله فقط خوانده شده‌اند.

## ۱۰. وضعیت FP-006.1

**Planning باقی می‌ماند.** سند resolution ایجاد و پیشنهاد D-07 اصلاح شد؛ تصمیم Product Owner در FP-006.2 (§۱۱) ثبت شد و اکنون فقط مجوز اجرایی جداگانهٔ CTO برای پیاده‌سازی باقی مانده است. هیچ کد، package، schema/migration، Redis یا سرویس خارجی، secret، تست اجرایی، commit، push یا deploy تغییر/نصب/خریداری/فعال نشده است.

## ۱۱. FP-006.2 — تأیید رسمی سیاست توسط Product Owner

**پروژه:** FRANCHISE PLUS  
**مرجع تصمیم:** Product Owner  
**وضعیت:** Approved for Product Policy / Planning  
**Execution:** NOT AUTHORIZED  
**تاریخ as-of:** ۲۰۲۶-۱۱-۲۱ — تاریخ snapshot ممیزی FP-006؛ تغییر نکرده و با تاریخ ثبت رکورد قاطی نمی‌شود.  
**تاریخ ثبت این رکورد مستنداتی:** `2026-12-02` — شواهد: mtime فایل و ساعت runtime (نوشتنِ سند، نه لحظهٔ تصمیم).  
**تاریخ واقعی تصمیم Product Owner:** بدون شاهد مستقل ادعا نمی‌شود.  
**تاریخ Git:** ندارد (untracked) — جزئیات: §۱۱.۰.

### ۱۱.۰ شواهد و تفکیک تاریخ‌ها (ممیزی FP-006.3)

سه تاریخ از هم تفکیک شده‌اند؛ هیچ‌کدام حدس زده یا backdate نشده است:

1. **تاریخ as-of:** `2026-11-21` — تاریخ درج‌شده/ادعاشدهٔ snapshot ممیزی FP-006 در خودِ اسناد؛ بدون شاهد مستقل (همان قاعدهٔ `FP004_CTO_REVIEW_RESOLUTION.md` §۲ بند ۱). تغییر نکرده است.
2. **تاریخ ثبت رکورد مستنداتی FP-006.2:** `2026-12-02` — شواهد: mtime فایل‌های سه سند FP-006/FP-004 در این تاریخ (UTC) و ساعت runtime ممیزی FP-006.3 که `2026-12-02` (`11:38Z` / `15:08+03:30 Asia/Tehran`) را گزارش کرد. این شواهد فقط نوشتنِ رکورد را نشان می‌دهد، نه لحظهٔ تصمیم را؛ **تاریخ واقعی تصمیم Product Owner بدون شاهد مستقل ادعا نمی‌شود.**
3. **تاریخ Git:** ندارد — هر سه سند (`FP004_CTO_REVIEW_RESOLUTION.md`, `FP006_OTP_SECURITY_POLICY.md`, `FP006_CTO_REVIEW_RESOLUTION.md`) untracked‌اند و `git log --all -- <مسیرها>` برای آن‌ها خالی است؛ هرگز commit نشده‌اند. نزدیک‌ترین شاهد Git: HEAD مخزن `8760829` در `2026-11-26T16:11:29+03:30`.

تعارض اعلام‌شده در زمینهٔ مکالمه (تاریخ اعلامی `2026-11-21`) با ساعت runtime (`2026-12-02`) طبق FP004 §۲ بند ۶ ثبت می‌شود؛ با تغییر دستی تاریخ حل نمی‌شود.

### ۱۱.۱ تصمیم رسمی مالک محصول

مالک محصول پیشنهادهای اصلاح‌شدهٔ D-07 در همین سند (`docs/phase2/FP006_CTO_REVIEW_RESOLUTION.md`) را تأیید می‌کند. این تأیید شامل تمام مقادیر و محدودیت‌های پیشنهادی CTO است:

| مورد | مقدار مصوب |
|---|---|
| OTP TTL | 180 seconds |
| Maximum Wrong Attempts | 5 per challenge |
| Server-side Resend Cooldown | 60 seconds |
| Maximum Resends | 3 per flow |
| Flow Lifetime | 15 minutes, non-renewable |
| Phone Request Limit | 5 per 60 minutes |
| IP Request Limit | 20 per 60 minutes |
| IP + Phone Request Limit | 5 per 60 minutes |
| IP Verify Limit | 30 per 10 minutes |
| IP + Phone Verify Limit | 10 per 15 minutes |

### ۱۱.۲ تصمیم امنیتی مهم — قفل سراسری phone+purpose

قفل سراسری phone+purpose **تأیید نمی‌شود.** راهکار مورد تأیید:

- حداکثر پنج تلاش اشتباه برای هر challenge
- شمارش اتمیک و پایدار در PostgreSQL
- محدودیت‌های IP و IP+phone
- عدم ایجاد قفل سراسری روی حساب یا شماره تلفن
- Redis صرفاً برای Rate Limiting مشترک
- Fail-Closed در صورت عدم دسترسی به Rate Store
- کلید مشترک OTP با سازوکار current/previous مطابق D-11

### ۱۱.۳ شرط بازبینی پس از اتصال پیامک واقعی

پس از اتصال SMS Provider واقعی و پیش از تثبیت نهایی تنظیمات عملیاتی، موارد زیر بررسی شوند:

- نرخ تحویل OTP
- زمان تحویل پیامک، به‌ویژه p95
- نرخ انقضای OTP قبل از دریافت
- میزان استفاده از Resend
- خطاهای کاربران در ورود و ثبت‌نام
- اثر محدودیت‌ها بر کاربران واقعی
- هزینه ارسال پیامک
- نرخ خطاهای ناشی از محدودیت IP و NAT

هرگونه تغییر در اعداد مصوب باید با ثبت تصمیم جدید Product Owner و بررسی CTO انجام شود.

### ۱۱.۴ مرز این تأیید

این تأیید فقط مربوط به سیاست محصول است. ممنوع: تغییر کد، نصب یا حذف Package، تغییر Schema یا Migration، تغییر تنظیمات OTP، خرید یا فعال‌سازی Redis، اتصال SMS Provider، اجرای تست یا Build، Commit، Push، Merge یا Deploy.

**D-07 از نظر تصمیم محصولی تأیید شده است؛ اما پیاده‌سازی همچنان نیازمند مجوز اجرایی مستقل CTO است.** تاریخچهٔ کامل تصمیم‌های قبلی (FP-004 گزینه‌های D-07، FP-006 اولیه شامل پیشنهاد ردشدهٔ قفل phone+purpose، و FP-006.1 disposition) بدون حذف در همین سند و اسناد مرجع باقی می‌ماند.
