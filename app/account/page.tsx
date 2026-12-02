'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Crumbs, Notice } from '@/components/ui';
import { ApiError, authErrorMessage, getMe, logout, selectActiveRole, type MeResponse } from '@/lib/api';
import { faNum } from '@/lib/fa';

const statusLabels: Record<string, string> = {
  ACTIVE: 'فعال',
  PENDING_PHONE: 'در انتظار تأیید شماره',
  SUSPENDED: 'معلق',
  CLOSED: 'بسته‌شده',
};

/** نمایش ماسک‌شده شماره برای حساب خود کاربر: ‎+989121234559 → ۰۹۱۲***۴۵۵۹ */
function maskMobile(mobileE164: string): string {
  const national = mobileE164.startsWith('+98') ? `0${mobileE164.slice(3)}` : mobileE164;
  if (national.length < 8) return '***';
  return faNum(`${national.slice(0, 4)}***${national.slice(-4)}`);
}

export default function AccountPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectingRole, setSelectingRole] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setUnauthenticated(false);
    setErrorMessage('');
    getMe()
      .then((result) => {
        if (!cancelled) setProfile(result);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setProfile(null);
        if (error instanceof ApiError && error.status === 401) {
          setUnauthenticated(true);
        } else {
          setErrorMessage(authErrorMessage(error));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function markSessionExpired() {
    setProfile(null);
    setUnauthenticated(true);
    setErrorMessage('نشست شما منقضی یا نامعتبر است. برای ادامه دوباره وارد شوید.');
  }

  async function handleSelectRole(roleCode: string) {
    if (!profile || profile.activeRole?.code === roleCode || selectingRole) return;
    setSelectingRole(roleCode);
    setErrorMessage('');
    try {
      const result = await selectActiveRole(roleCode);
      setProfile((current) => current ? { ...current, activeRole: result.activeRole } : current);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        markSessionExpired();
      } else if (error instanceof ApiError && error.code === 'role_already_active') {
        try {
          setProfile(await getMe());
          setErrorMessage(authErrorMessage(error));
        } catch (refreshError) {
          if (refreshError instanceof ApiError && refreshError.status === 401) markSessionExpired();
          else setErrorMessage(authErrorMessage(refreshError));
        }
      } else {
        setErrorMessage(authErrorMessage(error));
      }
    } finally {
      setSelectingRole('');
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    setErrorMessage('');
    try {
      await logout();
      router.replace('/login/');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) markSessionExpired();
      else setErrorMessage(authErrorMessage(error));
      setLoggingOut(false);
    }
  }

  function retryProfile() {
    setProfile(null);
    setUnauthenticated(false);
    setErrorMessage('');
    setLoading(true);
    setReloadKey((key) => key + 1);
  }

  return (
    <div className="container auth-page">
      <Crumbs items={[{ href: '/', label: 'خانه' }, { label: 'حساب کاربری' }]} />

      <header className="page-head">
        <span className="eyebrow">حساب کاربری</span>
        <h1 className="h1" style={{ marginTop: '0.65rem' }}>نمای کلی حساب</h1>
        <p className="lead" style={{ marginTop: '0.55rem' }}>
          اطلاعات و نقش‌های فعال حساب از سرویس احراز هویت دریافت می‌شود.
        </p>
      </header>

      {profile && errorMessage ? (
        <div className="auth-alert" role="alert" aria-live="polite">{errorMessage}</div>
      ) : null}

      {loading ? (
        <section className="auth-card auth-account-card" aria-live="polite">
          <p className="muted">در حال دریافت اطلاعات حساب…</p>
        </section>
      ) : unauthenticated ? (
        <section className="auth-card auth-account-card">
          <Notice kind="info" title="نشست فعال پیدا نشد">
            {errorMessage || 'برای دیدن اطلاعات حساب، دوباره وارد شوید.'}
          </Notice>
          <Link className="btn btn--primary" href="/login/" style={{ marginTop: '1.2rem' }}>
            ورود به حساب
          </Link>
        </section>
      ) : profile ? (
        <div className="account-layout">
          <section className="auth-card auth-account-card" aria-labelledby="account-profile-title">
            <div className="auth-card__topline">
              <span className="badge badge--ok">{statusLabels[profile.user.status] ?? profile.user.status}</span>
              <span className="micro muted">شناسهٔ کاربر: {profile.user.publicId}</span>
            </div>
            <h2 className="h2" id="account-profile-title">مشخصات حساب</h2>
            <dl className="account-facts">
              <div>
                <dt>شمارهٔ همراه</dt>
                <dd dir="ltr">{maskMobile(profile.user.mobileE164)}</dd>
              </div>
            </dl>

            <div className="account-role-section">
              <div>
                <h3 className="h3">نقش فعال</h3>
                <p className="help">
                  {profile.roles.length > 1
                    ? 'برای ادامه، یکی از نقش‌های اختصاص‌یافته را انتخاب کن.'
                    : 'نقش اختصاص‌یافته به حساب به‌صورت خودکار فعال شده است.'}
                </p>
              </div>

              {profile.roles.length > 1 ? (
                <div className="account-role-list" role="group" aria-label="انتخاب نقش فعال">
                  {profile.roles.map((role) => {
                    const active = profile.activeRole?.code === role.code;
                    const pending = selectingRole === role.code;
                    return (
                      <button
                        key={role.code}
                        type="button"
                        className="account-role-option"
                        aria-pressed={active}
                        disabled={Boolean(selectingRole) || active}
                        onClick={() => handleSelectRole(role.code)}
                      >
                        <span className="account-role-option__copy">
                          <strong>{role.titleFa}</strong>
                          <small>{role.code}</small>
                        </span>
                        <span className="account-role-option__state">
                          {pending ? 'در حال ثبت…' : active ? 'فعال' : 'انتخاب'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : profile.activeRole ? (
                <div className="account-role-current">
                  <span className="badge badge--info">{profile.activeRole.titleFa}</span>
                  <span className="micro muted">{profile.activeRole.code}</span>
                </div>
              ) : (
                <p className="muted small">هنوز نقشی به حساب اختصاص داده نشده است.</p>
              )}
            </div>

            <div className="account-actions">
              <button type="button" className="btn btn--ghost" onClick={handleLogout} disabled={loggingOut}>
                {loggingOut ? 'در حال خروج…' : 'خروج از حساب'}
              </button>
              <Link href="/opportunities/" className="btn btn--quiet">دیدن فرصت‌ها</Link>
            </div>
          </section>

          <aside className="auth-aside auth-aside--light">
            <span className="auth-aside__index">نشست امن</span>
            <h2 className="h2">دسترسی متناسب با نقش</h2>
            <p>
              نقش فعال مشخص می‌کند کدام بخش‌های حساب در دسترس باشد. انتخاب نقش فقط از میان نقش‌هایی
              ممکن است که قبلاً برای این حساب ثبت شده‌اند.
            </p>
          </aside>
        </div>
      ) : (
        <section className="auth-card auth-account-card" role="status">
          <Notice kind="warn" title="اطلاعات حساب دریافت نشد">
            {errorMessage || 'کمی بعد دوباره تلاش کنید.'}
          </Notice>
          <button type="button" className="btn btn--primary" onClick={retryProfile} style={{ marginTop: '1.2rem' }}>
            تلاش دوباره
          </button>
        </section>
      )}
    </div>
  );
}
