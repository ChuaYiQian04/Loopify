import { useT } from '../i18n'
import { Handshake, Tag } from 'lucide-react'
import { useOffer } from '../hooks/useOffer'
import { money, stamp } from '../utils/format'
import { type Thread } from '../services/chat'
import { Button } from './Button'
import { Modal } from './Modal'

const labels = {
  ACCEPT: 'Accept',
  REJECT: 'Reject',
  WITHDRAW: 'Withdraw',
  PROPOSE: 'Make offer',
  COUNTER: 'Counter',
}
export function OfferPanel({
  thread,
  userId,
  refresh,
}: {
  thread: Thread
  userId: number
  refresh: () => void
}) {
  const t = useT()
  const { c, offer, action, select, busy, error, pricing, close, cart, submit } = useOffer({
    thread,
    refresh,
  })
  if (c.blockedByMe || c.blockedMe) return null
  if (!offer && (!c.available || userId !== c.buyerId)) return null
  const accepted = offer?.status === 'ACCEPTED'
  const mine = offer?.proposer === userId
  return (
    <>
      {offer ? (
        <div className="offer-panel">
          <div>
            <Handshake />
            <strong>
              {accepted ? t('Agreed price') : mine ? t('Your offer') : t('Their offer')} ·{' '}
              {money(offer.amount)}
            </strong>
          </div>
          <small>
            {accepted ? t('Valid until ') : t('Expires ')}
            {stamp(offer.expiresAt)}
            {accepted ? t(' · Item not reserved') : ''}
          </small>
          {accepted && userId === c.buyerId && c.available && (
            <div className="offer-controls">
              <Button disabled={busy} variant="primary" onClick={cart}>
                {t("Add to cart")}
              </Button>
            </div>
          )}
          {accepted && error && <p role="alert">{t(error)}</p>}
          {!accepted && (
            <div className="offer-controls">
              {mine ? (
                <Button onClick={() => select('WITHDRAW')}>{t("Withdraw")}</Button>
              ) : (
                <>
                  <Button
                    variant="primary"
                    disabled={!c.available}
                    onClick={() => select('ACCEPT')}
                  >
                    {t("Accept")}
                  </Button>
                  <Button disabled={!c.available} onClick={() => select('COUNTER')}>
                    {t("Counter")}
                  </Button>
                  <Button variant="plain" onClick={() => select('REJECT')}>
                    {t("Reject")}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <Button className="offer-start" onClick={() => select('PROPOSE')}>
          <Tag />
          {t("Make offer")}
        </Button>
      )}
      {action && (
        <Modal
          title={t(labels[action]) + ' · ' + c.title}
          close={close}
          initialFocus={pricing ? 'input' : undefined}
        >
          <form className="negotiation" onSubmit={submit}>
            <span>{t("Asking price ·")} {money(c.price)}</span>
            {offer && <strong>{t("Current offer ·")} {money(offer.amount)}</strong>}
            {pricing && (
              <label>
                {t("Offer amount (RM)")}
                <input
                  name="amount"
                  inputMode="decimal"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="9999999999.99"
                  required
                />
              </label>
            )}
            <label>
              {t("Note (optional)")}
              <input name="note" maxLength={500} />
            </label>
            {(pricing || action === 'ACCEPT') && (
              <small>
                {pricing ? t('The other person has 24 hours to respond. ') : ''}{t("An accepted price is valid for 24 hours. The item stays available to other buyers.")}
              </small>
            )}
            {error && <p role="alert">{t(error)}</p>}
            <div className="manage-actions">
              <Button disabled={busy} onClick={close}>
                {t("Cancel")}
              </Button>
              <Button type="submit" variant="primary" disabled={busy}>
                {pricing ? t('Send offer') : t('Confirm ') + labels[action].toLowerCase()}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
