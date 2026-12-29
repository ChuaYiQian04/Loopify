import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { type Action, offerAction, type Thread } from '../services/chat'
import { addToCart } from '../services/purchase'
import { describeError } from '../utils/errors'
import { useAction } from './useServer'

export function useOffer({ thread, refresh }: { thread: Thread; refresh: () => void }) {
  const addToCartAction = useAction(addToCart, 'cart')
  const mutation = useAction(offerAction, 'cart')
  const navigate = useNavigate()
  const { conversation: c, offer } = thread
  const [action, select] = useState<Action>()
  const busy = addToCartAction.busy || mutation.busy
  const [error, setError] = useState('')
  const pricing = action === 'PROPOSE' || action === 'COUNTER'
  function close() {
    if (!busy) {
      select(undefined)
      setError('')
    }
  }
  async function cart() {
    setError('')
    try {
      await addToCartAction.run(c.listingId)
      navigate('/?section=Cart')
    } catch (e) {
      setError(describeError(e))
      refresh()
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const data = {
      action,
      amount: pricing ? Number(fields.get('amount')) : undefined,
      note: fields.get('note'),
      offerId: offer?.id,
      version: offer?.version,
    }
    setError('')
    try {
      await mutation.run(c.id, data)
      select(undefined)
    } catch (e) {
      setError(describeError(e))
    } finally {
      refresh()
    }
  }

  return { c, offer, action, select, busy, error, pricing, close, cart, submit }
}
