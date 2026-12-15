import { MessageCircle } from 'lucide-react'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { ChatThread } from '../components/ChatThread'
import { stamp, type useInbox } from '../services/chat'
import './Messages.css'

type Props = {
  inbox: ReturnType<typeof useInbox>
  userId: number
  active: number
  select: (id?: number) => void
}
export function Messages({ inbox, userId, active, select }: Props) {
  const { rows, error, refresh, revision } = inbox
  return (
    <section className={'messages' + (active ? ' has-thread' : '')}>
      <div className="inbox">
        <h1>Messages</h1>
        {error ? (
          <div className="chat-blank">
            <p role="alert">Could not load messages.</p>
            <Button onClick={refresh}>Retry</Button>
          </div>
        ) : !rows ? (
          <p className="chat-blank">Loading inbox…</p>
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
                  <small>{row.preview || 'Start a conversation'}</small>
                </span>
                <span>
                  <time dateTime={row.updatedAt} title={stamp(row.updatedAt)}>
                    {new Date(row.updatedAt).toLocaleString(
                      'en-MY',
                      new Date(row.updatedAt).toDateString() === new Date().toDateString()
                        ? { hour: 'numeric', minute: '2-digit' }
                        : { day: 'numeric', month: 'short' },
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
            <h3>No messages yet</h3>
            <p>Open a listing and choose Chat with seller.</p>
          </div>
        )}
      </div>
      <section className="conversation" aria-label="Conversation">
        {active ? (
          <ChatThread
            key={active}
            userId={userId}
            id={active}
            revision={revision}
            refresh={refresh}
            back={() => select()}
          />
        ) : (
          <div className="chat-blank">
            <MessageCircle />
            <h2>Select a conversation</h2>
          </div>
        )}
      </section>
    </section>
  )
}
