import { request } from '../api/client'

export const reasons = {
  SPAM: 'Spam',
  SCAM: 'Scam or fraud',
  PROHIBITED_ITEM: 'Prohibited item',
  HARASSMENT: 'Harassment',
  OTHER: 'Other',
}
export const statuses = {
  OPEN: 'Open',
  IN_REVIEW: 'In review',
  RESOLVED: 'Resolved',
  DISMISSED: 'Dismissed',
}
export type Report = {
  id: number
  target: string
  listing: boolean
  reason: keyof typeof reasons
  details: string
  status: keyof typeof statuses
  createdAt: string
  updatedAt: string
  version: number
  admin: null | {
    targetId: number
    assignedToMe: boolean
    note: string | null
    hidden: boolean
    context: string | null
  }
}
export type BlockedUser = { id: number; name: string; blockedAt: string }
export function submitReport(
  target: 'listing' | 'user',
  id: number,
  reason: string,
  details: string
) {
  return request<void>('/reports', 'POST', true, { data: { [target + 'Id']: id, reason, details } })
}
export function decide(report: Report, action: string, note?: string) {
  return request<void>('/admin/reports/' + report.id + '/decision', 'POST', true, {
    data: { action, note, version: report.version },
  })
}

export type BlockTarget = { userId: number } | { conversationId: number }
const blockPath = (target: BlockTarget) =>
  'userId' in target
    ? '/users/me/blocks/' + target.userId
    : '/conversations/' + target.conversationId + '/block'
export const setBlock = (target: BlockTarget, block: boolean) =>
  request(blockPath(target), block ? 'PUT' : 'DELETE')
export const blocked = (userId: number, signal: AbortSignal) =>
  request<boolean>(blockPath({ userId }), 'GET', true, { signal })
export const blocks = (signal: AbortSignal) =>
  request<BlockedUser[]>('/users/me/blocks', 'GET', true, { signal })
export const reports = (signal: AbortSignal) =>
  request<Report[]>('/reports', 'GET', true, { signal })
