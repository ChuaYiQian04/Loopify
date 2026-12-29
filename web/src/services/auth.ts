import { api, signIn } from '../api/client'
export async function register(email: string, password: string, displayName: string) {
  await api.post('/auth/register', { email, password, displayName })
}
export function login(email: string, password: string) {
  return signIn('/auth/web/login', { email, password })
}
export function googleLogin(credential: string) {
  return signIn('/auth/web/google', { credential })
}
export async function googleClientId(signal: AbortSignal) {
  const { data } = await api.get<{ googleClientId: string }>('/auth/web/providers', { signal })
  return data.googleClientId
}
export async function forgotPassword(email: string) {
  await api.post('/auth/forgot-password', { email })
}
export async function resetPassword(token: string, password: string) {
  await api.post('/auth/reset-password', { token, password })
}
