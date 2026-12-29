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
import { type Props, useNotifications } from '../hooks/useNotifications'
import { stamp } from '../utils/format'
import { Button } from './Button'
import { Modal } from './Modal'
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

export function Notifications({ browse }: Props) {
  const {
    open,
    setOpen,
    history,
    before,
    page,
    failed,
    reload,
    count,
    saving,
    error,
    close,
    read,
    turn,
  } = useNotifications({ browse })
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
          {before && (
            <Button onClick={() => turn(history.slice(0, -1))}>Newer notifications</Button>
          )}
          {failed ? (
            <p role="alert">
              Could not load notifications. <Button onClick={reload}>Retry</Button>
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
