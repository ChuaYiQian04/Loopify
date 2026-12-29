import { http, request } from '../api/client';
import type { Providers, SecurityInput } from '../types/user';
export const register = (displayName: string, email: string, password: string) =>
  http.post('/auth/register', { displayName, email, password });
export const recover = (email: string) => http.post('/auth/forgot-password', { email });

export const authService = {
  providers: () => request<Providers>('/auth/providers'),
  reset: (input: { token: string; password: string }) =>
    request<void>('/auth/reset-password', 'POST', input),
  security: ({ mode, confirmation, current, password, credential }: SecurityInput) => {
    if (mode === 'delete')
      return request<void>('/users/me/delete', 'POST', {
        confirmation,
        password: credential ? undefined : current,
        credential,
      });
    const suffix = mode === 'password' ? 'password' : 'login-methods/' + mode + '?mobile=true';
    return request<void>('/users/me/' + suffix, 'POST', {
      currentPassword: current || undefined,
      password,
      credential,
    });
  },
};
