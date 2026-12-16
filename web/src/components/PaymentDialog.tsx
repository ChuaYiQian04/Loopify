import { useRef, useState } from 'react'
import { CreditCard, Landmark, Wallet, CircleCheck, CircleAlert } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'
import { useRecords } from '../records'
import { money, stamp } from '../services/chat'
import type { Order } from '../services/purchase'
import {
  methods,
  paymentPath,
  pay,
  refund,
  type Method,
  type Attempt,
  type Outcome,
} from '../services/payment'
import './PaymentDialog.css'

const icons = { SIMULATED_CARD: CreditCard, SIMULATED_BANK: Landmark, SIMULATED_WALLET: Wallet }
const labels = {
  INITIATED: 'In progress',
  FAILED: 'Declined',
  SUCCEEDED: 'Paid',
  CANCELLED: 'Cancelled',
}
const refunds = { NONE: '', FAILED: 'Refund failed', PENDING: 'Refund pending', SUCCEEDED: 'Refunded' }

function History({ attempts }: { attempts: Attempt[] }) {
  if (!attempts.length) return null
  return (
    <section className="payment-history">
      <h3>Payment history</h3>
      {attempts.map((a) => (
        <div key={a.reference}>
          <strong>
            {methods[a.method]} · {money(a.amount)}
          </strong>
          <span>{labels[a.status]}</span>
          <small>{stamp(a.processedAt ?? a.createdAt)}</small>
          {a.refund !== 'NONE' && <span>{refunds[a.refund]}</span>}
          <small className="payment-reference">{a.reference}</small>
          {a.refundedAt && <small className="payment-reference">Refunded {stamp(a.refundedAt)}</small>}
        </div>
      ))}
    </section>
  )
}

type Props = { order: Order; close: () => void; changed: () => void }
export function PaymentDialog({ order, close, changed }: Props) {
  const history = useRecords<Attempt>(paymentPath(order.id))
  const [method, select] = useState<Method>('SIMULATED_CARD')
  const [busy, setBusy] = useState(false)
  const [failed, fail] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [updated, setUpdated] = useState<Attempt[]>()
  const key = useRef<string | null>(null)
  const attempts = updated ?? history.data ?? []
  const latest = attempts[0]
  const pending = latest?.status === 'INITIATED' ? latest : undefined
  const paid = latest?.status === 'SUCCEEDED'
  const paying = order.status === 'PENDING_PAYMENT' && !paid && latest?.status !== 'CANCELLED'
  const retryRefund = latest?.refund === 'FAILED' || latest?.refund === 'PENDING'
  const canRefund = paid && latest.refund === 'NONE' && order.status === 'PAID'
  const showingRefund = (confirm && canRefund) || retryRefund
  const ready = !!history.data && !failed && !history.error
  async function simulate(outcome: Outcome) {
    if (busy) return
    setBusy(true)
    try {
      key.current ??= crypto.randomUUID()
      const response = showingRefund
        ? await refund(order.id, latest, outcome)
        : await pay(order.id, method, key.current, outcome, pending)
      key.current = null
      setUpdated([response, ...attempts.filter((a) => a.reference !== response.reference)])
      setConfirm(false)
    } catch {
      fail(true)
    } finally {
      setBusy(false)
      changed()
    }
  }
  return (
    <Modal
      title={showingRefund ? 'Full refund' : paying ? 'Simulated payment' : 'Payment details'}
      kind="payment-dialog"
      close={() => {
        if (!busy) close()
      }}
    >
      <div className="payment-total">
        <span>
          Order #{order.id} · {order.seller}
        </span>
        <strong>{money(order.total)}</strong>
      </div>
      <p>Simulation only. No money moves and no payment details are needed.</p>
      {!ready ? (
        failed || history.error ? (
          <div role="alert">
            Could not verify this payment.{' '}
            <Button
              onClick={() => {
                changed()
                close()
              }}
            >
              Refresh orders
            </Button>
          </div>
        ) : (
          <p role="status">Loading payments…</p>
        )
      ) : (
        <>
          {order.status === 'EXPIRED' && (
            <p role="alert">Reservation expired. This order can no longer be paid.</p>
          )}
          {latest?.status === 'FAILED' && paying && (
            <p role="alert">
              <CircleAlert />
              Payment declined. Try again before {stamp(order.due)}.
            </p>
          )}
          {paid && latest.refund === 'NONE' && !confirm && (
            <p role="status">
              <CircleCheck />
              Payment successful
            </p>
          )}
          {latest?.refund === 'SUCCEEDED' && (
            <p role="status">
              <CircleCheck />
              Full refund successful
            </p>
          )}
          {latest?.refund === 'FAILED' && (
            <p role="alert">Refund failed. Retry the full refund below.</p>
          )}
          {paying && (
            <>
              <fieldset disabled={busy || !!pending}>
                <legend>Payment method</legend>
                {(Object.keys(methods) as Method[]).map((m) => {
                  const Icon = icons[m]
                  return (
                    <label key={m}>
                      <Icon />
                      {methods[m]}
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
              <small>Reserved until {stamp(order.due)}</small>
            </>
          )}
          {showingRefund && (
            <p>
              {confirm
                ? 'Cancel this paid order and refund the full amount? The items will stay sold.'
                : 'The order is cancelled. Complete the refund on the original payment.'}
            </p>
          )}
          {(paying || showingRefund) && (
            <div className="payment-actions">
              <Button variant="primary" disabled={busy} onClick={() => simulate('SUCCEEDED')}>
                {busy
                  ? 'Processing…'
                  : showingRefund
                    ? 'Simulate refund'
                    : pending
                      ? 'Resume payment'
                      : 'Simulate payment'}
              </Button>
              <Button disabled={busy} onClick={() => simulate('FAILED')}>
                {showingRefund ? 'Simulate refund failure' : 'Simulate decline'}
              </Button>
              {confirm && (
                <Button disabled={busy} variant="plain" onClick={() => setConfirm(false)}>
                  Keep order
                </Button>
              )}
            </div>
          )}
          <History attempts={attempts} />
          {canRefund && !confirm && <Button onClick={() => setConfirm(true)}>Cancel and refund</Button>}
          {!attempts.length && !paying && <p>No payments were attempted.</p>}
        </>
      )}
    </Modal>
  )
}
