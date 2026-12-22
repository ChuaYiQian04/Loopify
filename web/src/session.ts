import axios from 'axios'

export type Profile = {
  id: number
  displayName: string
  email: string
  roles: string[]
  phone: string | null
  bio: string | null
  avatar: string | null
  version: number
}
type Access = { accessToken: string; expiresIn: number }

export const apiBase =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV || location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    ? location.protocol + '//' + location.hostname + ':8082/api'
    : '/api')
const api = axios.create({
  baseURL: apiBase,
  timeout: 12000,
  withCredentials: true,
  headers: { 'X-Loopify-Web': '1' },
})

let token: string | undefined
let expires = 0
let rotation: Promise<void> | undefined
const sessionKey = 'loopify.session'
const locks = navigator.locks
// Serialize use of the rotating, shared cookie across browser tabs.
function exclusive<T>(work: () => Promise<T>) {
  return locks ? locks.request('loopify-auth', work) : work()
}
function accept(data: Access) {
  token = data.accessToken
  expires = Date.now() + data.expiresIn * 1000
}
function renew() {
  rotation ??= exclusive(async () => {
    const { data } = await api.post<Access>('/auth/web/refresh')
    accept(data)
  }).finally(() => {
    rotation = undefined
  })
  return rotation
}
export async function socketCredentials() {
  if (!token || expires < Date.now() + 15000) await renew()
  return { authorization: 'Bearer ' + token, expires }
}

export function profile() {
  return request<Profile>('/users/me')
}

export async function request<T>(
  url: string,
  method = 'GET',
  authenticated = true,
  options: { signal?: AbortSignal; data?: unknown; responseType?: 'blob' } = {},
) {
  if (!authenticated) return (await api.get<T>(url, options)).data
  if (!token || expires < Date.now() + 15000) await renew()
  const fetch = () =>
    api.request<T>({
      url,
      method,
      ...options,
      timeout: options.data instanceof FormData ? 60000 : 12000,
      headers: { Authorization: 'Bearer ' + token },
    })
  const previous = token
  try {
    return (await fetch()).data
  } catch (e) {
    if (!axios.isAxiosError(e) || e.response?.status !== 401) throw e
    if (previous === token) await renew()
    return (await fetch()).data
  }
}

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
async function signIn(path: string, body: Record<string, string>) {
  await exclusive(async () => {
    const { data } = await api.post<Access>(path, body)
    accept(data)
    localStorage.setItem(sessionKey, crypto.randomUUID())
  })
  return profile()
}
export async function logout() {
  await exclusive(async () => {
    await api.post('/auth/web/logout')
    forget()
  })
}
export function forget() {
  token = undefined
  localStorage.removeItem(sessionKey)
}
export function hasSession() {
  return !!localStorage.getItem(sessionKey)
}
export function listenForSessionChanges(event: StorageEvent) {
  if (event.key === sessionKey) window.location.reload()
}
