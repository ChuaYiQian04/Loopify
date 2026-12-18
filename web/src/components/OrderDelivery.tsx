import { useState, type FormEvent } from 'react'
import { CircleCheck, Truck, MapPin } from 'lucide-react'
import { Button } from './Button'
import { Modal } from './Modal'
import { request } from '../session'
import { stamp } from '../services/chat'
import type { Order } from '../services/purchase'
import { describeError } from '../records'
import './OrderDelivery.css'

type Props = { order: Order; sales: boolean; reload: () => void }
const labels = {
  PREPARING: 'Preparing',
  SHIPPED: 'Shipped',
  READY_FOR_PICKUP: 'Ready for pickup',
  DELIVERED: 'Delivered',
  COLLECTED: 'Collected',
  CANCELLED: 'Delivery cancelled',
}

export function OrderDelivery({ order, sales, reload }: Props) {
  const [open, show] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const d = order.delivery
  if (!d || d.status === 'CANCELLED') return null
  const courier = order.method === 'COURIER'
  const complete = order.status === 'COMPLETED'
  const canDispatch = sales && order.status === 'PAID' && d.status === 'PREPARING'
  const canConfirm =
    !sales && order.status === 'FULFILLING' && d.status === (courier ? 'SHIPPED' : 'READY_FOR_PICKUP')
  const action = sales ? (courier ? 'ship' : 'ready') : 'confirm'
  const button = sales
    ? courier
      ? 'Ship order'
      : 'Mark ready for pickup'
    : courier
      ? 'Confirm receipt'
      : 'Confirm collection'
  const Icon = complete ? CircleCheck : courier ? Truck : MapPin
  const sent = d.shippedAt ?? d.readyAt
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    const data =
      action === 'ship'
        ? { courier: String(form.get('courier')).trim(), tracking: String(form.get('tracking')).trim() }
        : undefined
    if (data && (!data.courier || !data.tracking)) {
      setError('Enter the courier name and tracking number.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await request('/orders/' + order.id + '/' + action, 'POST', true, { data })
      show(false)
    } catch (err) {
      setError(describeError(err))
    } finally {
      setBusy(false)
      reload()
    }
  }
  return (
    <div className="delivery-progress">
      <div className="delivery-state">
        <Icon />
        <strong>{labels[d.status]}</strong>
      </div>
      {courier && sales && order.recipient && (
        <p>
          {order.recipient} · {order.phone}
        </p>
      )}
      {d.tracking && (
        <p>
          {d.courier} · Tracking number <strong>{d.tracking}</strong>
        </p>
      )}
      {d.status === 'PREPARING' && !sales && (
        <p>
          {courier
            ? 'The seller will add tracking details when your order ships.'
            : 'Wait for the seller to confirm your order is ready before collecting it.'}
        </p>
      )}
      {sales && sent && !complete && (
        <p>Waiting for the buyer to confirm {courier ? 'receipt' : 'collection'}.</p>
      )}
      <details>
        <summary>Order timeline</summary>
        <ol>
          {[
            ['Order placed', order.placedAt],
            ['Payment received', order.paidAt],
            [courier ? 'Shipped' : 'Ready for pickup', sent],
            [courier ? 'Receipt confirmed' : 'Collection confirmed', d.confirmedAt],
          ].map(
            ([label, at]) =>
              at && (
                <li key={label}>
                  {label}
                  <time dateTime={at}>{stamp(at)}</time>
                </li>
              ),
          )}
        </ol>
      </details>
      {(canDispatch || canConfirm) && (
        <>
          <Button
            variant="primary"
            onClick={() => {
              show(true)
              setError('')
            }}
          >
            {button}
          </Button>
          {open && (
            <Modal
              title={button}
              close={() => {
                if (!busy) show(false)
              }}
              initialFocus={action === 'ship' ? 'input' : undefined}
            >
              <form onSubmit={submit}>
                <strong>
                  Order #{order.id} · {sales ? order.buyer : order.seller}
                </strong>
                {action === 'ship' ? (
                  <>
                    <label>
                      Courier name
                      <input name="courier" required maxLength={100} />
                    </label>
                    <label>
                      Tracking number
                      <input name="tracking" required maxLength={100} />
                    </label>
                    <p>
                      Check the tracking details before sending. They cannot be edited after dispatch.
                    </p>
                  </>
                ) : action === 'ready' ? (
                  <p>Confirm the items are ready to collect at {order.destination}.</p>
                ) : (
                  <p>
                    Confirm you have {courier ? 'received' : 'collected'} every item in this order. This
                    completes the order.
                  </p>
                )}
                {error && <p role="alert">{error}</p>}
                <div className="form-actions">
                  <Button disabled={busy} onClick={() => show(false)}>
                    Back
                  </Button>
                  <Button type="submit" variant="primary" disabled={busy}>
                    {busy
                      ? 'Saving…'
                      : action === 'ship'
                        ? 'Confirm shipment'
                        : action === 'ready'
                          ? 'Confirm ready'
                          : 'Complete order'}
                  </Button>
                </div>
              </form>
            </Modal>
          )}
        </>
      )}
    </div>
  )
}
