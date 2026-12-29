import { request } from '../api/client'

export type Review = { rating: number; comment: string | null; createdAt: string }
export type Ratings = {
  count: number
  average: number | null
  recent: (Review & { reviewer: string })[]
}

export function getRatings(userId: number, signal: AbortSignal) {
  return request<Ratings>('/reviews/' + userId, 'GET', false, { signal })
}
export function submitReview(orderId: number, rating: number, comment: string) {
  return request<void>('/orders/' + orderId + '/reviews', 'POST', true, {
    data: { rating, comment: comment.trim() || null },
  })
}
