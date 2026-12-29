import { useEffect, useRef, useState } from 'react'
import { type Attempt, type Method, type Outcome, pay, payments, refund } from '../services/payment'
import type { Order } from '../services/purchase'
import { useAction, useData } from './useServer'
export type Props = { order: Order; close: () => void; changed: () => void }

export function usePayment({ order, changed }: Pick<Props, 'order' | 'changed'>) {
  const payAction = useAction(pay, 'payments')
  const refundAction = useAction(refund, 'payments')
  const history = useData(['payments', order.id], (signal) => payments(order.id, signal))
  const [method, select] = useState<Method>('SIMULATED_CARD')
  const busy = payAction.busy || refundAction.busy
  const [failed, fail] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [updated, setUpdated] = useState<Attempt[]>()
  const key = useRef<string | null>(null)
  const attempts = updated ?? history.data ?? []
  const latest = attempts[0]
  const pending = latest?.status === 'INITIATED' ? latest : undefined
  const paid = latest?.status === 'SUCCEEDED'
  const due = Date.parse(order.due)
  const [pastDue, setPastDue] = useState(() => Date.now() >= due)
  useEffect(() => {
    if (order.status !== 'PENDING_PAYMENT' || pastDue) return
    const timer = setTimeout(() => setPastDue(true), Math.max(0, due - Date.now()))
    return () => clearTimeout(timer)
  }, [order.status, due, pastDue])
  const expired = order.status === 'EXPIRED' || (order.status === 'PENDING_PAYMENT' && pastDue && !paid)
  const paying =
    order.status === 'PENDING_PAYMENT' && !paid && latest?.status !== 'CANCELLED' && !expired
  const retryRefund =
    order.status === 'REFUND_PENDING' &&
    paid &&
    (latest.refund === 'FAILED' || latest.refund === 'PENDING')
  const canRefund =
    paid &&
    latest.refund === 'NONE' &&
    order.status === 'PAID' &&
    order.delivery?.status === 'PREPARING'
  const showingRefund = (confirm && canRefund) || retryRefund
  const ready = !!history.data && !failed && !history.error
  async function simulate(outcome: Outcome) {
    if (busy || !ready || (!showingRefund && (!paying || Date.now() >= due))) return
    try {
      key.current ??= crypto.randomUUID()
      const response = showingRefund
        ? await refundAction.run(order.id, latest, outcome)
        : await payAction.run(order.id, method, key.current, outcome, pending)
      key.current = null
      setUpdated([response, ...attempts.filter((a) => a.reference !== response.reference)])
      setConfirm(false)
    } catch {
      fail(true)
    } finally {
      changed()
    }
  }

  return {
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
    expired,
    paying,
    canRefund,
    showingRefund,
    ready,
    simulate,
  }
}
