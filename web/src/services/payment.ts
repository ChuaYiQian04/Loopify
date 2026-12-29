import { request } from '../api/client'

export const methods = {
  SIMULATED_CARD: 'Card',
  SIMULATED_BANK: 'Online banking',
  SIMULATED_WALLET: 'Wallet',
}
export type Method = keyof typeof methods
export type Outcome = 'SUCCEEDED' | 'FAILED'
export type Attempt = {
  attempt: number
  reference: string
  method: Method
  amount: number
  currency: string
  status: 'INITIATED' | Outcome | 'CANCELLED'
  refund: 'NONE' | 'PENDING' | Outcome
  createdAt: string
  processedAt: string | null
  refundedAt: string | null
}

export function paymentPath(id: number) {
  return '/orders/' + id + '/payments'
}

export async function pay(
  id: number,
  method: Method,
  key: string,
  outcome: Outcome,
  pending?: Attempt
) {
  const path = paymentPath(id)
  const attempt = pending ?? (await request<Attempt>(path, 'POST', true, { data: { key, method } }))
  if (attempt.status !== 'INITIATED') return attempt
  return request<Attempt>(path + '/' + attempt.reference + '/result', 'POST', true, {
    data: { outcome },
  })
}

export async function refund(id: number, attempt: Attempt, outcome: Outcome) {
  const path = paymentPath(id) + '/' + attempt.reference + '/refund'
  if (attempt.refund === 'NONE') await request<Attempt>(path, 'POST')
  return request<Attempt>(path + '/result', 'POST', true, { data: { outcome } })
}

export const payments = (id: number, signal: AbortSignal) =>
  request<Attempt[]>(paymentPath(id), 'GET', true, { signal })
