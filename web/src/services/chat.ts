import { request } from '../api/client'

export type Conversation = {
  id: number
  listingId: number
  title: string
  price: number
  available: boolean
  buyerId: number
  sellerId: number
  name: string
  avatar: string | null
  blockedByMe: boolean
  blockedMe: boolean
  unread: number
  preview: string | null
  updatedAt: string
  seenThrough: string | null
}
export type Offer = {
  id: number
  amount: number
  proposer: number
  status: 'PENDING' | 'COUNTERED' | 'ACCEPTED'
  expiresAt: string
  version: number
}
export type Activity = {
  id: number
  actor: number | null
  type:
    | 'MESSAGE'
    | 'PROPOSED'
    | 'COUNTERED'
    | 'ACCEPTED'
    | 'WITHDRAWN'
    | 'REJECTED'
    | 'EXPIRED'
    | 'CONSUMED'
  amount: number | null
  text: string | null
  at: string
  sequence: number | null
  offerId: number | null
}
export type Thread = {
  conversation: Conversation
  offer: Offer | null
  events: Activity[]
  more: boolean
}
export type Action = 'PROPOSE' | 'COUNTER' | 'REJECT' | 'ACCEPT' | 'WITHDRAW'
export const inbox = (signal: AbortSignal) =>
  request<Conversation[]>('/conversations', 'GET', true, { signal })
export const startChat = (id: number) =>
  request<number>('/listings/' + id + '/conversation', 'POST')
export const thread = (id: number, signal?: AbortSignal, before?: string) =>
  request<Thread>(
    '/conversations/' + id + (before ? '?before=' + encodeURIComponent(before) : ''),
    'GET',
    true,
    { signal }
  )
export const readThread = (id: number, through: string) =>
  request('/conversations/' + id + '/read', 'PUT', true, { data: { through } })
export const sendMessage = (id: number, data: { key: string; body: string }) =>
  request('/conversations/' + id + '/messages', 'POST', true, { data })
export const offerAction = (id: number, data: Record<string, unknown>) =>
  request('/conversations/' + id + '/offers', 'POST', true, { data })
