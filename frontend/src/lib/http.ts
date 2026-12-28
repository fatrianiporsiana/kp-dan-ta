export const API = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000/api';

const DEFAULT_TIMEOUT_MS = 15000;
const GET_CACHE_FRESH_TTL_MS = 10_000;
const GET_CACHE_STALE_TTL_MS = 60_000;

const TOKEN_KEY = 'auth_token';
const inflightGetRequests = new Map<string, Promise<unknown>>();
const getResponseCache = new Map<string, { data: unknown; fetchedAt: number }>();

export function invalidateHttpCache(prefix?: string): void {
  if (!prefix) {
    getResponseCache.clear();
    return;
  }
  for (const key of getResponseCache.keys()) {
    if (key.includes(prefix)) {
      getResponseCache.delete(key);
    }
  }
}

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
  } finally {
    getResponseCache.clear();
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

  const method = (init.method || 'GET').toUpperCase();
  const isGet = method === 'GET';
  const cacheKey = `${token ?? 'anon'}::${url}`;
  const canUseSwrCache = isGet && !init.signal && init.cache !== 'no-store';

  const fetchAndCache = (): Promise<T> => {
    const canDedupe = isGet && !init.signal;
    if (canDedupe) {
      const existing = inflightGetRequests.get(cacheKey);
      if (existing) {
        return existing as Promise<T>;
      }
    }

    const exec = (async (): Promise<T> => {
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

      if (canUseSwrCache) {
        getResponseCache.set(cacheKey, { data: body, fetchedAt: Date.now() });
      } else if (!isGet) {
        getResponseCache.clear();
      }

      return body as T;
    })();

    if (canDedupe) {
      inflightGetRequests.set(cacheKey, exec);
      return exec.finally(() => {
        if (inflightGetRequests.get(cacheKey) === exec) {
          inflightGetRequests.delete(cacheKey);
        }
      });
    }

    return exec;
  };

  if (canUseSwrCache) {
    const cached = getResponseCache.get(cacheKey);
    if (cached) {
      const age = Date.now() - cached.fetchedAt;
      if (age < GET_CACHE_FRESH_TTL_MS) {
        return cached.data as T;
      }
      if (age < GET_CACHE_STALE_TTL_MS) {
        void fetchAndCache().catch(() => undefined);
        return cached.data as T;
      }
    }
  }

  return fetchAndCache();
}
