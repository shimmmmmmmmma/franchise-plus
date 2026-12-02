'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { Crumbs } from '@/components/ui';
import { ApiError, authErrorMessage, normalizeIranianMobile, requestOtp, toAsciiDigits, verifyOtp } from '@/lib/api';
import { faNum } from '@/lib/fa';

type LoginStage = 'mobile' | 'code';
type PendingAction = 'request' | 'resend' | 'verify' | null;
const RESEND_COOLDOWN_SECONDS = 60;

export default function LoginPage() {
  const router = useRouter();
  const [stage, setStage] = useState<LoginStage>('mobile');
  const [mobileInput, setMobileInput] = useState('');
  const [mobileE164, setMobileE164] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [code, setCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [resendDeadline, setResendDeadline] = useState<number | null>(null);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [pending, setPending] = useState<PendingAction>(null);
  const secondsToResend = resendDeadline === null
    ? 0
    : Math.max(0, Math.ceil((resendDeadline - clockNow) / 1000));

  useEffect(() => {
    if (resendDeadline === null) return;
    const tick = () => {
      const now = Date.now();
      setClockNow(now);
      if (now >= resendDeadline) setResendDeadline(null);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [resendDeadline]);

  function startResendCountdown(seconds: number) {
    const now = Date.now();
    setClockNow(now);
    setResendDeadline(seconds > 0 ? now + seconds * 1000 : null);
  }

  async function sendCode(number: string, action: 'request' | 'resend') {
    setPending(action);
    setErrorMessage('');
    try {
      const result = await requestOtp(number, 'LOGIN');
      setMobileE164(number);
      setChallengeId(result.challengeId);
      setCode('');
      setStage('code');
      startResendCountdown(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      setErrorMessage(authErrorMessage(error));
      if (error instanceof ApiError && error.status === 429) {
        startResendCountdown(error.retryAfterSeconds ?? RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setPending(null);
    }
  }

  async function handleMobileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || secondsToResend > 0) return;

    const normalized = normalizeIranianMobile(mobileInput);
    if (!normalized) {
      setErrorMessage('شمارهٔ همراه معتبر نیست. شمارهٔ ایران را با ۰۹، ‎+۹۸ یا ۰۰۹۸ وارد کنید.');
      return;
    }
    await sendCode(normalized, 'request');
  }

  async function handleCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!challengeId) {
      setErrorMessage('درخواست کد پیدا نشد. دوباره شمارهٔ همراه را وارد کنید.');
      setStage('mobile');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setErrorMessage('کد تأیید باید دقیقاً شش رقم باشد.');
      return;
    }

    setPending('verify');
    setErrorMessage('');
    try {
      await verifyOtp(challengeId, code);
      router.replace('/account/');
    } catch (error) {
      setErrorMessage(authErrorMessage(error));
      if (error instanceof ApiError && error.code === 'otp_expired') {
        startResendCountdown(0);
      }
    } finally {
      setPending(null);
    }
  }

  function changeMobile() {
    setStage('mobile');
    setMobileInput(mobileE164);
    setChallengeId('');
    setCode('');
    startResendCountdown(0);
    setErrorMessage('');
  }

  return (
    <div className="container auth-page">
      <Crumbs items={[{ href: '/', label: 'خانه' }, { label: 'ورود' }]} />

      <div className="auth-layout">
        <section className="auth-card" aria-labelledby="login-title">
          <span className="eyebrow">حساب کاربری · ورود امن</span>
          <h1 className="h1" id="login-title" style={{ marginTop: '0.7rem' }}>
            {stage === 'mobile' ? 'ورود به فرانچایز پلاس' : 'تأیید شمارهٔ همراه'}
          </h1>
          <p className="muted small" style={{ marginTop: '0.45rem' }}>
            {stage === 'mobile'
              ? 'شمارهٔ همراهت را وارد کن تا کد یک‌بارمصرف برایت ارسال شود.'
              : `کد شش‌رقمی ارسال‌شده به ${mobileE164} را وارد کن.`}
          </p>

          {errorMessage ? (
            <div className="auth-alert" role="alert" aria-live="polite">
              {errorMessage}
            </div>
          ) : null}

          {stage === 'mobile' ? (
            <form onSubmit={handleMobileSubmit} noValidate style={{ marginTop: '1.5rem' }}>
              <div className={`field ${errorMessage ? 'field--error' : ''}`}>
                <label className="label" htmlFor="login-mobile">شمارهٔ همراه</label>
                <input
                  id="login-mobile"
                  className="input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="ltr"
                  value={mobileInput}
                  onChange={(event) => {
                    setMobileInput(event.target.value);
                    setErrorMessage('');
                  }}
                  placeholder="۰۹۱۲۱۲۳۴۵۶۷"
                  aria-describedby="login-mobile-help"
                  aria-invalid={Boolean(errorMessage)}
                  required
                />
                <span className="help" id="login-mobile-help">
                  شماره‌های محلی فارسی یا لاتین، ‎+۹۸ و ۰۰۹۸ پذیرفته می‌شوند.
                </span>
              </div>
              <button
                className="btn btn--primary btn--block"
                type="submit"
                disabled={pending !== null || secondsToResend > 0}
              >
                {pending === 'request'
                  ? 'در حال ارسال کد…'
                  : secondsToResend > 0
                    ? `تلاش دوباره پس از ${faNum(secondsToResend)} ثانیه`
                    : 'ارسال کد یک‌بارمصرف'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleCodeSubmit} noValidate style={{ marginTop: '1.5rem' }}>
              <div className={`field ${errorMessage ? 'field--error' : ''}`}>
                <label className="label" htmlFor="login-code">کد شش‌رقمی</label>
                <input
                  id="login-code"
                  className="input auth-code-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  dir="ltr"
                  value={code}
                  onChange={(event) => {
                    setCode(toAsciiDigits(event.target.value).replace(/\D/g, '').slice(0, 6));
                    setErrorMessage('');
                  }}
                  placeholder="۱۲۳۴۵۶"
                  maxLength={6}
                  aria-invalid={Boolean(errorMessage)}
                  aria-describedby="login-code-help"
                  required
                />
                <span className="help" id="login-code-help">
                  کد را بدون فاصله وارد کن.
                </span>
              </div>
              <button className="btn btn--primary btn--block" type="submit" disabled={pending !== null}>
                {pending === 'verify' ? 'در حال بررسی…' : 'تأیید و ورود'}
              </button>

              <div className="auth-inline-actions">
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => sendCode(mobileE164, 'resend')}
                  disabled={pending !== null || secondsToResend > 0}
                >
                  {pending === 'resend'
                    ? 'در حال ارسال…'
                    : secondsToResend > 0
                      ? `ارسال دوباره پس از ${faNum(secondsToResend)} ثانیه`
                      : 'ارسال دوبارهٔ کد'}
                </button>
                <button type="button" className="btn btn--quiet btn--sm" onClick={changeMobile} disabled={pending !== null}>
                  تغییر شماره
                </button>
              </div>
            </form>
          )}

          <div className="auth-footnote">
            <span>با ورود، شرایط استفاده و سیاست حریم خصوصی را می‌پذیرید.</span>
            {process.env.NODE_ENV === 'development' ? (
              <Link href="/login/demo/">پیش‌نمایش خطاهای ورود</Link>
            ) : null}
          </div>
        </section>

        <aside className="auth-aside" aria-label="راهنمای ورود">
          <span className="auth-aside__index">ورود با شمارهٔ همراه</span>
          <h2 className="h2">یک کد، یک نشست امن</h2>
          <p>
            کد یک‌بارمصرف برای تأیید شماره است. پس از ورود، نقش‌های اختصاص‌یافته به حسابت را می‌بینی
            و اگر چند نقش داشته باشی، نقش فعال را خودت انتخاب می‌کنی.
          </p>
          <div className="auth-aside__rule" />
          <p className="micro">این نمونه در حالت توسعه از SMS آزمایشی استفاده می‌کند؛ پیامک واقعی ارسال نمی‌شود.</p>
        </aside>
      </div>
    </div>
  );
}
