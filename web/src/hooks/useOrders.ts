import { useEffect, useRef, useState } from 'react'
import type { Order } from '../services/purchase'
import { cancelOrder, orders } from '../services/purchase'
import { describeError } from '../utils/errors'
import { useAction, useData } from './useServer'

export function useOrders({
  refresh,
  sales,
  target,
}: {
  refresh: () => void
  sales: boolean
  target: number
}) {
  const mutation = useAction(cancelOrder, 'payments', 'catalogue')
  const { data, error, reload } = useData(['orders', sales], (signal) => orders(sales, signal))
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
  const busy = mutation.busy
  useEffect(() => {
    const due = Math.min(
      ...(data ?? []).filter((o) => o.status === 'PENDING_PAYMENT').map((o) => Date.parse(o.due))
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
    try {
      await mutation.run(cancel.id)
      setCancel(undefined)
      reload()
      refresh()
    } catch (e) {
      fail(describeError(e))
    }
  }

  return {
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
  }
}
