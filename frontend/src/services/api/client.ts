export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000/api/v1';
export const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_BASE_URL ?? `${API_BASE_URL.replace(/^http/, 'ws').replace(/\/api\/v1\/?$/, '')}/api/v1/ws`;

export class ApiError extends Error { constructor(public status: number, message: string, public details?: unknown) { super(message); } }
export function getToken(): string | null { if (typeof window === 'undefined') return null; return window.localStorage.getItem('access_token'); }
export function setToken(token: string) { window.localStorage.setItem('access_token', token); }
export function clearToken() { window.localStorage.removeItem('access_token'); }
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  if (!response.ok) { const data = await response.json().catch(() => null); throw new ApiError(response.status, data?.detail ?? 'API error', data); }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function getAuthenticatedWebSocketUrl(path: string): string | null {
  const token = getToken();
  if (!token) return null;
  const cleanBase = WS_BASE_URL.replace(/\/$/, '');
  const cleanPath = path
    .replace(/^\/api\/v1\/ws\/?/, '')
    .replace(/^\/ws\/?/, '')
    .replace(/^\/?/, '');
  const separator = cleanPath.includes('?') ? '&' : '?';
  return `${cleanBase}/${cleanPath}${separator}token=${encodeURIComponent(token)}`;
}
