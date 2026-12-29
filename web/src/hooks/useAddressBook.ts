import { useState } from 'react'
import { addresses, removeAddress } from '../services/account'
import type { Address } from '../types/user'
import { describeError } from '../utils/errors'
import { useAction, useData } from './useServer'

export function useAddressBook() {
  const { data, error, reload } = useData(['addresses'], addresses)
  const deletion = useAction(removeAddress)
  const [editing, edit] = useState<Address | null>()
  const [deleting, remove] = useState<Address>()
  const busy = deletion.busy
  const [issue, setIssue] = useState('')
  async function confirm(address: Address) {
    try {
      await deletion.run(address)
      remove(undefined)
      reload()
    } catch (e) {
      setIssue(describeError(e))
    }
  }

  return { data, error, reload, editing, edit, deleting, remove, busy, issue, setIssue, confirm }
}
