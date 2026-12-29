import { type FormEvent, useState } from 'react'
import { type Listing, type Member, moderate } from '../services/admin'
import { describeError } from '../utils/errors'
import { useAction } from './useServer'

export function useAdminDecision({ row, changed }: { row: Member | Listing; changed: () => void }) {
  const moderateAction = useAction(moderate, 'catalogue')
  const busy = moderateAction.busy
  const [error, fail] = useState('')
  const member = 'admin' in row
  const action = member
    ? row.status === 'ACTIVE'
      ? 'SUSPEND'
      : 'REACTIVATE'
    : row.visibility === 'VISIBLE'
    ? 'HIDE'
    : 'RESTORE'
  const labels = {
    SUSPEND: 'Suspend account',
    REACTIVATE: 'Reactivate account',
    HIDE: 'Hide listing',
    RESTORE: 'Restore listing',
  }
  const explanation = {
    SUSPEND:
      'This signs the user out on every device and hides their listings. Existing orders are unchanged.',
    REACTIVATE: 'The user can sign in again. Previous sessions stay revoked.',
    HIDE: 'This removes the listing from public browsing. The seller will be notified.',
    RESTORE:
      'The listing can appear again if it is active and the seller and category are eligible. The seller will be notified.',
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    try {
      await moderateAction.run(row, action, String(new FormData(event.currentTarget).get('reason')))
      changed()
    } catch (e) {
      fail(describeError(e))
    }
  }

  return { busy, error, action, labels, explanation, submit } as const
}
