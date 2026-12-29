import { useT } from '../i18n'
import { CircleAlert, CircleCheck, CreditCard, Landmark, Wallet } from 'lucide-react'
import { type Props, usePayment } from '../hooks/usePayment'
import { Button } from './Button'
import { Modal } from './Modal'

import { money, stamp } from '../utils/format'
import { type Attempt, type Method, methods } from '../services/payment'
import './PaymentDialog.css'

const icons = { SIMULATED_CARD: CreditCard, SIMULATED_BANK: Landmark, SIMULATED_WALLET: Wallet }
const labels = {
  INITIATED: 'In progress',
  FAILED: 'Declined',
  SUCCEEDED: 'Paid',
  CANCELLED: 'Cancelled',
}
const refunds = {
  NONE: '',
  FAILED: 'Refund failed',
  PENDING: 'Refund pending',
  SUCCEEDED: 'Refunded',
}

function History({ attempts }: { attempts: Attempt[] }) {
  const t = useT()
  if (!attempts.length) return null
  return (
    <section className="payment-history">
      <h3>{t("Payment history")}</h3>
      {attempts.map((a) => (
        <div key={a.reference}>
          <strong>
            {t(methods[a.method])} · {money(a.amount)}
          </strong>
          <span>{t(labels[a.status])}</span>
          <small>{stamp(a.processedAt ?? a.createdAt)}</small>
          {a.refund !== 'NONE' && <span>{t(refunds[a.refund])}</span>}
          <small className="payment-reference">{a.reference}</small>
          {a.refundedAt && (
            <small className="payment-reference">{t("Refunded")} {stamp(a.refundedAt)}</small>
          )}
        </div>
      ))}
    </section>
  )
}

export function PaymentDialog({ order, close, changed }: Props) {
  const t = useT()
  const {
    history,
    method,
    select,
    busy,
    failed,
    confirm,
    setConfirm,
    attempts,
    latest,
    pending,
    paid,
    paying,
    expired,
    canRefund,
    showingRefund,
    ready,
    simulate,
  } = usePayment({ order, changed })
  return (
    <Modal
      title={showingRefund ? t('Full refund') : paying ? t('Simulated payment') : t('Payment details')}
      kind="payment-dialog"
      close={() => {
        if (!busy) close()
      }}
    >
      <div className="payment-total">
        <span>
          {t("Order #")}{order.id} · {order.seller}
        </span>
        <strong>{money(order.total)}</strong>
      </div>
      <p>{t("Simulation only. No money moves and no payment details are needed.")}</p>
      {!ready ? (
        failed || history.error ? (
          <div role="alert">
            {t("Could not verify this payment.")}{' '}
            <Button
              onClick={() => {
                changed()
                close()
              }}
            >
              {t("Refresh orders")}
            </Button>
          </div>
        ) : (
          <p role="status">{t("Loading payments…")}</p>
        )
      ) : (
        <>
          {expired && (
            <p role="alert">{t("Reservation expired. This order can no longer be paid.")}</p>
          )}
          {latest?.status === 'FAILED' && paying && (
            <p role="alert">
              <CircleAlert />
              {t("Payment declined. Try again before")} {stamp(order.due)}.
            </p>
          )}
          {paid && latest.refund === 'NONE' && !confirm && (
            <p role="status">
              <CircleCheck />
              {t("Payment successful")}
            </p>
          )}
          {latest?.refund === 'SUCCEEDED' && (
            <p role="status">
              <CircleCheck />
              {t("Full refund successful")}
            </p>
          )}
          {latest?.refund === 'FAILED' && (
            <p role="alert">{t("Refund failed. Retry the full refund below.")}</p>
          )}
          {paying && (
            <>
              <fieldset disabled={busy || !!pending}>
                <legend>{t("Payment method")}</legend>
                {(Object.keys(methods) as Method[]).map((m) => {
                  const Icon = icons[m]
                  return (
                    <label key={m}>
                      <Icon />
                      {t(methods[m])}
                      <input
                        type="radio"
                        name="method"
                        checked={(pending?.method ?? method) === m}
                        onChange={() => select(m)}
                      />
                    </label>
                  )
                })}
              </fieldset>
              <small>{t("Reserved until")} {stamp(order.due)}</small>
            </>
          )}
          {showingRefund && (
            <p>
              {confirm
                ? t('Cancel this paid order and refund the full amount? The items will stay sold.')
                : t('The order is cancelled. Complete the refund on the original payment.')}
            </p>
          )}
          {(paying || showingRefund) && (
            <div className="payment-actions">
              <Button variant="primary" disabled={busy} onClick={() => simulate('SUCCEEDED')}>
                {busy
                  ? t('Processing…')
                  : showingRefund
                  ? t('Simulate refund')
                  : pending
                  ? t('Resume payment')
                  : t('Simulate payment')}
              </Button>
              <Button disabled={busy} onClick={() => simulate('FAILED')}>
                {showingRefund ? t('Simulate refund failure') : t('Simulate decline')}
              </Button>
              {confirm && (
                <Button disabled={busy} variant="plain" onClick={() => setConfirm(false)}>
                  {t("Keep order")}
                </Button>
              )}
            </div>
          )}
          <History attempts={attempts} />
          {canRefund && !confirm && (
            <Button onClick={() => setConfirm(true)}>{t("Cancel and refund")}</Button>
          )}
          {!attempts.length && !paying && <p>{t("No payments were attempted.")}</p>}
        </>
      )}
    </Modal>
  )
}
