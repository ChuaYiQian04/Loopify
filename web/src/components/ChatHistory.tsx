import { useT } from '../i18n'
import { useEarlierMessages } from '../hooks/useConversation'
import { CheckCheck, Tag } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { money, stamp } from '../utils/format'
import { type Thread } from '../services/chat'
import { Button } from './Button'

// Keep microsecond precision for read receipts.
function instant(value: string) {
  const [s, us = ''] = value.slice(0, -1).split('.')
  return s + '.' + us.padEnd(6, '0')
}
const verbs = {
  PROPOSED: 'offered',
  COUNTERED: 'countered',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrew',
  EXPIRED: 'expired',
  CONSUMED: 'used at checkout',
}
export function ChatHistory({
  thread,
  userId,
  prepend,
}: {
  thread: Thread
  userId: number
  prepend: (before: string, page: Thread) => void
}) {
  const t = useT()
  const { conversation: c, events } = thread
  const loadPage = useEarlierMessages(c.id)
  const list = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const offset = useRef(0)
  const first = events[0]?.at
  const latest = events.at(-1)?.at
  useLayoutEffect(() => {
    const box = list.current
    if (!box) return
    box.scrollTop = box.scrollHeight - offset.current
    offset.current = 0
  }, [latest, first])
  async function earlier() {
    if (!first || loading) return
    setLoading(true)
    setError(false)
    try {
      const data = await loadPage(first)
      if (list.current) offset.current = list.current.scrollHeight - list.current.scrollTop
      prepend(first, data)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }
  return (
    <div
      ref={list}
      className="chat-history"
      role="log"
      aria-label={t("Conversation history")}
      aria-live="polite"
    >
      {thread.more && (
        <Button className="earlier" disabled={loading} onClick={earlier}>
          {error ? t('Retry') : t('Earlier messages')}
        </Button>
      )}
      {!events.length && (
        <div className="chat-blank">
          <h3>{t("Start the conversation")}</h3>
          <p>{t("Ask about this item or make an offer.")}</p>
        </div>
      )}
      {events.map((event) => {
        const own = event.actor === userId
        const actor = own ? t('You') : c.name
        const seen = own && c.seenThrough && instant(event.at) <= instant(c.seenThrough)
        return (
          <div key={event.type + '-' + event.id} className={'chat-line' + (own ? ' own' : '')}>
            {event.type === 'MESSAGE' ? (
              <p className="bubble">{event.text}</p>
            ) : (
              <div className="price-event">
                <Tag />
                <div>
                  <small>
                    {event.actor === null ? t('Offer') : actor} {t(verbs[event.type])}
                  </small>
                  <strong>{money(event.amount!)}</strong>
                  {event.text && <p>{event.text}</p>}
                </div>
              </div>
            )}
            <time dateTime={event.at}>
              {stamp(event.at)}
              {seen && (
                <>
                  <CheckCheck />
                  {t("Seen")}
                </>
              )}
            </time>
          </div>
        )
      })}
    </div>
  )
}
