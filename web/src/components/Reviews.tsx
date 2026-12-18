import { useState, useEffect } from 'react'
import { Star, ChevronDown } from 'lucide-react'
import axios from 'axios'
import { Button } from './Button'
import { describeError } from '../records'
import type { Order } from '../services/purchase'
import { getRatings, submitReview, type Ratings, type Review } from '../services/reviews'
import './Reviews.css'

function Feedback({ entry, author }: { entry: Review; author: string }) {
  return (
    <div className="feedback">
      <div>
        <span className="score">
          <Star aria-hidden="true" />
          {entry.rating}/5
        </span>
        <strong>{author}</strong>
        <time dateTime={entry.createdAt}>
          {new Date(entry.createdAt).toLocaleDateString('en-MY', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </time>
      </div>
      {entry.comment && <p>{entry.comment}</p>}
    </div>
  )
}

export function UserReviews({ userId }: { userId: number }) {
  const [ratings, setRatings] = useState<Ratings>()
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getRatings(userId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setRatings(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [userId, attempt])
  if (failed)
    return (
      <Button
        variant="plain"
        className="rating-retry"
        onClick={() => {
          setFailed(false)
          retry((n) => n + 1)
        }}
      >
        Retry loading reviews
      </Button>
    )
  if (!ratings) return <small>Loading reviews…</small>
  if (!ratings.count || ratings.average == null) return <small>No reviews yet</small>
  return (
    <details className="user-reviews">
      <summary>
        <span className="score">
          <Star aria-hidden="true" />
          {ratings.average.toFixed(1)}/5
        </span>{' '}
        {ratings.count} {ratings.count === 1 ? 'review' : 'reviews'}
        <ChevronDown />
      </summary>
      {ratings.count > ratings.recent.length && (
        <small>Showing the latest {ratings.recent.length} reviews</small>
      )}
      {ratings.recent.map((entry, index) => (
        <Feedback key={index} entry={entry} author={entry.reviewer} />
      ))}
    </details>
  )
}

export function OrderReviews({
  order,
  sales,
  reload,
}: {
  order: Order
  sales: boolean
  reload: () => void
}) {
  const [editing, edit] = useState(false)
  const [rating, rate] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const role = sales ? 'buyer' : 'seller'
  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!rating || busy) return
    const comment = String(new FormData(event.currentTarget).get('comment') ?? '')
    setBusy(true)
    setError('')
    try {
      await submitReview(order.id, rating, comment)
      setSubmitted(true)
      reload()
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 409) {
        setError('This order is no longer eligible for a review.')
        reload()
      } else setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="order-reviews">
      {order.receivedReview && (
        <Feedback entry={order.receivedReview} author={sales ? order.buyer : order.seller} />
      )}
      {order.myReview ? (
        <Feedback entry={order.myReview} author="Your review" />
      ) : order.reviewed || submitted ? (
        <small role="status">Review submitted</small>
      ) : editing ? (
        <form onSubmit={send}>
          <fieldset disabled={busy}>
            <legend>Rate your {role}</legend>
            <div className="rating-options">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="rating"
                    aria-label={value + (value === 1 ? ' star' : ' stars')}
                    value={value}
                    checked={rating === value}
                    onChange={() => rate(value)}
                    required
                  />
                  <Star aria-hidden="true" fill={value <= rating ? 'currentColor' : 'none'} />
                </label>
              ))}
              {rating > 0 && <strong>{rating}/5</strong>}
            </div>
          </fieldset>
          <label>
            Comment (optional)
            <textarea
              disabled={busy}
              name="comment"
              rows={3}
              maxLength={2000}
              placeholder="How did the transaction go?"
            />
          </label>
          <small>Your display name, rating and comment will be public. Reviews are final.</small>
          {error && <p role="alert">{error}</p>}
          <div className="review-actions">
            <Button
              disabled={busy}
              onClick={() => {
                edit(false)
                rate(0)
                setError('')
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy || !rating}>
              Submit review
            </Button>
          </div>
        </form>
      ) : (
        <Button onClick={() => edit(true)}>
          <Star />
          Review {role}
        </Button>
      )}
    </div>
  )
}
