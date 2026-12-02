'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Crumbs, Notice } from '@/components/ui';
import { faNum } from '@/lib/fa';
import { api, ApiError, errorMessage, isApiConfigured, maskMobile, type MeResponse } from '@/lib/api';

type State =
  | { kind: 'loading' }
  | { kind: 'guest' }
  | { kind: 'ready'; me: MeResponse }
  | { kind: 'error'; message: string };

export default function AccountPage() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [busyRole, setBusyRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const me = await api.me();
      setState({ kind: 'ready', me });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setState({ kind: 'guest' });
        return;
      }
      setState({ kind: 'error', message: errorMessage(caught) });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function chooseRole(roleCode: string) {
    setBusyRole(roleCode);
    setError(null);
    try {
      await api.setActiveRole(roleCode);
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyRole(null);
    }
  }

  async function logout() {
    setError(null);
    try {
      await api.logout();
    } catch {
      // حتی اگر باطل‌کردن نشست پاسخ نداد، کاربر باید از حالت وارد‌شده خارج شود.
    }
    setState({ kind: 'guest' });
  }

  return (
    <div className="container" style={{ paddingBottom: '3.5rem' }}>
      <Crumbs items={[{ href: '/', label: 'خانه' }, { label: 'حساب من' }]} />

      <header className="page-head">
        <span className="eyebrow">حساب</span>
        <h1 className="h1" style={{ marginTop: '0.8rem' }}>
          حساب من
        </h1>
        <p className="lead" style={{ marginTop: '0.7rem' }}>
          نقش فعال تعیین می‌کند چه پرونده‌هایی را می‌بینی. تغییر نقش، دسترسی را عوض می‌کند؛ نه هویت را.
        </p>
      </header>

      {!isApiConfigured() ? (
        <Notice kind="warn" title="سرویس احراز هویت مستقر نشده">
          این صفحه برای نمایش ساخته شده است، ولی سایت فعلی ایستا است و به API وصل نیست. پس از استقرار
          سرویس، همین صفحه دادهٔ واقعی نشان می‌دهد.
        </Notice>
      ) : null}

      {error ? (
        <div style={{ marginTop: '1rem' }} role="alert">
          <Notice kind="warn">{error}</Notice>
        </div>
      ) : null}

      {state.kind === 'loading' ? (
        <p className="muted small" style={{ marginTop: '1.6rem' }} aria-live="polite">
          در حال خواندن وضعیت حساب…
        </p>
      ) : null}

      {state.kind === 'guest' ? (
        <section style={{ marginTop: '1.6rem', maxWidth: '34rem' }}>
          <Notice kind="info" title="وارد نشده‌اید">
            برای دیدن پرونده و نقش‌ها باید با شمارهٔ همراه وارد شوید.
          </Notice>
          <div className="auth-actions">
            <Link href="/login/" className="btn btn--primary">
              ورود با شمارهٔ همراه
              <span className="btn__arrow" aria-hidden="true">←</span>
            </Link>
            <Link href="/join/" className="btn btn--quiet btn--sm">
              ساخت پروندهٔ جدید
            </Link>
          </div>
        </section>
      ) : null}

      {state.kind === 'error' ? (
        <section style={{ marginTop: '1.6rem', maxWidth: '34rem' }}>
          <Notice kind="warn" title="خواندن حساب ممکن نشد">
            {state.message}
          </Notice>
          <div className="auth-actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void load()}>
              تلاش دوباره
            </button>
          </div>
        </section>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="auth-grid" style={{ marginTop: '1.4rem' }}>
          <section className="auth-grid__main">
            <dl className="kv">
              <dt>شناسهٔ عمومی</dt>
              <dd dir="ltr" style={{ fontFamily: 'var(--font-display)', letterSpacing: '0.04em' }}>
                {state.me.user.publicId}
              </dd>
              <dt>شمارهٔ همراه</dt>
              <dd>{faNum(maskMobile(state.me.user.mobileE164))}</dd>
              <dt>وضعیت حساب</dt>
              <dd>{state.me.user.status === 'ACTIVE' ? 'فعال' : state.me.user.status}</dd>
              <dt>نقش فعال</dt>
              <dd>{state.me.activeRole ? state.me.activeRole.titleFa : 'انتخاب نشده'}</dd>
            </dl>

            <h2 className="h2" style={{ marginTop: '2rem', fontSize: '1.15rem' }}>
              نقش‌های شما
            </h2>

            {state.me.roles.length === 0 ? (
              <Notice kind="warn" title="هیچ نقشی تخصیص نیافته">
                حساب ساخته شده ولی نقشی برای آن تعریف نشده است. با پشتیبانی تماس بگیرید.
              </Notice>
            ) : (
              <>
                <div className="roles-grid">
                  {state.me.roles.map((role) => {
                    const active = state.me.activeRole?.code === role.code;
                    return (
                      <button
                        key={role.code}
                        type="button"
                        className="role-pick"
                        aria-pressed={active}
                        disabled={active || busyRole !== null}
                        onClick={() => void chooseRole(role.code)}
                      >
                        <span className="role-pick__code">{role.code}</span>
                        <span className="role-pick__title">{role.titleFa}</span>
                        <span className="micro muted">
                          {active
                            ? 'همین حالا فعال است'
                            : busyRole === role.code
                              ? 'در حال تغییر…'
                              : 'انتخاب این نقش'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {state.me.roles.length > 1 && !state.me.activeRole ? (
                  <p className="micro muted" style={{ marginTop: '0.9rem', lineHeight: 1.9 }}>
                    چند نقش دارید؛ تا یکی را انتخاب نکنید، پرونده‌ها نمایش داده نمی‌شوند.
                  </p>
                ) : null}
              </>
            )}

            <div className="auth-actions">
              <Link href="/join/" className="btn btn--ghost btn--sm">
                ادامهٔ پرونده
                <span className="btn__arrow" aria-hidden="true">←</span>
              </Link>
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => void logout()}>
                خروج از حساب
              </button>
            </div>
          </section>

          <aside className="auth-aside">
            <div className="auth-aside__title">دسترسی چطور کنترل می‌شود</div>
            <ol className="auth-list">
              <li>
                <span className="auth-list__n">۰۱</span>
                <span>هر درخواست، نشست سرورساید و نقش فعال همان نشست را بررسی می‌کند.</span>
              </li>
              <li>
                <span className="auth-list__n">۰۲</span>
                <span>نقشی که به شما تخصیص نیافته باشد، حتی با درخواست دستی هم فعال نمی‌شود.</span>
              </li>
              <li>
                <span className="auth-list__n">۰۳</span>
                <span>هر تغییر نقش در گزارش ممیزی با زمان و نشست ثبت می‌شود.</span>
              </li>
            </ol>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
