import { request } from '../api/client'

export type Notice = {
  id: number
  type: 'MESSAGE' | 'OFFER' | 'PAYMENT' | 'ORDER' | 'DELIVERY' | 'REVIEW' | 'ADMIN'
  title: string
  body: string
  destination: 'CHAT' | 'PURCHASES' | 'SALES' | 'LISTINGS' | 'REPORTS' | null
  target: number | null
  createdAt: string
  readAt: string | null
}
export type NotificationPage = { items: Notice[]; more: boolean; unread: number }
export function notificationPage(before: number | undefined, signal: AbortSignal) {
  return request<NotificationPage>(
    '/notifications' + (before ? '?before=' + before : ''),
    'GET',
    true,
    {
      signal,
    }
  )
}
export function unreadCount(signal: AbortSignal) {
  return request<number>('/notifications/unread', 'GET', true, { signal })
}
export function markRead(id?: number) {
  return request<void>(id ? '/notifications/' + id + '/read' : '/notifications/read-all', 'POST')
}

export function destination(item: Notice): Record<string, string> | undefined {
  const target = String(item.target ?? '')
  switch (item.destination) {
    case 'CHAT':
      return { section: 'Messages', chat: target }
    case 'PURCHASES':
      return { section: 'Orders', order: target }
    case 'SALES':
      return { section: 'Orders', view: 'sales', order: target }
    case 'LISTINGS':
      return { section: 'My listings' }
  }
}
