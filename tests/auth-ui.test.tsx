import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AccountPage from '@/app/account/page';
import LoginPage from '@/app/login/page';
import { routerMock } from './mocks/next-navigation';

const CHALLENGE_ID = '123e4567-e89b-42d3-a456-426614174000';
const USER_ID = 'c0f01692-a8d4-42f4-b16c-72a6774f118a';
const APPLICANT = { code: 'APPLICANT', titleFa: 'متقاضی نمایندگی' };
const FRANCHISOR = { code: 'FRANCHISOR', titleFa: 'واگذارکننده' };

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  const normalizedHeaders = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => normalizedHeaders[name.toLowerCase()] ?? null },
    text: async () => JSON.stringify(payload),
  } as unknown as Response;
}

function mePayload(roles = [APPLICANT], activeRole: typeof APPLICANT | typeof FRANCHISOR | null = APPLICANT) {
  return {
    user: {
      id: USER_ID,
      publicId: 'FP-UI-TEST',
      mobileE164: '+989121234567',
      status: 'ACTIVE',
    },
    roles,
    activeRole,
  };
}

function submitForm(input: HTMLElement) {
  const form = input.closest('form');
  if (!form) throw new Error('Expected the input to be inside a form.');
  fireEvent.submit(form);
}

beforeEach(() => {
  routerMock.push.mockReset();
  routerMock.replace.mockReset();
  routerMock.refresh.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('auth UI flows', () => {
  it('normalizes Persian mobile, requests OTP, verifies six Persian digits, and navigates to account', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(201, {
        challengeId: CHALLENGE_ID,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        delivery: { adapter: 'mock-only', label: 'MOCK ONLY' },
      }))
      .mockResolvedValueOnce(jsonResponse(200, { authenticated: true, userId: USER_ID }));
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);
    const mobile = screen.getByLabelText('شمارهٔ همراه');
    fireEvent.change(mobile, { target: { value: '۰۹۱۲۱۲۳۴۵۶۷' } });
    fireEvent.click(screen.getByRole('button', { name: 'ارسال کد یک‌بارمصرف' }));
    expect(await screen.findByLabelText('کد شش‌رقمی')).toBeTruthy();

    const [requestUrl, requestInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(requestUrl).toBe('/api/auth/request-otp');
    expect(JSON.parse(String(requestInit.body))).toEqual({ mobileE164: '+989121234567', purpose: 'LOGIN' });
    expect(requestInit.credentials).toBe('include');

    const code = screen.getByLabelText('کد شش‌رقمی');
    fireEvent.change(code, { target: { value: '۱۲۳۴۵۶' } });
    fireEvent.click(screen.getByRole('button', { name: 'تأیید و ورود' }));
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/account/'));
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/verify-otp');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ challengeId: CHALLENGE_ID, code: '123456' });
  });

  it('shows a Persian 422 country message and does not retry or leak the response code', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(422, { error: 'unsupported_country' }));
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText('شمارهٔ همراه'), { target: { value: '09121234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'ارسال کد یک‌بارمصرف' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('فقط شمارهٔ موبایل ایران');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(alert.textContent).not.toContain('unsupported_country');
  });

  it('shows failed/expired OTP copy and makes a fresh request available after expiry', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(201, {
        challengeId: CHALLENGE_ID,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        delivery: { adapter: 'mock-only', label: 'MOCK ONLY' },
      }))
      .mockResolvedValueOnce(jsonResponse(401, { error: 'invalid_otp' }))
      .mockResolvedValueOnce(jsonResponse(410, { error: 'otp_expired' }));
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText('شمارهٔ همراه'), { target: { value: '+989121234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'ارسال کد یک‌بارمصرف' }));
    const code = await screen.findByLabelText('کد شش‌رقمی');
    fireEvent.change(code, { target: { value: '111111' } });
    fireEvent.click(screen.getByRole('button', { name: 'تأیید و ورود' }));
    expect((await screen.findByRole('alert')).textContent).toContain('کد واردشده درست نیست');

    fireEvent.change(code, { target: { value: '222222' } });
    fireEvent.click(screen.getByRole('button', { name: 'تأیید و ورود' }));
    expect((await screen.findByRole('alert')).textContent).toContain('مهلت این کد پایان یافته است');
    const resend = screen.getByRole('button', { name: 'ارسال دوبارهٔ کد' });
    expect((resend as HTMLButtonElement).disabled).toBe(false);
  });

  it('explains that a replaced or consumed OTP must be requested again', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(201, {
        challengeId: CHALLENGE_ID,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        delivery: { adapter: 'mock-only', label: 'MOCK ONLY' },
      }))
      .mockResolvedValueOnce(jsonResponse(400, { error: 'invalid_or_consumed_challenge' }));
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText('شمارهٔ همراه'), { target: { value: '09121234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'ارسال کد یک‌بارمصرف' }));
    const code = await screen.findByLabelText('کد شش‌رقمی');
    fireEvent.change(code, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'تأیید و ورود' }));

    expect((await screen.findByRole('alert')).textContent).toContain('این کد دیگر معتبر نیست');
  });

  it('uses server Retry-After against wall-clock time before allowing another OTP request', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T12:00:00.000Z'));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(429, { error: 'rate_limited' }, { 'retry-after': '5' }))
      .mockResolvedValueOnce(jsonResponse(201, {
        challengeId: CHALLENGE_ID,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        delivery: { adapter: 'mock-only', label: 'MOCK ONLY' },
      }));
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);
    const mobile = screen.getByLabelText('شمارهٔ همراه');
    fireEvent.change(mobile, { target: { value: '09121234567' } });
    await act(async () => {
      submitForm(mobile);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    const send = screen.getByRole('button', { name: /تلاش دوباره پس از/ }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    const retry = screen.getByRole('button', { name: 'ارسال کد یک‌بارمصرف' }) as HTMLButtonElement;
    expect(retry.disabled).toBe(false);

    await act(async () => {
      submitForm(mobile);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByLabelText('کد شش‌رقمی')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('allows resending after the cooldown and keeps the OTP input reset', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T12:00:00.000Z'));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(201, {
        challengeId: CHALLENGE_ID,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        delivery: { adapter: 'mock-only', label: 'MOCK ONLY' },
      }))
      .mockResolvedValueOnce(jsonResponse(201, {
        challengeId: '123e4567-e89b-42d3-a456-426614174001',
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        delivery: { adapter: 'mock-only', label: 'MOCK ONLY' },
      }));
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);
    const mobile = screen.getByLabelText('شمارهٔ همراه');
    fireEvent.change(mobile, { target: { value: '09121234567' } });
    await act(async () => {
      submitForm(mobile);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    const code = screen.getByLabelText('کد شش‌رقمی');
    fireEvent.change(code, { target: { value: '123456' } });
    const resend = screen.getByRole('button', { name: /ارسال دوباره پس از/ }) as HTMLButtonElement;
    expect(resend.disabled).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    const ready = screen.getByRole('button', { name: 'ارسال دوبارهٔ کد' }) as HTMLButtonElement;
    expect(ready.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(ready);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect((screen.getByLabelText('کد شش‌رقمی') as HTMLInputElement).value).toBe('');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows an API timeout, then permits an explicit manual retry', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T12:00:00.000Z'));
    const fetchMock = vi.fn()
      .mockImplementationOnce((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      }))
      .mockResolvedValueOnce(jsonResponse(201, {
        challengeId: CHALLENGE_ID,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        delivery: { adapter: 'mock-only', label: 'MOCK ONLY' },
      }));
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);
    const mobile = screen.getByLabelText('شمارهٔ همراه');
    fireEvent.change(mobile, { target: { value: '09121234567' } });
    await act(async () => {
      submitForm(mobile);
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(12_000);
      await Promise.resolve();
    });
    expect(screen.getByRole('alert').textContent).toContain('پاسخی از سرور دریافت نشد');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      submitForm(mobile);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByLabelText('کد شش‌رقمی')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows network and malformed-response errors without crashing the form', async () => {
    const invalidJsonResponse = {
      ok: true,
      status: 201,
      headers: { get: () => null },
      text: async () => '<html>not json</html>',
    } as unknown as Response;
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(invalidJsonResponse);
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);
    const mobile = screen.getByLabelText('شمارهٔ همراه');
    fireEvent.change(mobile, { target: { value: '09121234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'ارسال کد یک‌بارمصرف' }));
    expect((await screen.findByRole('alert')).textContent).toContain('ارتباط با سرویس برقرار نشد');
    fireEvent.click(screen.getByRole('button', { name: 'ارسال کد یک‌بارمصرف' }));
    expect((await screen.findByRole('alert')).textContent).toContain('پاسخ سرویس قابل‌خواندن نبود');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('maps a locked OTP challenge to a Persian message', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(201, {
        challengeId: CHALLENGE_ID,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
        delivery: { adapter: 'mock-only', label: 'MOCK ONLY' },
      }))
      .mockResolvedValueOnce(jsonResponse(423, { error: 'otp_locked' }));
    vi.stubGlobal('fetch', fetchMock);

    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText('شمارهٔ همراه'), { target: { value: '09121234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'ارسال کد یک‌بارمصرف' }));
    const code = await screen.findByLabelText('کد شش‌رقمی');
    fireEvent.change(code, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'تأیید و ورود' }));
    expect((await screen.findByRole('alert')).textContent).toContain('قفل شده است');
  });

  it('retries /api/me after a malformed response instead of leaving a dead account screen', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(200, { user: {}, roles: 'invalid' }))
      .mockResolvedValueOnce(jsonResponse(200, mePayload()));
    vi.stubGlobal('fetch', fetchMock);

    render(<AccountPage />);
    expect(await screen.findByText(/پاسخ سرویس قابل‌خواندن نبود/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }));
    expect(await screen.findByRole('heading', { name: 'مشخصات حساب' })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows multi-role accounts and persists a role choice through the API', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(200, mePayload([APPLICANT, FRANCHISOR], null)))
      .mockResolvedValueOnce(jsonResponse(200, { activeRole: APPLICANT }));
    vi.stubGlobal('fetch', fetchMock);

    render(<AccountPage />);
    const applicant = await screen.findByRole('button', { name: /APPLICANT/ });
    expect(applicant.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(applicant);
    await waitFor(() => expect(applicant.getAttribute('aria-pressed')).toBe('true'));
    expect(fetchMock.mock.calls[1][0]).toBe('/api/me/active-role');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ roleCode: 'APPLICANT' });
  });

  it('turns a 401 during role selection into an expired-session login prompt', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(200, mePayload([APPLICANT, FRANCHISOR], null)))
      .mockResolvedValueOnce(jsonResponse(401, { error: 'unauthorized' }));
    vi.stubGlobal('fetch', fetchMock);

    render(<AccountPage />);
    fireEvent.click(await screen.findByRole('button', { name: /APPLICANT/ }));
    expect(await screen.findByRole('link', { name: 'ورود به حساب' })).toBeTruthy();
    expect(screen.getByText(/نشست شما منقضی یا نامعتبر است/)).toBeTruthy();
  });

  it('lets the user retry a role selection after a network failure', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(200, mePayload([APPLICANT, FRANCHISOR], null)))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse(200, { activeRole: APPLICANT }));
    vi.stubGlobal('fetch', fetchMock);

    render(<AccountPage />);
    const applicant = await screen.findByRole('button', { name: /APPLICANT/ });
    fireEvent.click(applicant);
    expect((await screen.findByRole('alert')).textContent).toContain('ارتباط با سرویس برقرار نشد');
    fireEvent.click(applicant);
    await waitFor(() => expect(applicant.getAttribute('aria-pressed')).toBe('true'));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('logs out through the API and redirects to login', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(200, mePayload()))
      .mockResolvedValueOnce(jsonResponse(200, { loggedOut: true }));
    vi.stubGlobal('fetch', fetchMock);

    render(<AccountPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'خروج از حساب' }));
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/login/'));
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/logout');
    expect(fetchMock.mock.calls[1][1]?.credentials).toBe('include');
  });

  it('allows retrying logout after a network failure', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(200, mePayload()))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse(200, { loggedOut: true }));
    vi.stubGlobal('fetch', fetchMock);

    render(<AccountPage />);
    const logoutButton = await screen.findByRole('button', { name: 'خروج از حساب' });
    fireEvent.click(logoutButton);
    expect((await screen.findByRole('alert')).textContent).toContain('ارتباط با سرویس برقرار نشد');
    fireEvent.click(logoutButton);
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/login/'));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('handles an expired session during logout without leaving a dead account screen', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(200, mePayload()))
      .mockResolvedValueOnce(jsonResponse(401, { error: 'unauthorized' }));
    vi.stubGlobal('fetch', fetchMock);

    render(<AccountPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'خروج از حساب' }));
    expect(await screen.findByRole('link', { name: 'ورود به حساب' })).toBeTruthy();
    expect(screen.getByText(/نشست شما منقضی یا نامعتبر است/)).toBeTruthy();
  });

  it('shows a login prompt when the initial /api/me request reports an expired session', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(401, { error: 'unauthorized' }));
    vi.stubGlobal('fetch', fetchMock);

    render(<AccountPage />);
    expect(await screen.findByRole('link', { name: 'ورود به حساب' })).toBeTruthy();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/me');
  });
});
