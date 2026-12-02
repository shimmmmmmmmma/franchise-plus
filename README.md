# فرانچایز پلاس — FRANCHISE PLUS

پلتفرم مدیریت، توسعه و واگذاری نمایندگی در ایران.

این مخزن شامل **پیش‌نمایش طراحی Phase 1** و برش اول Phase 2 است: صفحات عمومی و پنل‌های نمایشی از دادهٔ ساختگی استفاده می‌کنند؛ مسیرهای `/login` و `/account` از API احراز هویت داده می‌خوانند. API فعلی local-only است و SMS واقعی نمی‌فرستد.

> ⚠️ برندها، پرونده‌ها و اعداد نمایشی ساختگی‌اند. API احراز هویت برای توسعه به PostgreSQL محلی متصل می‌شود؛ استقرار واقعی، CORS/cookie/CSRF، سرویس SMS عملیاتی و تأیید امنیتی جداگانه می‌خواهد.

---

## اجرای محلی

```bash
npm install
npm run dev      # http://localhost:4173
```

ساخت نسخهٔ استاتیک؛ `NEXT_PUBLIC_API_BASE` هنگام build در bundle مرورگر قرار می‌گیرد:

```bash
NEXT_PUBLIC_BASE_PATH=/franchise-plus \\
NEXT_PUBLIC_API_BASE=https://api.example.com \\
npm run build    # خروجی امن‌شده در out/
```

`NEXT_PUBLIC_API_BASE` باید origin ریشهٔ API باشد؛ اگر خالی بماند، کلاینت مسیرهای `/api/...` را relative به همان origin می‌خواند. `NEXT_PUBLIC_BASE_PATH` برای انتشار زیر مسیر مخزن GitHub Pages است. مرحلهٔ پس از build، مسیر و دادهٔ `login/demo` را حذف می‌کند و فایل‌های env/credential و مقادیر secret شناخته‌شده را از export رد می‌کند. برای API cross-origin، CORS باید origin دقیق و credentials را مجاز کند؛ cookie نیز باید با سیاست same-site/cross-site محیط سازگار باشد. این مخزن عمداً API production یا proxy برای static export نمی‌سازد.

برای راه‌اندازی **دیتابیس محلی Phase 2**، seed و آزمون قیدها به [راهنمای DB_BOOTSTRAP](docs/phase2/DB_BOOTSTRAP.md) رجوع کنید. جزئیات API و OTP mock در [api/README.md](api/README.md) آمده است.

## ساختار

```
app/                 صفحات (App Router)
  page.tsx           خانه
  opportunities/     فهرست و جزئیات فرصت
  how-it-works/      مسیر کار، محرمانگی و قواعد
  join/              ثبت‌نام و انتخاب نقش (نمایشی)
  login/             ورود OTP؛ دمو فقط در development
  account/           پروفایل API، نقش فعال و خروج
  dashboard/         پنل گیرندهٔ نمایندگی (نمایشی)
  panel/franchisor/  پنل واگذارکننده
  panel/admin/       صف بررسی مدیر و کارشناسان
  chat/              گفت‌وگوی کنترل‌شده
components/          اجزای مشترک: پوسته، نشان برند، کارت فرصت، پوستهٔ پنل
lib/api.ts           کلاینت fetch با NEXT_PUBLIC_API_BASE و cookie credentials
lib/data.ts          دادهٔ نمونه (ساختگی)
lib/fa.ts            تبدیل ارقام به فارسی
```

## تصمیم‌های قفل‌شده (از مشخصات مالک محصول)

- بازار: فقط ایران · زبان: فارسی · رابط کاملاً RTL
- مدل: Managed — بررسی مرکزی پرونده‌ها
- ایجاد برند رسمی و انتشار فرصت: فقط Admin / Super Admin
- احراز هویت: هر دو طرف (گیرنده و واگذارکننده)
- گفت‌وگو: فقط پس از تأیید تیم، با حضور محدود کارشناس
- پرداخت: زرین‌پال — تأیید فقط سمت سرور، با idempotency
- پالت: سرمه‌ای `#142A3A` · استخوانی `#F5F1E9` · برنز `#795636` · سبز `#526B5C`
- فونت: Kalameh (برند) — در این نسخه Vazirmatn به‌عنوان fallback خودمیزبان استفاده شده است

## اسناد Phase 1

در پوشهٔ [`docs/`](docs/):

| سند | موضوع |
|---|---|
| [PROJECT_MASTER.md](docs/PROJECT_MASTER.md) | خلاصهٔ مدیریتی، زیرسیستم‌ها، تصمیم‌ها |
| [PROJECT_ROADMAP.md](docs/PROJECT_ROADMAP.md) | هشت فاز، معیار پذیرش هر فاز |
| [TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) | معماری، ماژول‌ها، زیرساخت |
| [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | مدل داده و Prisma |
| [API_SPECIFICATION.md](docs/API_SPECIFICATION.md) | قرارداد REST نسخه ۱ |
| [SECURITY_AND_ACCESS_CONTROL.md](docs/SECURITY_AND_ACCESS_CONTROL.md) | RBAC و محرمانگی |
| [UI_UX_DESIGN_SYSTEM.md](docs/UI_UX_DESIGN_SYSTEM.md) | سیستم طراحی پیاده‌شده |
| [TESTING_AND_ACCEPTANCE.md](docs/TESTING_AND_ACCEPTANCE.md) | استراتژی تست و پذیرش |
| [DEVELOPER_EXECUTION.md](docs/DEVELOPER_EXECUTION.md) | بستهٔ اجرایی توسعه‌دهنده |
| [DEPLOYMENT_AND_OPERATIONS.md](docs/DEPLOYMENT_AND_OPERATIONS.md) | انتشار، پایش، پشتیبان |
| [AUTH_DEPLOYMENT_PLAN.md](docs/phase2/AUTH_DEPLOYMENT_PLAN.md) | طرح پیشنهادی استقرار امن API احراز هویت |
| [AUTH_UI_HARDENING_REPORT.md](docs/phase2/AUTH_UI_HARDENING_REPORT.md) | گزارش تست‌ها، preview و مرز انتشار Phase 2 |

## فونت‌ها

| فونت | وضعیت | مجوز |
|---|---|---|
| Vazirmatn v33.003 | فونت فعال رابط (self-host از بستهٔ `@fontsource-variable/vazirmatn`؛ همان نسخهٔ ٣٣.٠٠٣) | SIL OFL 1.1 — متن کامل در [`public/fonts/Vazirmatn-OFL.txt`](public/fonts/Vazirmatn-OFL.txt) |
| Kalameh | فونت برند طبق مشخصات مالک؛ فایل و مجوز تحویل نشده | تجاری — تا تحویل فایل مجاز، استفاده نمی‌شود |

فونت از CDN بارگیری نمی‌شود؛ فایل‌ها همراه خروجی ساخته می‌شوند.

## وضعیت

- [x] سیستم طراحی فارسی/RTL
- [x] صفحات عمومی
- [x] پنل‌ها و گفت‌وگوی کنترل‌شده (نمایشی)
- [x] اسناد Phase 1 (`docs/`)
- [x] برش OTP/RBAC/audit و hardening رابط/آزمون‌ها در API local-only و صفحات `/login` و `/account` (گزارش: `docs/phase2/AUTH_UI_HARDENING_REPORT.md`)
- [~] Phase 2 production هنوز باز است: API/SMS واقعی، CORS/CSRF/cookie، دامنه و اتصال استقرار

## سایت منتشرشده

https://shimmmmmmmmma.github.io/franchise-plus/

