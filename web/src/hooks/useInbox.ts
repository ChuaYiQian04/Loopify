import { Client } from '@stomp/stompjs'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { apiBase, socketCredentials } from '../api/client'
import { inbox } from '../services/chat'
import { useData } from './useServer'
export function useInbox(userId?: number) {
  const client = useQueryClient()
  const { data, error } = useData(['chat', 'inbox'], inbox, !!userId)
  const rows = Array.isArray(data) ? data : undefined
  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: ['chat'] })
    void client.invalidateQueries({ queryKey: ['blocks'] })
  }, [client])
  const signal = useCallback(() => {
    void client.invalidateQueries({ queryKey: ['notifications'] })
  }, [client])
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
            socket.subscribe('/user/queue/notifications', () => signal())
            signal()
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
        renew = window.setTimeout(() => {
          if (!stopped && client === socket) {
            client = undefined
            void socket.deactivate({ force: true })
            void connect()
          }
        }, Math.max(1000, expires - Date.now() - 10000))
      } catch {
        if (!stopped) retry = window.setTimeout(connect, 10000)
      }
    }
    void connect()
    // Recover missed events after sleep or a dropped connection.
    const resume = () => {
      if (!document.hidden) {
        refresh()
        signal()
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
  }, [userId, refresh, signal])

  return { rows, error: !!error, refresh, unread: rows?.reduce((n, row) => n + row.unread, 0) ?? 0 }
}
