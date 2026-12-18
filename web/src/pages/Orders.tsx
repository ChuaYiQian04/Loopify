import { OrderReviews } from '../components/Reviews'
import { OrderDelivery } from '../components/OrderDelivery'
import { PaymentDialog } from '../components/PaymentDialog'
import { useState, useEffect, useRef } from 'react'
import { ReceiptText, RefreshCw } from 'lucide-react'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { money, stamp } from '../services/chat'
import { useRecords, describeError } from '../records'
import { request } from '../session'
import type { Order, PurchaseProps } from '../services/purchase'
import './Purchase.css'

export function Orders({
  browse,
  refresh,
  sales,
  target,
}: PurchaseProps & { sales: boolean; target: number }) {
  const { data, error, reload } = useRecords<Order>(sales ? '/orders/sales' : '/orders')
  const ready = !!data?.some((order) => order.id === target)
  const focused = useRef<HTMLElement>(null)
  useEffect(() => {
    if (ready) {
      focused.current?.focus({ preventScroll: true })
      focused.current?.scrollIntoView({ block: 'start' })
    }
  }, [target, ready])
  const [paymentId, showPayment] = useState<number>()
  const selected = data?.find((o) => o.id === paymentId)
  const [cancel, setCancel] = useState<Order>()
  const [failure, fail] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const due = Math.min(
      ...(data ?? []).filter((o) => o.status === 'PENDING_PAYMENT').map((o) => Date.parse(o.due)),
    )
    if (!Number.isFinite(due)) return
    const timer = setTimeout(reload, Math.max(2000, due - Date.now() + 500))
    return () => clearTimeout(timer)
  }, [data, reload])
  useEffect(() => {
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [reload])
  async function release() {
    if (!cancel || busy) return
    setBusy(true)
    try {
      await request('/orders/' + cancel.id + '/cancel', 'POST')
      setCancel(undefined)
      reload()
      refresh()
    } catch (e) {
      fail(describeError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="purchase orders">
      <div className="purchase-heading">
        <h1>My orders</h1>
        <div className="order-tools">
          <Button variant="icon" aria-label="Refresh orders" onClick={reload}>
            <RefreshCw />
          </Button>
          {sales ? (
            <Button onClick={() => browse({ section: 'My listings' })}>My listings</Button>
          ) : (
            <Button onClick={() => browse({ section: 'Cart' })}>View cart</Button>
          )}
        </div>
      </div>
      <div className="order-views" role="group" aria-label="Order view">
        <Button variant="plain" aria-pressed={!sales} onClick={() => browse({ section: 'Orders' })}>
          Purchases
        </Button>
        <Button
          variant="plain"
          aria-pressed={sales}
          onClick={() => browse({ section: 'Orders', view: 'sales' })}
        >
          Sales
        </Button>
      </div>
      {error ? (
        <p role="alert">
          {error}
          <Button onClick={reload}>Retry</Button>
        </p>
      ) : !data ? (
        <p role="status">Loading orders…</p>
      ) : !data.length ? (
        <div className="empty">
          <ReceiptText />
          <h2>{sales ? 'No paid sales yet' : 'No orders yet'}</h2>
          {sales ? (
            <Button onClick={() => browse({ section: 'Sell' })}>List an item</Button>
          ) : (
            <Button onClick={() => browse({ section: 'Explore' })}>Explore listings</Button>
          )}
        </div>
      ) : (
        <div className="purchase-groups">
          {data.map((order) => {
            const pending = order.status === 'PENDING_PAYMENT'
            return (
              <section
                className="purchase-card"
                key={order.id}
                ref={order.id === target ? focused : null}
                tabIndex={order.id === target ? -1 : undefined}
                data-linked={order.id === target || undefined}
              >
                <div className="purchase-heading">
                  <h2>
                    #{order.id} · {sales ? order.buyer : order.seller}
                  </h2>
                  <strong>
                    {pending
                      ? 'Pending payment'
                      : order.status.charAt(0) +
                        order.status.slice(1).toLowerCase().replaceAll('_', ' ')}
                  </strong>
                </div>
                <small>Placed {stamp(order.placedAt)}</small>
                {order.items.map((item, i) => (
                  <div key={i} className="order-line">
                    <span>{item.title}</span>
                    <span>{money(item.price)}</span>
                  </div>
                ))}
                <div className="order-line">
                  <span>
                    {order.method === 'COURIER' ? 'Courier' : 'Self-pickup'}{' '}
                    {order.destination && ' · ' + order.destination}
                  </span>
                  <span>{money(order.shipping)}</span>
                </div>
                <div className="purchase-total">
                  <strong>Total</strong>
                  <strong>{money(order.total)}</strong>
                </div>
                <OrderDelivery order={order} sales={sales} reload={reload} />
                {order.status === 'COMPLETED' && (
                  <OrderReviews order={order} sales={sales} reload={reload} />
                )}
                {!sales && (
                  <div className="order-line order-actions">
                    {pending && (
                      <>
                        <p>Reserved until {stamp(order.due)}.</p>
                        <Button
                          onClick={() => {
                            fail('')
                            setCancel(order)
                          }}
                        >
                          Cancel order
                        </Button>
                      </>
                    )}
                    <Button
                      variant={pending || order.status === 'REFUND_PENDING' ? 'primary' : 'secondary'}
                      onClick={() => showPayment(order.id)}
                    >
                      {pending
                        ? 'Pay now'
                        : order.status === 'REFUND_PENDING'
                          ? 'Review refund'
                          : 'Payment details'}
                    </Button>
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
      {selected && (
        <PaymentDialog
          key={selected.id}
          order={selected}
          close={() => showPayment(undefined)}
          changed={() => {
            reload()
            refresh()
          }}
        />
      )}
      {cancel && (
        <Modal
          title={'Cancel order #' + cancel.id + '?'}
          close={() => {
            if (!busy) setCancel(undefined)
          }}
        >
          <p>This releases the items. Any agreed prices used for this order cannot be reused.</p>
          {failure && <p role="alert">{failure}</p>}
          <div className="delivery-choices">
            <Button disabled={busy} onClick={() => setCancel(undefined)}>
              Keep order
            </Button>
            <Button variant="primary" disabled={busy} onClick={release}>
              Confirm cancellation
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
