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
              {accepted ? 'Agreed price' : mine ? 'Your offer' : 'Their offer'} ·{' '}
              {money(offer.amount)}
            </strong>
          </div>
          <small>
            {accepted ? 'Valid until ' : 'Expires '}
            {stamp(offer.expiresAt)}
            {accepted ? ' · Item not reserved' : ''}
          </small>
          {accepted && userId === c.buyerId && c.available && (
            <div className="offer-controls">
              <Button disabled={busy} variant="primary" onClick={cart}>
                Add to cart
              </Button>
            </div>
          )}
          {accepted && error && <p role="alert">{error}</p>}
          {!accepted && (
            <div className="offer-controls">
              {mine ? (
                <Button onClick={() => select('WITHDRAW')}>Withdraw</Button>
              ) : (
                <>
                  <Button
                    variant="primary"
                    disabled={!c.available}
                    onClick={() => select('ACCEPT')}
                  >
                    Accept
                  </Button>
                  <Button disabled={!c.available} onClick={() => select('COUNTER')}>
                    Counter
                  </Button>
                  <Button variant="plain" onClick={() => select('REJECT')}>
                    Reject
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <Button className="offer-start" onClick={() => select('PROPOSE')}>
          <Tag />
          Make offer
        </Button>
      )}
      {action && (
        <Modal
          title={labels[action] + ' · ' + c.title}
          close={close}
          initialFocus={pricing ? 'input' : undefined}
        >
          <form className="negotiation" onSubmit={submit}>
            <span>Asking price · {money(c.price)}</span>
            {offer && <strong>Current offer · {money(offer.amount)}</strong>}
            {pricing && (
              <label>
                Offer amount (RM)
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
              Note (optional)
              <input name="note" maxLength={500} />
            </label>
            {(pricing || action === 'ACCEPT') && (
              <small>
                {pricing ? 'The other person has 24 hours to respond. ' : ''}An accepted price is
                valid for 24 hours. The item stays available to other buyers.
              </small>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="manage-actions">
              <Button disabled={busy} onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={busy}>
                {pricing ? 'Send offer' : 'Confirm ' + labels[action].toLowerCase()}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
