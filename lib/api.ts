export type ApiRole = {
  code: string;
  titleFa: string;
};

export type MeResponse = {
  user: {
    id: string;
    publicId: string;
    mobileE164: string;
    status: string;
  };
  roles: ApiRole[];
  activeRole: ApiRole | null;
};

export type OtpRequestResponse = {
  challengeId: string;
  expiresAt: string;
  delivery: { adapter: string; label: string };
  /** The local mock API may return this. It must never be rendered or stored by the client. */
  devOtp?: string;
};

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE ?? '').trim().replace(/\/+$/, '');
const API_TIMEOUT_MS = 12_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IRAN_E164_RE = /^\+989\d{9}$/;

function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly retryAfterSeconds: number | null;

  constructor(status: number, code: string | null, retryAfterSeconds: number | null = null) {
    super(code ?? `http_${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function toAsciiDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

/** Accepts Persian/ASCII local numbers, +98… and 0098…; returns strict Iranian E.164. */
export function normalizeIranianMobile(value: string): string | null {
  let normalized = toAsciiDigits(value).trim().replace(/[\s()-]/g, '');

  if (/^09\d{9}$/.test(normalized)) {
    normalized = `+98${normalized.slice(1)}`;
  } else if (/^0098/.test(normalized)) {
    normalized = `+98${normalized.slice(4)}`;
  }

  return IRAN_E164_RE.test(normalized) ? normalized : null;
}

/** Parse Retry-After seconds or HTTP-date, using the response Date to avoid client clock skew. */
export function parseRetryAfterSeconds(
  retryAfter: string | null,
  responseDate: string | null = null,
  now = Date.now(),
): number | null {
  if (!retryAfter) return null;
  const value = retryAfter.trim();
  if (/^\d+(?:\.\d+)?$/.test(value)) return Math.max(0, Math.ceil(Number(value)));

  const retryAt = Date.parse(value);
  if (!Number.isFinite(retryAt)) return null;
  const serverNow = responseDate ? Date.parse(responseDate) : Number.NaN;
  const referenceNow = Number.isFinite(serverNow) ? serverNow : now;
  return Math.max(0, Math.ceil((retryAt - referenceNow) / 1000));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isApiRole(value: unknown): value is ApiRole {
  return isRecord(value)
    && typeof value.code === 'string'
    && /^[A-Z][A-Z0-9_]{0,63}$/.test(value.code)
    && typeof value.titleFa === 'string'
    && value.titleFa.length > 0;
}

function invalidResponse(): never {
  throw new ApiError(502, 'invalid_response');
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const response = await fetch(apiUrl(path), {
      ...init,
      headers,
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'include',
    });
    const responseText = await response.text();
    let payload: unknown = null;
    if (responseText) {
      try {
        payload = JSON.parse(responseText);
      } catch {
        payload = null;
      }
    }

    if (!response.ok) {
      const body = isRecord(payload) ? payload : {};
      const code = typeof body.error === 'string' ? body.error : null;
      const retryAfter = parseRetryAfterSeconds(
        response.headers.get('retry-after'),
        response.headers.get('date'),
      );
      throw new ApiError(response.status, code, retryAfter);
    }
    if (payload === null) invalidResponse();
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) throw new ApiError(0, 'request_timeout');
    throw error;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

export async function requestOtp(
  mobileE164: string,
  purpose: 'LOGIN' | 'SIGNUP' = 'LOGIN',
): Promise<OtpRequestResponse> {
  const payload = await apiRequest<unknown>('/api/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify({ mobileE164, purpose }),
  });
  if (
    !isRecord(payload)
    || typeof payload.challengeId !== 'string'
    || !UUID_RE.test(payload.challengeId)
    || typeof payload.expiresAt !== 'string'
    || !Number.isFinite(Date.parse(payload.expiresAt))
    || !isRecord(payload.delivery)
    || typeof payload.delivery.adapter !== 'string'
    || typeof payload.delivery.label !== 'string'
  ) invalidResponse();
  return payload as OtpRequestResponse;
}

export async function verifyOtp(
  challengeId: string,
  code: string,
): Promise<{ authenticated: true; userId: string }> {
  const payload = await apiRequest<unknown>('/api/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ challengeId, code }),
  });
  if (!isRecord(payload) || payload.authenticated !== true || typeof payload.userId !== 'string') invalidResponse();
  return payload as { authenticated: true; userId: string };
}

export async function getMe(): Promise<MeResponse> {
  const payload = await apiRequest<unknown>('/api/me', { method: 'GET' });
  if (!isRecord(payload) || !isRecord(payload.user) || !Array.isArray(payload.roles)) invalidResponse();
  if (
    typeof payload.user.id !== 'string'
    || typeof payload.user.publicId !== 'string'
    || typeof payload.user.mobileE164 !== 'string'
    || !IRAN_E164_RE.test(payload.user.mobileE164)
    || typeof payload.user.status !== 'string'
    || !payload.roles.every(isApiRole)
    || !(payload.activeRole === null || isApiRole(payload.activeRole))
  ) invalidResponse();
  if (payload.activeRole && !payload.roles.some((role) => role.code === (payload.activeRole as ApiRole).code)) {
    invalidResponse();
  }
  return payload as MeResponse;
}

export async function selectActiveRole(roleCode: string): Promise<{ activeRole: ApiRole }> {
  const payload = await apiRequest<unknown>('/api/me/active-role', {
    method: 'POST',
    body: JSON.stringify({ roleCode }),
  });
  if (!isRecord(payload) || !isApiRole(payload.activeRole)) invalidResponse();
  return payload as { activeRole: ApiRole };
}

export async function logout(): Promise<{ loggedOut: true }> {
  const payload = await apiRequest<unknown>('/api/auth/logout', { method: 'POST' });
  if (!isRecord(payload) || payload.loggedOut !== true) invalidResponse();
  return payload as { loggedOut: true };
}

/** Shared Persian copy for server/API failures and the development-only error-state demo. */
export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === 'request_timeout') {
    return 'پاسخی از سرور دریافت نشد. اتصال را بررسی کنید و دوباره تلاش کنید.';
  }
  if (error instanceof ApiError && error.code === 'invalid_response') {
    return 'پاسخ سرویس قابل‌خواندن نبود. کمی بعد دوباره تلاش کنید.';
  }
  if (!(error instanceof ApiError)) {
    return 'ارتباط با سرویس برقرار نشد. اتصال اینترنت و نشانی سرویس را بررسی کنید.';
  }

  if (error.status === 422 || error.code === 'unsupported_country') {
    return 'این شماره پشتیبانی نمی‌شود؛ فقط شمارهٔ موبایل ایران با پیش‌شمارهٔ ۹۸ پذیرفته می‌شود.';
  }
  if (error.status === 423 || error.code === 'otp_locked') {
    return 'کد یک‌بارمصرف پس از چند تلاش نادرست قفل شده است. برای ادامه، کد تازه درخواست کنید.';
  }
  if (error.status === 429 || error.code === 'rate_limited') {
    return 'درخواست‌های زیادی در زمان کوتاه ثبت شده است. کمی صبر کنید و دوباره تلاش کنید.';
  }
  if (error.status === 401 && error.code === 'invalid_otp') {
    return 'کد واردشده درست نیست. دوباره بررسی کنید.';
  }
  if (error.status === 401 || error.code === 'unauthorized') {
    return 'نشست شما منقضی یا نامعتبر است. دوباره وارد حساب شوید.';
  }
  if (error.status === 410 || error.code === 'otp_expired') {
    return 'مهلت این کد پایان یافته است. کد تازه بگیرید.';
  }
  if (error.status === 409 && error.code === 'role_already_active') {
    return 'این نقش همین حالا فعال است.';
  }
  if (error.code === 'invalid_or_consumed_challenge' || error.code === 'challenge_state_changed') {
    return 'این کد دیگر معتبر نیست. یک کد تازه درخواست کنید.';
  }
  if (error.status === 403 && error.code === 'role_not_assigned') {
    return 'این نقش به حساب شما اختصاص ندارد.';
  }
  if (error.status >= 500) {
    return 'سرویس ورود موقتاً در دسترس نیست. کمی بعد دوباره تلاش کنید.';
  }
  return 'درخواست انجام نشد. اطلاعات را بررسی کنید و دوباره تلاش کنید.';
}
