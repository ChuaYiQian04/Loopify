import { type FormEvent, useState } from 'react'
import type { Order } from '../services/purchase'
import { delivery } from '../services/purchase'
import { describeError } from '../utils/errors'
import { useAction } from './useServer'
export type Props = { order: Order; sales: boolean; reload: () => void }

export function useOrderDelivery({ order, sales, reload }: Props) {
  const mutation = useAction(delivery, 'notifications')
  const [open, show] = useState(false)
  const busy = mutation.busy
  const [error, setError] = useState('')
  const d = order.delivery
  const courier = order.method === 'COURIER'
  const complete = order.status === 'COMPLETED'
  const canDispatch = sales && order.status === 'PAID' && d?.status === 'PREPARING'
  const canConfirm =
    !sales &&
    order.status === 'FULFILLING' &&
    d?.status === (courier ? 'SHIPPED' : 'READY_FOR_PICKUP')
  const action = sales ? (courier ? 'ship' : 'ready') : 'confirm'
  const button = sales
    ? courier
      ? 'Ship order'
      : 'Mark ready for pickup'
    : courier
    ? 'Confirm receipt'
    : 'Confirm collection'
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    const data =
      action === 'ship'
        ? {
            courier: String(form.get('courier')).trim(),
            tracking: String(form.get('tracking')).trim(),
          }
        : undefined
    if (data && (!data.courier || !data.tracking)) {
      setError('Enter the courier name and tracking number.')
      return
    }
    setError('')
    try {
      await mutation.run(order.id, action, data)
      show(false)
    } catch (err) {
      setError(describeError(err))
    } finally {
      reload()
    }
  }

  return {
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
  }
}
