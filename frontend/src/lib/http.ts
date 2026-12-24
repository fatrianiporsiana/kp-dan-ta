export const API = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000/api';

const DEFAULT_TIMEOUT_MS = 15000;

const TOKEN_KEY = 'auth_token';

export class HttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

let onUnauthorizedHandler: (() => void) | null = null;

export function setOnUnauthorized(cb: (() => void) | null): void {
  onUnauthorizedHandler = cb;
}

export function getAuthToken(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Abaikan error storage
  }
}

export function clearAuthToken(): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Abaikan error storage
  }
}

interface LaravelErrorBody {
  message?: string;
  errors?: Record<string, string[] | string>;
}

function extractErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object') {
    const err = body as LaravelErrorBody;
    if (err.errors && typeof err.errors === 'object') {
      const first = Object.values(err.errors)[0];
      if (Array.isArray(first) && first[0]) return first[0];
      if (typeof first === 'string' && first) return first;
    }
    if (typeof err.message === 'string' && err.message.trim()) {
      return err.message;
    }
  }
  if (status === 401) return 'Sesi berakhir. Silakan masuk kembali.';
  if (status === 403) return 'Anda tidak memiliki akses.';
  return `Permintaan gagal (${status}).`;
}

export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = path.startsWith('http')
    ? path
    : `${API}${path.startsWith('/') ? path : `/${path}`}`;

  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, DEFAULT_TIMEOUT_MS);

  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  let res: Response;
  try {
    res = await fetch(url, { ...init, headers, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new Error('Permintaan ke server timeout. Periksa koneksi backend dan coba lagi.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }

  let body: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      body = await res.json();
    } catch {
      body = null;
    }
  }

  if (res.status === 401) {
    clearAuthToken();
    onUnauthorizedHandler?.();
    throw new HttpError(extractErrorMessage(body, res.status), res.status);
  }

  if (!res.ok) {
    throw new HttpError(extractErrorMessage(body, res.status), res.status);
  }

  return body as T;
}
