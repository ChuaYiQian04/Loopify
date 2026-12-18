import { request } from '../session'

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
export function submitReport(target: 'listing' | 'user', id: number, reason: string, details: string) {
  return request<void>('/reports', 'POST', true, { data: { [target + 'Id']: id, reason, details } })
}
export function decide(report: Report, action: string, note?: string) {
  return request<void>('/admin/reports/' + report.id + '/decision', 'POST', true, {
    data: { action, note, version: report.version },
  })
}
