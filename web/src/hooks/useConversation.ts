import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { thread as loadThread, readThread, sendMessage, type Thread } from '../services/chat'
import { describeError } from '../utils/errors'
import { useAction } from './useServer'
export type Props = { id: number; userId: number; refresh: () => void; back: () => void }
// Keep earlier pages when a live update moves the newest 50-event window.
function mergeLatest(previous: Thread | undefined, latest: Thread) {
  if (!previous || !latest.more) return latest
  const overlap = previous.events.findIndex((event) => event.at === latest.events[0]?.at)
  if (overlap < 0) return latest
  return {
    ...latest,
    more: previous.more,
    events: [...previous.events.slice(0, overlap), ...latest.events],
  }
}

export function useConversation({ id, refresh }: Pick<Props, 'id' | 'refresh'>) {
  const client = useQueryClient()
  const key = ['chat', 'thread', id]
  const { data: thread, isError: failed } = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const latest = await loadThread(id, signal)
      return mergeLatest(client.getQueryData<Thread>(key), latest)
    },
  })
  function prepend(before: string, page: Thread) {
    client.setQueryData<Thread>(key, (current) =>
      current?.events[0]?.at === before
        ? { ...current, more: page.more, events: [...page.events, ...current.events] }
        : current
    )
  }
  const message = useAction(sendMessage)
  const [error, setError] = useState('')
  const [draft, write] = useState('')
  const retry = useRef<{ key: string; body: string } | null>(null)
  const busy = message.busy
  const c = thread?.conversation
  useEffect(() => {
    if (!c || !c.unread || document.hidden || document.querySelector('dialog[open]')) return
    let live = true
    readThread(id, c.updatedAt)
      .then(() => {
        if (live) refresh()
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [id, c, refresh])
  const expires = thread?.offer?.expiresAt
  useEffect(() => {
    if (!expires) return
    const timer = setTimeout(refresh, Math.max(1000, Date.parse(expires) - Date.now() + 250))
    return () => clearTimeout(timer)
  }, [expires, refresh])
  async function send(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim() || busy) return
    const body = draft.trim()
    if (retry.current?.body !== body) retry.current = { body, key: crypto.randomUUID() }
    setError('')
    try {
      await message.run(id, retry.current)
      write('')
      retry.current = null
      refresh()
    } catch (e) {
      setError(describeError(e))
    }
  }

  return { thread, failed, prepend, error, draft, write, busy, c, send }
}

export function useEarlierMessages(id: number) {
  const client = useQueryClient()
  return (before: string) =>
    client.fetchQuery({
      queryKey: ['chat', 'history', id, before],
      queryFn: ({ signal }) => loadThread(id, signal, before),
      gcTime: 0,
    })
}
