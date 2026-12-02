import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Crumbs } from '@/components/ui';
import { ApiError, authErrorMessage } from '@/lib/api';

const samples = [
  {
    status: 422,
    code: 'unsupported_country',
    label: 'شمارهٔ خارج از ایران یا نامعتبر',
  },
  {
    status: 423,
    code: 'otp_locked',
    label: 'قفل‌شدن کد پس از تلاش‌های ناموفق',
  },
  {
    status: 429,
    code: 'rate_limited',
    label: 'درخواست بیش از حد در بازهٔ زمانی کوتاه',
  },
];

export default function LoginErrorDemoPage() {
  if (process.env.NODE_ENV !== 'development') notFound();

  return (
    <div className="container auth-page">
      <Crumbs items={[{ href: '/', label: 'خانه' }, { href: '/login/', label: 'ورود' }, { label: 'پیش‌نمایش خطاها' }]} />
      <header className="page-head">
        <span className="eyebrow">دمو · دادهٔ ساختگی</span>
        <h1 className="h1" style={{ marginTop: '0.65rem' }}>پیام‌های خطای ورود</h1>
        <p className="lead" style={{ marginTop: '0.55rem' }}>
          این صفحه هیچ درخواستی به API نمی‌فرستد؛ متن‌ها با پاسخ‌های mock برای بررسی رابط ساخته شده‌اند.
        </p>
      </header>

      <div className="auth-error-demo" aria-label="نمونهٔ خطاهای ورود">
        {samples.map((sample) => (
          <article className="auth-error-sample" key={sample.status}>
            <div className="auth-card__topline">
              <span className="badge badge--danger">HTTP {sample.status}</span>
              <span className="micro muted">{sample.code}</span>
            </div>
            <h2 className="h3">{sample.label}</h2>
            <p className="auth-alert" role="note">
              {authErrorMessage(new ApiError(sample.status, sample.code))}
            </p>
          </article>
        ))}
      </div>

      <Link href="/login/" className="btn btn--primary" style={{ marginTop: '1.5rem' }}>
        بازگشت به ورود
      </Link>
    </div>
  );
}
