'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Crumbs, Notice } from '@/components/ui';
import { faNum } from '@/lib/fa';
import {
  api,
  errorMessage,
  isApiConfigured,
  maskMobile,
  normalizeIranMobile,
  type OtpChallenge,
} from '@/lib/api';

type Step = 'mobile' | 'code';

const RESEND_SECONDS = 60;

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('mobile');
  const [mobileInput, setMobileInput] = useState('');
  const [mobileE164, setMobileE164] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  async function sendCode(event?: React.FormEvent) {
    event?.preventDefault();
    const normalized = normalizeIranMobile(mobileInput);
    if (!normalized) {
      setError('شمارهٔ همراه معتبر نیست. نمونهٔ درست: ۰۹۱۲۱۲۳۴۵۶۷');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const created = await api.requestOtp(normalized, 'LOGIN');
      setChallenge(created);
      setMobileE164(normalized);
      setStep('code');
      setCode('');
      setSecondsLeft(RESEND_SECONDS);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: React.FormEvent) {
    event.preventDefault();
    if (!challenge) return;
    if (!/^\d{6}$/.test(code)) {
      setError('کد باید شش رقم باشد.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await api.verifyOtp(challenge.challengeId, code);
      router.push('/account/');
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <div className="container" style={{ paddingBottom: '3.5rem' }}>
      <Crumbs items={[{ href: '/', label: 'خانه' }, { label: 'ورود به حساب' }]} />

      <div className="auth-grid">
        <section className="auth-grid__main">
          <span className="eyebrow">ورود · گام {step === 'mobile' ? '۰۱' : '۰۲'}</span>
          <h1 className="h1" style={{ marginTop: '0.8rem' }}>
            {step === 'mobile' ? 'با شمارهٔ همراه وارد شو' : 'کد شش‌رقمی را وارد کن'}
          </h1>
          <p className="lead" style={{ marginTop: '0.7rem' }}>
            {step === 'mobile'
              ? 'کد ورود به همین شماره پیامک می‌شود. اگر حسابی نداشته باشی، در همین مرحله ساخته می‌شود.'
              : `کد به ${mobileE164 ? faNum(maskMobile(mobileE164)) : 'شمارهٔ شما'} فرستاده شد. تا چند دقیقه معتبر است.`}
          </p>

          {!isApiConfigured() ? (
            <div style={{ marginTop: '1.4rem' }}>
              <Notice kind="warn" title="این نسخه به سرویس ورود وصل نیست">
                سایت فعلی نمایشی و ایستاست. برای ورود واقعی باید سرویس احراز هویت مستقر و آدرسش در
                تنظیمات بیلد ثبت شود.
              </Notice>
            </div>
          ) : null}

          {error ? (
            <div style={{ marginTop: '1.2rem' }} role="alert">
              <Notice kind="warn">{error}</Notice>
            </div>
          ) : null}

          {step === 'mobile' ? (
            <form onSubmit={sendCode} style={{ marginTop: '1.6rem', maxWidth: '30rem' }} noValidate>
              <div className={`field${error ? ' field--error' : ''}`}>
                <label className="label" htmlFor="mobile">
                  شمارهٔ همراه <span className="label__req">*</span>
                </label>
                <input
                  id="mobile"
                  className="input"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  dir="ltr"
                  placeholder="0912 345 6789"
                  value={mobileInput}
                  onChange={(event) => setMobileInput(event.target.value)}
                  aria-describedby="mobile-hint"
                  disabled={busy}
                />
                <span id="mobile-hint" className="micro muted">
                  فقط شمارهٔ ایران: با ۰۹ شروع شود. فاصله و خط تیره اهمیتی ندارد.
                </span>
              </div>

              <div className="auth-actions">
                <button type="submit" className="btn btn--primary" disabled={busy}>
                  {busy ? 'در حال ارسال…' : 'دریافت کد ورود'}
                  <span className="btn__arrow" aria-hidden="true">←</span>
                </button>
                <Link href="/join/" className="btn btn--quiet btn--sm">
                  هنوز پرونده نساخته‌ام
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={verifyCode} style={{ marginTop: '1.6rem', maxWidth: '30rem' }} noValidate>
              <div className={`field${error ? ' field--error' : ''}`}>
                <label className="label" htmlFor="code">
                  کد پیامک‌شده <span className="label__req">*</span>
                </label>
                <input
                  id="code"
                  ref={codeRef}
                  className="input otp-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  dir="ltr"
                  placeholder="──────"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={busy}
                />
                {challenge?.devOtp ? (
                  <span className="micro muted">
                    حالت توسعه (SMS قطع است): کد آزمایشی {faNum(challenge.devOtp)}
                  </span>
                ) : null}
              </div>

              <div className="auth-actions">
                <button type="submit" className="btn btn--primary" disabled={busy || code.length !== 6}>
                  {busy ? 'در حال بررسی…' : 'ورود'}
                  <span className="btn__arrow" aria-hidden="true">←</span>
                </button>

                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => sendCode()}
                  disabled={busy || secondsLeft > 0}
                >
                  {secondsLeft > 0 ? `ارسال دوباره تا ${faNum(secondsLeft)} ثانیه` : 'ارسال دوبارهٔ کد'}
                </button>

                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => {
                    setStep('mobile');
                    setChallenge(null);
                    setCode('');
                    setError(null);
                  }}
                  disabled={busy}
                >
                  تغییر شماره
                </button>
              </div>
            </form>
          )}
        </section>

        <aside className="auth-aside">
          <div className="auth-aside__title">چرا ورود لازم است</div>
          <ol className="auth-list">
            <li>
              <span className="auth-list__n">۰۱</span>
              <span>
                پروندهٔ متقاضی و برند به یک شمارهٔ تأییدشده گره می‌خورد؛ بدون آن، نه پیگیری ممکن است
                نه بررسی مدارک.
              </span>
            </li>
            <li>
              <span className="auth-list__n">۰۲</span>
              <span>
                گفت‌وگو بین دو طرف فقط پس از تأیید تیم و با حضور کارشناس باز می‌شود؛ شمارهٔ تأییدشده
                شرط آن است.
              </span>
            </li>
            <li>
              <span className="auth-list__n">۰۳</span>
              <span>
                هر تغییر نقش و هر ورود در گزارش ممیزی ثبت می‌شود. رمز عبوری وجود ندارد که گم شود.
              </span>
            </li>
          </ol>
          <p className="micro muted" style={{ marginTop: '1.1rem', lineHeight: 1.9 }}>
            این نسخه در محیط توسعه با پیامک شبیه‌سازی‌شده کار می‌کند. برای انتشار عمومی باید درگاه
            پیامک واقعی و میزبان تأییدشده اضافه شود.
          </p>
        </aside>
      </div>
    </div>
  );
}
