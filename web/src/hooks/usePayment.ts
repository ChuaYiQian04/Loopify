import { useRef, useState } from 'react'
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
  const paying = order.status === 'PENDING_PAYMENT' && !paid && latest?.status !== 'CANCELLED'
  const retryRefund = latest?.refund === 'FAILED' || latest?.refund === 'PENDING'
  const canRefund = paid && latest.refund === 'NONE' && order.status === 'PAID'
  const showingRefund = (confirm && canRefund) || retryRefund
  const ready = !!history.data && !failed && !history.error
  async function simulate(outcome: Outcome) {
    if (busy) return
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
    paying,
    canRefund,
    showingRefund,
    ready,
    simulate,
  }
}
