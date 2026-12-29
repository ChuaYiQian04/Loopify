import { locale, useT } from '../i18n'
import { useRatings } from '../hooks/useOrderReviews'
import { ChevronDown, Star } from 'lucide-react'
import { useOrderReviews } from '../hooks/useOrderReviews'
import type { Order } from '../services/purchase'
import { type Review } from '../services/reviews'
import { Button } from './Button'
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
          {new Date(entry.createdAt).toLocaleDateString(locale(), {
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
  const t = useT()
  const { data: ratings, error: failed, reload } = useRatings(userId)
  if (failed)
    return (
      <Button variant="plain" className="rating-retry" onClick={reload}>
        {t("Retry loading reviews")}
      </Button>
    )
  if (!ratings) return <small>{t("Loading reviews…")}</small>
  if (!ratings.count || ratings.average == null) return <small>{t("No reviews yet")}</small>
  return (
    <details className="user-reviews">
      <summary>
        <span className="score">
          <Star aria-hidden="true" />
          {ratings.average.toFixed(1)}/5
        </span>{' '}
        {ratings.count} {ratings.count === 1 ? 'review' : t('reviews')}
        <ChevronDown />
      </summary>
      {ratings.count > ratings.recent.length && (
        <small>{t("Showing the latest")} {ratings.recent.length} {t("reviews")}</small>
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
  const t = useT()
  const { editing, edit, rating, rate, busy, error, setError, submitted, role, send } =
    useOrderReviews({ order, sales, reload })
  return (
    <div className="order-reviews">
      {order.receivedReview && (
        <Feedback entry={order.receivedReview} author={sales ? order.buyer : order.seller} />
      )}
      {order.myReview ? (
        <Feedback entry={order.myReview} author="Your review" />
      ) : order.reviewed || submitted ? (
        <small role="status">{t("Review submitted")}</small>
      ) : editing ? (
        <form onSubmit={send}>
          <fieldset disabled={busy}>
            <legend>{t("Rate your")} {t(role)}</legend>
            <div className="rating-options">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="rating"
                    aria-label={value + (value === 1 ? t(' star') : t(' stars'))}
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
            {t("Comment (optional)")}
            <textarea
              disabled={busy}
              name="comment"
              rows={3}
              maxLength={2000}
              placeholder={t("How did the transaction go?")}
            />
          </label>
          <small>{t("Your display name, rating and comment will be public. Reviews are final.")}</small>
          {error && <p role="alert">{t(error)}</p>}
          <div className="review-actions">
            <Button
              disabled={busy}
              onClick={() => {
                edit(false)
                rate(0)
                setError('')
              }}
            >
              {t("Cancel")}
            </Button>
            <Button type="submit" variant="primary" disabled={busy || !rating}>
              {t("Submit review")}
            </Button>
          </div>
        </form>
      ) : (
        <Button onClick={() => edit(true)}>
          <Star />
          {t("Review")} {t(role)}
        </Button>
      )}
    </div>
  )
}
