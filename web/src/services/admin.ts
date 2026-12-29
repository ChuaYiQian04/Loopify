import { locale } from '../i18n'
import { request } from '../api/client'

export type Overview = {
  activeUsers: number
  suspendedUsers: number
  activeListings: number
  hiddenListings: number
  pendingReports: number
  pendingRefunds: number
  days: { date: string; orders: number; paid: number }[]
}
export type Member = {
  id: number
  name: string
  status: string
  admin: boolean
  version: number
  joined: string
}
export type Listing = {
  id: number
  title: string
  seller: string
  description: string
  image: string | null
  status: string
  visibility: string
  price: number
  version: number
  own: boolean
}
export type Order = {
  id: number
  buyer: string
  seller: string
  status: string
  total: number
  placed: string
}
type Payment = {
  id: number
  orderId: number
  reference: string
  method: string
  amount: number
  status: string
  refund: string
  created: string
}
export type Activity = {
  id: number
  actorId: number | null
  actor: string | null
  action: string
  resource: string
  resourceId: number | null
  reason: string | null
  created: string
}
export type AdminRow = Member | Listing | Order | Payment | Activity
export type Page<T> = { items: T[]; more: boolean }
export const sections = {
  overview: 'Overview',
  users: 'Users',
  listings: 'Listings',
  categories: 'Categories',
  reports: 'Reports',
  orders: 'Orders',
  payments: 'Payments',
  activity: 'Audit log',
}
export type Section = keyof typeof sections

export function adminPath(section: Section) {
  if (section === 'overview') return '/admin'
  return '/admin/' + (section === 'activity' ? 'audit-logs' : section)
}

export function adminDate(value: string) {
  return new Date(value).toLocaleString(locale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kuala_Lumpur',
  })
}
export const tables = {
  users: {
    columns: ['Account', 'Role', 'Joined', 'Status', 'Action'],
    filters: ['ACTIVE', 'SUSPENDED', 'DEACTIVATED'],
    placeholder: 'Name or account ID',
  },
  listings: {
    columns: ['Listing', 'Seller', 'Price', 'State', 'Visibility', 'Action'],
    filters: ['VISIBLE', 'HIDDEN'],
    placeholder: 'Title, seller or listing ID',
  },
  orders: {
    columns: ['Order', 'Placed', 'Buyer', 'Seller', 'Total', 'Status'],
    filters: [
      'PENDING_PAYMENT',
      'PAID',
      'FULFILLING',
      'COMPLETED',
      'CANCELLED',
      'EXPIRED',
      'REFUND_PENDING',
      'REFUNDED',
    ],
    placeholder: 'Order ID, buyer or seller',
  },
  payments: {
    columns: ['Order', 'Reference', 'Method', 'Amount', 'Payment', 'Refund', 'Created'],
    filters: [
      'INITIATED',
      'SUCCEEDED',
      'FAILED',
      'CANCELLED',
      'REFUND_PENDING',
      'REFUND_SUCCEEDED',
      'REFUND_FAILED',
    ],
    placeholder: 'Order ID, reference or method',
  },
  activity: {
    columns: ['When', 'Administrator', 'Action', 'Resource', 'Reason'],
    filters: ['USER', 'LISTING', 'CATEGORY', 'REPORT'],
    placeholder: 'Admin, action or resource ID',
  },
}
export type Table = keyof typeof tables
export function readable(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase().replaceAll('_', ' ')
}
export const adminData = <T>(path: string, signal: AbortSignal) =>
  request<T>('/admin/' + path, 'GET', true, { signal })
export const saveCategory = (
  id: number | undefined,
  data: { name: string; parentId: number | null; active: boolean; version: number }
) =>
  request(id ? '/admin/categories/' + id : '/admin/categories', id ? 'PUT' : 'POST', true, { data })
export function moderate(row: Member | Listing, action: string, reason: string) {
  const section = 'admin' in row ? 'users' : 'listings'
  return request<void>('/admin/' + section + '/' + row.id, 'POST', true, {
    data: { action, reason, version: row.version },
  })
}
