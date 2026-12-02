/**
 * کلاینت کوچک API. هیچ رازی اینجا نیست؛ همه‌چیز با کوکی HttpOnly کار می‌کند.
 * آدرس پایه در زمان بیلد از NEXT_PUBLIC_API_BASE خوانده می‌شود.
 * اگر خالی باشد، درخواست‌ها به همان مبدأ (same-origin) می‌روند.
 */

export type Role = { code: string; titleFa: string };

export type MeResponse = {
  user: { id: string; publicId: string; mobileE164: string; status: string };
  roles: Role[];
  activeRole: Role | null;
};

export type OtpChallenge = {
  challengeId: string;
  expiresAt: string;
  delivery?: { adapter: string; label: string };
  devOtp?: string;
};

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');

export function apiBase(): string {
  return API_BASE;
}

export function isApiConfigured(): boolean {
  return API_BASE !== '';
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly payload?: Record<string, unknown>,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      credentials: 'include',
      headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
    });
  } catch {
    throw new ApiError(0, 'network_unavailable');
  }

  const text = await response.text();
  let body: Record<string, unknown> = {};
  if (text) {
    try {
      body = JSON.parse(text) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  if (!response.ok) {
    const code = typeof body.error === 'string' ? body.error : 'unknown_error';
    throw new ApiError(response.status, code, body);
  }

  return body as T;
}

export const api = {
  requestOtp(mobileE164: string, purpose: 'LOGIN' | 'SIGNUP' = 'LOGIN') {
    return call<OtpChallenge>('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ mobileE164, purpose }),
    });
  },

  verifyOtp(challengeId: string, code: string) {
    return call<{ authenticated: boolean; userId: string }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ challengeId, code }),
    });
  },

  me() {
    return call<MeResponse>('/api/me', { method: 'GET' });
  },

  setActiveRole(roleCode: string) {
    return call<{ activeRole: Role }>('/api/me/active-role', {
      method: 'POST',
      body: JSON.stringify({ roleCode }),
    });
  },

  logout() {
    return call<{ loggedOut: boolean }>('/api/auth/logout', { method: 'POST' });
  },
};

/* --------------------------- شمارهٔ موبایل --------------------------- */

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** ورودی کاربر را به E.164 ایرانی تبدیل می‌کند؛ null یعنی نامعتبر. */
export function normalizeIranMobile(input: string): string | null {
  let value = '';
  for (const char of input) {
    const fa = FA_DIGITS.indexOf(char);
    const ar = AR_DIGITS.indexOf(char);
    value += fa >= 0 ? String(fa) : ar >= 0 ? String(ar) : char;
  }

  value = value.replace(/[\s\-().]/g, '');
  if (value.startsWith('+98')) value = value.slice(3);
  else if (value.startsWith('0098')) value = value.slice(4);
  else if (value.startsWith('0')) value = value.slice(1);

  return /^9\d{9}$/.test(value) ? `+98${value}` : null;
}

/** +989121234567 → ۰۹۱۲***۴۵۶۷ برای نمایش. */
export function maskMobile(e164: string): string {
  const national = e164.startsWith('+98') ? `0${e164.slice(3)}` : e164;
  if (national.length < 8) return national;
  return `${national.slice(0, 4)}***${national.slice(-4)}`;
}

/** پیام فارسی برای کدهای خطای API. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'unsupported_country':
        return 'فقط شمارهٔ همراه ایران پذیرفته می‌شود. شماره را با ۰۹ شروع کنید.';
      case 'rate_limited':
        return 'درخواست‌های پیاپی زیاد بود. یک دقیقه صبر کنید و دوباره تلاش کنید.';
      case 'otp_locked':
        return 'تعداد تلاش‌های نادرست از حد گذشت. کد تازه بگیرید.';
      case 'otp_expired':
        return 'کد منقضی شده است. کد تازه بگیرید.';
      case 'invalid_otp': {
        const remaining = error.payload?.attemptsRemaining;
        return typeof remaining === 'number'
          ? `کد نادرست است. ${remaining} تلاش دیگر باقی مانده.`
          : 'کد نادرست است.';
      }
      case 'invalid_or_consumed_challenge':
        return 'این کد قبلاً استفاده شده است. کد تازه بگیرید.';
      case 'role_not_assigned':
        return 'این نقش برای حساب شما فعال نیست.';
      case 'role_already_active':
        return 'این نقش از قبل فعال است.';
      case 'unauthorized':
        return 'نشست شما معتبر نیست. دوباره وارد شوید.';
      case 'network_unavailable':
        return 'سرویس ورود در دسترس نیست. اتصال شبکه یا آدرس سرویس را بررسی کنید.';
      default:
        return 'خطای نامشخص. اگر تکرار شد، بعداً تلاش کنید.';
    }
  }
  return 'خطای نامشخص.';
}
