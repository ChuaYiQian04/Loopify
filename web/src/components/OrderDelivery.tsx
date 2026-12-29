import { useT } from '../i18n'
import { CircleCheck, MapPin, Truck } from 'lucide-react'
import { type Props, useOrderDelivery } from '../hooks/useOrderDelivery'
import { stamp } from '../utils/format'
import { Button } from './Button'
import { Modal } from './Modal'
import './OrderDelivery.css'

const labels = {
  PREPARING: 'Preparing',
  SHIPPED: 'Shipped',
  READY_FOR_PICKUP: 'Ready for pickup',
  DELIVERED: 'Delivered',
  COLLECTED: 'Collected',
  CANCELLED: 'Delivery cancelled',
}

export function OrderDelivery({ order, sales, reload }: Props) {
  const t = useT()
  const {
    open,
    show,
    busy,
    error,
    setError,
    d,
    courier,
    complete,
    canDispatch,
    canConfirm,
    action,
    button,
    submit,
  } = useOrderDelivery({ order, sales, reload })
  if (!d || d.status === 'CANCELLED') return null
  const Icon = complete ? CircleCheck : courier ? Truck : MapPin
  const sent = d.shippedAt ?? d.readyAt
  return (
    <div className="delivery-progress">
      <div className="delivery-state">
        <Icon />
        <strong>{t(labels[d?.status])}</strong>
      </div>
      {courier && sales && order.recipient && (
        <p>
          {order.recipient} · {order.phone}
        </p>
      )}
      {d.tracking && (
        <p>
          {d.courier} {t("· Tracking number")} <strong>{d.tracking}</strong>
        </p>
      )}
      {d?.status === 'PREPARING' && !sales && (
        <p>
          {courier
            ? t('The seller will add tracking details when your order ships.')
            : t('Wait for the seller to confirm your order is ready before collecting it.')}
        </p>
      )}
      {sales && sent && !complete && (
        <p>{t("Waiting for the buyer to confirm")} {t(courier ? 'receipt' : 'collection')}.</p>
      )}
      <details>
        <summary>{t("Order timeline")}</summary>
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
                  {t(label || '')}
                  <time dateTime={at}>{stamp(at)}</time>
                </li>
              )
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
            {t(button)}
          </Button>
          {open && (
            <Modal
              title={t(button)}
              close={() => {
                if (!busy) show(false)
              }}
              initialFocus={action === 'ship' ? 'input' : undefined}
            >
              <form onSubmit={submit}>
                <strong>
                  {t("Order #")}{order.id} · {sales ? order.buyer : order.seller}
                </strong>
                {action === 'ship' ? (
                  <>
                    <label>
                      {t("Courier name")}
                      <input name="courier" required maxLength={100} />
                    </label>
                    <label>
                      {t("Tracking number")}
                      <input name="tracking" required maxLength={100} />
                    </label>
                    <p>
                      {t("Check the tracking details before sending. They cannot be edited after dispatch.")}
                    </p>
                  </>
                ) : action === 'ready' ? (
                  <p>{t("Confirm the items are ready to collect at")} {order.destination}.</p>
                ) : (
                  <p>
                    {t("Confirm you have")} {courier ? t('received') : t('collected')} {t("every item in this order. This completes the order.")}
                  </p>
                )}
                {error && <p role="alert">{t(error)}</p>}
                <div className="form-actions">
                  <Button disabled={busy} onClick={() => show(false)}>
                    {t("Back")}
                  </Button>
                  <Button type="submit" variant="primary" disabled={busy}>
                    {busy
                      ? t('Saving…')
                      : action === 'ship'
                      ? t('Confirm shipment')
                      : action === 'ready'
                      ? t('Confirm ready')
                      : t('Complete order')}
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
