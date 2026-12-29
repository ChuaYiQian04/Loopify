import { useT } from '../i18n'
import { ReceiptText, RefreshCw } from 'lucide-react'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { OrderDelivery } from '../components/OrderDelivery'
import { PaymentDialog } from '../components/PaymentDialog'
import { OrderReviews } from '../components/Reviews'
import { useOrders } from '../hooks/useOrders'
import { money, stamp } from '../utils/format'
import type { PurchaseProps } from '../services/purchase'
import './Purchase.css'

export function Orders({
  browse,
  refresh,
  sales,
  target,
}: PurchaseProps & { sales: boolean; target: number }) {
  const t = useT()
  const {
    data,
    error,
    reload,
    focused,
    showPayment,
    selected,
    cancel,
    setCancel,
    failure,
    fail,
    busy,
    release,
  } = useOrders({ refresh, sales, target })
  return (
    <div className="purchase orders">
      <div className="purchase-heading">
        <h1>{t("My orders")}</h1>
        <div className="order-tools">
          <Button variant="icon" aria-label={t("Refresh orders")} onClick={reload}>
            <RefreshCw />
          </Button>
          {sales ? (
            <Button onClick={() => browse({ section: 'My listings' })}>{t("My listings")}</Button>
          ) : (
            <Button onClick={() => browse({ section: 'Cart' })}>{t("View cart")}</Button>
          )}
        </div>
      </div>
      <div className="order-views" role="group" aria-label={t("Order view")}>
        <Button variant="plain" aria-pressed={!sales} onClick={() => browse({ section: 'Orders' })}>
          {t("Purchases")}
        </Button>
        <Button
          variant="plain"
          aria-pressed={sales}
          onClick={() => browse({ section: 'Orders', view: 'sales' })}
        >
          {t("Sales")}
        </Button>
      </div>
      {error ? (
        <p role="alert">
          {t(error)}
          <Button onClick={reload}>{t("Retry")}</Button>
        </p>
      ) : !data ? (
        <p role="status">{t("Loading orders…")}</p>
      ) : !data.length ? (
        <div className="empty">
          <ReceiptText />
          <h2>{sales ? t('No paid sales yet') : t('No orders yet')}</h2>
          {sales ? (
            <Button onClick={() => browse({ section: 'Sell' })}>{t("List an item")}</Button>
          ) : (
            <Button onClick={() => browse({ section: 'Explore' })}>{t("Explore listings")}</Button>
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
                      ? t('Pending payment')
                      : t(order.status.charAt(0) +
                        order.status.slice(1).toLowerCase().replaceAll('_', ' '))}
                  </strong>
                </div>
                <small>{t("Placed")} {stamp(order.placedAt)}</small>
                {order.items.map((item, i) => (
                  <div key={i} className="order-line">
                    <span>{item.title}</span>
                    <span>{money(item.price)}</span>
                  </div>
                ))}
                <div className="order-line">
                  <span>
                    {order.method === 'COURIER' ? t('Courier') : t('Self-pickup')}{' '}
                    {order.destination && ' · ' + order.destination}
                  </span>
                  <span>{money(order.shipping)}</span>
                </div>
                <div className="purchase-total">
                  <strong>{t("Total")}</strong>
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
                        <p>{t("Reserved until")} {stamp(order.due)}.</p>
                        <Button
                          onClick={() => {
                            fail('')
                            setCancel(order)
                          }}
                        >
                          {t("Cancel order")}
                        </Button>
                      </>
                    )}
                    <Button
                      variant={
                        pending || order.status === 'REFUND_PENDING' ? 'primary' : 'secondary'
                      }
                      onClick={() => showPayment(order.id)}
                    >
                      {pending
                        ? t('Pay now')
                        : order.status === 'REFUND_PENDING'
                        ? t('Review refund')
                        : t('Payment details')}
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
          title={t('Cancel order #') + cancel.id + '?'}
          close={() => {
            if (!busy) setCancel(undefined)
          }}
        >
          <p>{t("This releases the items. Any agreed prices used for this order cannot be reused.")}</p>
          {failure && <p role="alert">{t(failure)}</p>}
          <div className="delivery-choices">
            <Button disabled={busy} onClick={() => setCancel(undefined)}>
              {t("Keep order")}
            </Button>
            <Button variant="primary" disabled={busy} onClick={release}>
              {t("Confirm cancellation")}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
