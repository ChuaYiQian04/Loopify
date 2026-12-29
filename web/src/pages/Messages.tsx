import { locale, useT } from '../i18n'
import { MessageCircle } from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { ChatThread } from '../components/ChatThread'
import type { useInbox } from '../hooks/useInbox'
import { stamp } from '../utils/format'
import './Messages.css'

type Props = {
  inbox: ReturnType<typeof useInbox>
  userId: number
  active: number
  select: (id?: number) => void
}
export function Messages({ inbox, userId, active, select }: Props) {
  const t = useT()
  const { rows, error, refresh } = inbox
  return (
    <section className={'messages' + (active ? ' has-thread' : '')}>
      <div className="inbox">
        <h1>{t("Messages")}</h1>
        {error ? (
          <div className="chat-blank">
            <p role="alert">{t("Could not load messages.")}</p>
            <Button onClick={refresh}>{t("Retry")}</Button>
          </div>
        ) : !rows ? (
          <p className="chat-blank">{t("Loading inbox…")}</p>
        ) : rows.length ? (
          <div className="inbox-list">
            {rows.map((row) => (
              <Button
                variant="plain"
                className="chat-row"
                key={row.id}
                aria-current={active === row.id ? 'page' : undefined}
                onClick={() => select(row.id)}
              >
                <Avatar name={row.name} source={row.avatar} size={38} />
                <span>
                  <strong>{row.name}</strong>
                  <span>{row.title}</span>
                  <small>{row.preview || t('Start a conversation')}</small>
                </span>
                <span>
                  <time dateTime={row.updatedAt} title={stamp(row.updatedAt)}>
                    {new Date(row.updatedAt).toLocaleString(
                      locale(),
                      new Date(row.updatedAt).toDateString() === new Date().toDateString()
                        ? { hour: 'numeric', minute: '2-digit' }
                        : { day: 'numeric', month: 'short' }
                    )}
                  </time>
                  {row.unread > 0 && <b>{row.unread}</b>}
                </span>
              </Button>
            ))}
          </div>
        ) : (
          <div className="chat-blank">
            <MessageCircle />
            <h3>{t("No messages yet")}</h3>
            <p>{t("Open a listing and choose Chat with seller.")}</p>
          </div>
        )}
      </div>
      <section className="conversation" aria-label={t("Conversation")}>
        {active ? (
          <ChatThread
            key={active}
            userId={userId}
            id={active}
            refresh={refresh}
            back={() => select()}
          />
        ) : (
          <div className="chat-blank">
            <MessageCircle />
            <h2>{t("Select a conversation")}</h2>
          </div>
        )}
      </section>
    </section>
  )
}
