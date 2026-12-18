import { ReportButton } from './ReportButton'
import { useState, useEffect, useRef, type FormEvent } from 'react'
import { ArrowLeft, Ban, Send, LockOpen } from 'lucide-react'
import { Button } from './Button'
import { Avatar } from './Avatar'
import { ChatHistory } from './ChatHistory'
import { OfferPanel } from './OfferPanel'
import { request } from '../session'
import { describeError } from '../records'
import { money, type Thread } from '../services/chat'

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

type Props = { id: number; userId: number; revision: number; refresh: () => void; back: () => void }
export function ChatThread({ id, userId, revision, refresh, back }: Props) {
  const [thread, setThread] = useState<Thread>()
  const [failed, fail] = useState(false)
  const [error, setError] = useState('')
  const [draft, write] = useState('')
  const retry = useRef<{ key: string; body: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const path = '/conversations/' + id
  useEffect(() => {
    const ctrl = new AbortController()
    request<Thread>(path, 'GET', true, { signal: ctrl.signal })
      .then((data) => {
        if (!ctrl.signal.aborted) {
          setThread((previous) => mergeLatest(previous, data))
          fail(false)
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true)
      })
    return () => ctrl.abort()
  }, [path, revision])
  const c = thread?.conversation
  useEffect(() => {
    if (!c || !c.unread || document.hidden || document.querySelector('dialog[open]')) return
    let live = true
    request(path + '/read', 'PUT', true, { data: { through: c.updatedAt } })
      .then(() => {
        if (live) refresh()
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [path, c, refresh])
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
    setBusy(true)
    setError('')
    try {
      await request(path + '/messages', 'POST', true, { data: retry.current })
      write('')
      retry.current = null
      refresh()
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }
  async function block() {
    if (!c || busy) return
    setError('')
    setBusy(true)
    try {
      await request(path + '/block', c.blockedByMe ? 'DELETE' : 'PUT')
      refresh()
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }
  const goBack = (
    <Button variant="icon" className="chat-back" aria-label="Back to inbox" onClick={back}>
      <ArrowLeft />
    </Button>
  )
  if (!c || !thread)
    return (
      <div className="chat-blank">
        {goBack}
        {failed ? (
          <>
            <p role="alert">Conversation unavailable</p>
            <Button onClick={refresh}>Retry</Button>
          </>
        ) : (
          'Loading conversation…'
        )}
      </div>
    )
  const blocked = c.blockedByMe || c.blockedMe
  return (
    <div className="thread">
      <div className="chat-person">
        {goBack}
        <Avatar source={c.avatar} name={c.name} size={34} />
        <h2>{c.name}</h2>
        <Button variant="plain" className="block" disabled={busy} onClick={block}>
          {c.blockedByMe ? <LockOpen /> : <Ban />}
          {c.blockedByMe ? 'Unblock' : 'Block'}
        </Button>
        <ReportButton
          target="user"
          name={c.name}
          id={c.buyerId === userId ? c.sellerId : c.buyerId}
          compact
        />
      </div>
      <div className="chat-item">
        <div>
          <h3>{c.title}</h3>
          <small>
            {money(c.price)}
            {!c.available && ' · Unavailable'}
          </small>
        </div>
        {!thread.offer && <OfferPanel key="new" thread={thread} userId={userId} refresh={refresh} />}
      </div>
      <ChatHistory
        thread={thread}
        userId={userId}
        prepend={(before, page) =>
          setThread((current) =>
            current?.events[0]?.at === before
              ? { ...current, more: page.more, events: [...page.events, ...current.events] }
              : current,
          )
        }
      />
      {thread.offer && (
        <OfferPanel
          key={thread.offer.id + '-' + thread.offer.version}
          thread={thread}
          userId={userId}
          refresh={refresh}
        />
      )}
      {(failed || error) && (
        <p className="chat-warning" role="alert">
          {error || 'Could not refresh this conversation.'}{' '}
          <Button variant="plain" onClick={refresh}>
            Refresh
          </Button>
        </p>
      )}
      {blocked ? (
        <p className="chat-locked">
          {c.blockedByMe
            ? 'You blocked this user. Unblock to resume messaging.'
            : 'Messaging is unavailable.'}
        </p>
      ) : (
        <form className="composer" onSubmit={send}>
          <textarea
            aria-label="Message"
            rows={1}
            placeholder="Write a message"
            maxLength={5000}
            value={draft}
            readOnly={busy}
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
          />
          <Button
            type="submit"
            aria-label="Send message"
            variant="primary"
            disabled={!draft.trim() || busy}
          >
            <Send />
          </Button>
        </form>
      )}
    </div>
  )
}
