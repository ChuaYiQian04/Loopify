import { request } from '../api/client'
import type { Address, Profile } from '../types/user'
const book = '/users/me/addresses'
export const addresses = (signal: AbortSignal) => request<Address[]>(book, 'GET', true, { signal })
export const saveAddress = (address: Address | null, data: Record<string, unknown>) =>
  request(address ? book + '/' + address.id : book, address ? 'PUT' : 'POST', true, { data })
export const removeAddress = (address: Address) =>
  request(book + '/' + address.id + '?updatedAt=' + encodeURIComponent(address.updatedAt), 'DELETE')
export const saveProfile = (data: FormData) => request<Profile>('/users/me', 'PUT', true, { data })
const path = '/users/me/login-methods'
export const methods = (signal: AbortSignal) =>
  request<{ googleLinked: boolean; hasPassword: boolean }>(path, 'GET', true, { signal })
export const security = (action: string, data: Record<string, unknown>) =>
  request(
    action === 'delete' || action === 'password' ? '/users/me/' + action : path + '/' + action,
    'POST',
    true,
    { data }
  )
