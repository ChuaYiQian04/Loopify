import { Client } from '@stomp/stompjs'
import { useCallback, useEffect, useState } from 'react'
import { apiBase, request, socketCredentials } from '../session'

export type Conversation = {
  id: number
  listingId: number
  title: string
  price: number
  available: boolean
  buyerId: number
  sellerId: number
  name: string
  avatar: string | null
  blockedByMe: boolean
  blockedMe: boolean
  unread: number
  preview: string | null
  updatedAt: string
  seenThrough: string | null
}
export type Offer = {
  id: number
  amount: number
  proposer: number
  status: 'PENDING' | 'COUNTERED' | 'ACCEPTED'
  expiresAt: string
  version: number
}
export type Activity = {
  id: number
  actor: number | null
  type:
    'MESSAGE' | 'PROPOSED' | 'COUNTERED' | 'ACCEPTED' | 'WITHDRAWN' | 'REJECTED' | 'EXPIRED' | 'CONSUMED'
  amount: number | null
  text: string | null
  at: string
  sequence: number | null
  offerId: number | null
}
export type Thread = {
  conversation: Conversation
  offer: Offer | null
  events: Activity[]
  more: boolean
}
export type Action = 'PROPOSE' | 'COUNTER' | 'REJECT' | 'ACCEPT' | 'WITHDRAW'
export function money(amount: number) {
  return 'RM ' + amount.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
export function stamp(time: string) {
  return new Date(time).toLocaleString('en-MY', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function useInbox(userId?: number) {
  const [state, setState] = useState<{ userId: number; rows?: Conversation[]; error?: boolean }>()
  const [notifications, signal] = useState(0)
  const [revision, update] = useState(0)
  const refresh = useCallback(() => update((v) => v + 1), [])
  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    request<Conversation[]>('/conversations', 'GET', true, { signal: controller.signal })
      .then((rows) => {
        if (!controller.signal.aborted) setState({ userId, rows: Array.isArray(rows) ? rows : [] })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ userId, error: true })
      })
    return () => controller.abort()
  }, [userId, revision])
  useEffect(() => {
    if (!userId) return
    let stopped = false
    let retry: number | undefined
    let renew: number | undefined
    let client: Client | undefined
    const url = new URL(apiBase.replace(/\/$/, '') + '/ws', location.href)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    async function connect() {
      try {
        const { authorization, expires } = await socketCredentials()
        if (stopped) return
        const socket = new Client({
          brokerURL: url.toString(),
          connectHeaders: { Authorization: authorization },
          reconnectDelay: 0,
          connectionTimeout: 10000,
          onConnect: () => {
            if (stopped) return
            socket.subscribe('/user/queue/inbox', refresh)
            socket.subscribe('/user/queue/notifications', () => signal((n) => n + 1))
            signal((n) => n + 1)
            refresh()
          },
          onWebSocketClose: () => {
            if (!stopped && client === socket) {
              window.clearTimeout(renew)
              retry = window.setTimeout(connect, 5000)
            }
          },
        })
        client = socket
        socket.activate()
        renew = window.setTimeout(
          () => {
            if (!stopped && client === socket) {
              client = undefined
              void socket.deactivate({ force: true })
              void connect()
            }
          },
          Math.max(1000, expires - Date.now() - 10000),
        )
      } catch {
        if (!stopped) retry = window.setTimeout(connect, 10000)
      }
    }
    void connect()
    // Recover missed events after sleep or a dropped connection.
    const resume = () => {
      if (!document.hidden) {
        refresh()
        signal((n) => n + 1)
      }
    }
    document.addEventListener('visibilitychange', resume)
    const poll = window.setInterval(resume, 30000)
    return () => {
      stopped = true
      window.clearTimeout(retry)
      window.clearTimeout(renew)
      window.clearInterval(poll)
      document.removeEventListener('visibilitychange', resume)
      void client?.deactivate({ force: true })
    }
  }, [userId, refresh])
  const current = state?.userId === userId ? state : undefined
  return {
    rows: current?.rows,
    error: current?.error,
    refresh,
    revision,
    notifications,
    unread: current?.rows?.reduce((n, row) => n + row.unread, 0) ?? 0,
  }
}
