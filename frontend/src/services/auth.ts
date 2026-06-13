import { apiRequest, clearToken, setToken } from './api/client';
import type { CurrentUser } from '@/types/auth';
export async function login(username: string, password: string) { const res = await apiRequest<{ access_token: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }); setToken(res.access_token); }
export function getMe() { return apiRequest<CurrentUser>('/auth/me'); }
export function logout() { clearToken(); }

export function updateMe(payload: Partial<CurrentUser> & { password?: string }) { return apiRequest<CurrentUser>('/auth/me', { method: 'PUT', body: JSON.stringify(payload) }); }
