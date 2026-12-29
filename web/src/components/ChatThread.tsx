import { useT } from '../i18n'
import { ArrowLeft, Send } from 'lucide-react'
import { type Props, useConversation } from '../hooks/useConversation'
import { money } from '../utils/format'
import { Avatar } from './Avatar'
import { BlockButton } from './BlockButton'
import { Button } from './Button'
import { ChatHistory } from './ChatHistory'
import { OfferPanel } from './OfferPanel'
import { ReportButton } from './ReportButton'

export function ChatThread({ id, userId, refresh, back }: Props) {
  const t = useT()
  const { thread, failed, prepend, error, draft, write, busy, c, send } = useConversation({
    id,
    refresh,
  })
  const goBack = (
    <Button variant="icon" className="chat-back" aria-label={t("Back to inbox")} onClick={back}>
      <ArrowLeft />
    </Button>
  )
  if (!c || !thread)
    return (
      <div className="chat-blank">
        {goBack}
        {failed ? (
          <>
            <p role="alert">{t("Conversation unavailable")}</p>
            <Button onClick={refresh}>{t("Retry")}</Button>
          </>
        ) : (
          t('Loading conversation…')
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
        <BlockButton
          key={String(c.blockedByMe)}
          chat
          disabled={busy}
          target={{ conversationId: id }}
          name={c.name}
          blocked={c.blockedByMe}
        />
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
            {!c.available && t(' · Unavailable')}
          </small>
        </div>
        {!thread.offer && (
          <OfferPanel key="new" thread={thread} userId={userId} refresh={refresh} />
        )}
      </div>
      <ChatHistory thread={thread} userId={userId} prepend={prepend} />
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
          {error || t('Could not refresh this conversation.')}{' '}
          <Button variant="plain" onClick={refresh}>
            {t("Refresh")}
          </Button>
        </p>
      )}
      {blocked ? (
        <p className="chat-locked">
          {c.blockedByMe
            ? t('You blocked this user. Unblock to resume messaging.')
            : t('Messaging is unavailable.')}
        </p>
      ) : (
        <form className="composer" onSubmit={send}>
          <textarea
            aria-label={t("Message")}
            rows={1}
            placeholder={t("Write a message")}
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
            aria-label={t("Send message")}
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
