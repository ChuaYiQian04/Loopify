import { useNavigate, useLocation } from 'react-router-dom'
import { useEffect, useState, useRef } from 'react'
import {
  Bell,
  Check,
  CheckCheck,
  CreditCard,
  MessageCircle,
  Package,
  Shield,
  Star,
  Tag,
  Truck,
} from 'lucide-react'
import { Button } from './Button'
import { Modal } from './Modal'
import { stamp } from '../services/chat'
import {
  destination,
  notificationPage,
  markRead,
  unreadCount,
  type NotificationPage,
  type Notice,
} from '../services/notifications'
import './Notifications.css'

const icons = {
  MESSAGE: MessageCircle,
  OFFER: Tag,
  PAYMENT: CreditCard,
  ORDER: Package,
  DELIVERY: Truck,
  REVIEW: Star,
  ADMIN: Shield,
}

type Props = { revision: number; browse: (values: Record<string, string>) => void }

export function Notifications({ revision, browse }: Props) {
  const go = useNavigate()
  const { search } = useLocation()
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(0)
  const [page, setPage] = useState<NotificationPage>()
  const [history, setHistory] = useState<number[]>([])
  const before = history.at(-1)
  const [version, reload] = useState(0)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const session = useRef(0)
  useEffect(
    () => () => {
      session.current++
    },
    [],
  )

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        if (open) {
          const next = await notificationPage(before, controller.signal)
          if (controller.signal.aborted) return
          setPage(next)
          setCount(next.unread)
        } else {
          const unread = await unreadCount(controller.signal)
          if (controller.signal.aborted) return
          if (Number.isInteger(unread)) setCount(unread)
        }
        setFailed(false)
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }
    void load()
    return () => controller.abort()
  }, [open, before, revision, version])

  function close() {
    session.current++
    setOpen(false)
    setHistory([])
    setPage(undefined)
    setError('')
  }
  async function read(item?: Notice, navigate = false) {
    if (saving) return
    const active = session.current
    const target = item && navigate ? destination(item) : undefined
    setSaving(true)
    setError('')
    try {
      if (!item?.readAt) await markRead(item?.id)
      if (active !== session.current) return
      if (navigate && item?.destination === 'REPORTS') {
        close()
        go('/account' + search, { state: { reports: true } })
      } else if (target) {
        close()
        browse(target)
      } else reload((n) => n + 1)
    } catch {
      if (active === session.current) setError('Could not update notifications. Please try again.')
    } finally {
      setSaving(false)
    }
  }
  function turn(cursors: number[]) {
    setPage(undefined)
    setHistory(cursors)
    setError('')
  }
  return (
    <>
      <Button
        variant="icon"
        className="notification-bell"
        aria-label={count ? 'Notifications, ' + count + ' unread' : 'Notifications'}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Bell />
        {count > 0 && <span>{count > 99 ? '99+' : count}</span>}
      </Button>
      {open && (
        <Modal title="Notifications" kind="notifications" close={close}>
          <div className="notification-tools">
            <span>{count} unread</span>
            <Button variant="plain" disabled={!count || saving} onClick={() => read()}>
              <CheckCheck />
              Mark all as read
            </Button>
          </div>
          {error && <p role="alert">{error}</p>}
          {before && <Button onClick={() => turn(history.slice(0, -1))}>Newer notifications</Button>}
          {failed ? (
            <p role="alert">
              Could not load notifications. <Button onClick={() => reload((n) => n + 1)}>Retry</Button>
            </p>
          ) : !page ? (
            <p role="status">Loading notifications…</p>
          ) : !page.items.length ? (
            <p>No notifications yet.</p>
          ) : (
            <ul key={before}>
              {page.items.map((item) => {
                const Icon = icons[item.type] ?? Bell
                return (
                  <li key={item.id} className={item.readAt ? '' : 'unread'}>
                    <Button
                      className="notification-item"
                      variant="plain"
                      disabled={saving}
                      onClick={() => read(item, true)}
                    >
                      <Icon />
                      <span>
                        <strong>{item.title}</strong>
                        {item.body}
                        <time dateTime={item.createdAt}>{stamp(item.createdAt)}</time>
                      </span>
                    </Button>
                    {!item.readAt && (
                      <Button
                        variant="icon"
                        disabled={saving}
                        aria-label={'Mark as read: ' + item.title}
                        onClick={() => read(item)}
                      >
                        <Check />
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          {page?.more && (
            <Button onClick={() => turn([...history, page.items[page.items.length - 1].id])}>
              Older notifications
            </Button>
          )}
        </Modal>
      )}
    </>
  )
}
