import { getRatings } from '../services/reviews'
import { useData } from './useServer'
import axios from 'axios'
import { useState } from 'react'
import type { Order } from '../services/purchase'
import { submitReview } from '../services/reviews'
import { describeError } from '../utils/errors'
import { useAction } from './useServer'

export function useOrderReviews({
  order,
  sales,
  reload,
}: {
  order: Order
  sales: boolean
  reload: () => void
}) {
  const submitReviewAction = useAction(submitReview, 'ratings')
  const [editing, edit] = useState(false)
  const [rating, rate] = useState(0)
  const busy = submitReviewAction.busy
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const role = sales ? 'buyer' : 'seller'
  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!rating || busy) return
    const comment = String(new FormData(event.currentTarget).get('comment') ?? '')
    setError('')
    try {
      await submitReviewAction.run(order.id, rating, comment)
      setSubmitted(true)
      reload()
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 409) {
        setError('This order is no longer eligible for a review.')
        reload()
      } else setError(describeError(e))
    }
  }

  return { editing, edit, rating, rate, busy, error, setError, submitted, role, send }
}

export function useRatings(userId: number) {
  return useData(['ratings', userId], (signal) => getRatings(userId, signal))
}
