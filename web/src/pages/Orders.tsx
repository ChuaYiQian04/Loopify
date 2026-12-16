import { PaymentDialog } from '../components/PaymentDialog'
import { useState, useEffect } from 'react'
import { ReceiptText } from 'lucide-react'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { money, stamp } from '../services/chat'
import { useRecords, describeError } from '../records'
import { request } from '../session'
import type { Order, PurchaseProps } from '../services/purchase'
import './Purchase.css'

export function Orders({ browse, refresh }: PurchaseProps) {
  const { data, error, reload } = useRecords<Order>('/orders')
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
        <Button onClick={() => browse({ section: 'Cart' })}>View cart</Button>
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
          <h2>No orders yet</h2>
          <Button onClick={() => browse({ section: 'Explore' })}>Explore listings</Button>
        </div>
      ) : (
        <div className="purchase-groups">
          {data.map((order) => {
            const pending = order.status === 'PENDING_PAYMENT'
            return (
              <section className="purchase-card" key={order.id}>
                <div className="purchase-heading">
                  <h2>
                    #{order.id} · {order.seller}
                  </h2>
                  <strong>
                    {pending
                      ? 'Pending payment'
                      : order.status.charAt(0) +
                        order.status.slice(1).toLowerCase().replaceAll('_', ' ')}
                  </strong>
                </div>
                {order.items.map((item, i) => (
                  <div key={i} className="order-line">
                    <span>{item.title}</span>
                    <span>{money(item.price)}</span>
                  </div>
                ))}
                <div className="order-line">
                  <span>
                    {order.method === 'COURIER' ? 'Courier' : 'Self-pickup'} · {order.destination}
                  </span>
                  <span>{money(order.shipping)}</span>
                </div>
                <div className="purchase-total">
                  <strong>Total</strong>
                  <strong>{money(order.total)}</strong>
                </div>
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
