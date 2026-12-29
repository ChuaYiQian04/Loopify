import { useState } from 'react'
import { type OwnedListing } from '../selling'
import { inventory, removeListing } from '../services/marketplace'
import { describeError } from '../utils/errors'
import { useAction, useData } from './useServer'

export function useMyListings({ refresh }: { refresh: () => void }) {
  const mutation = useAction(removeListing, 'related')
  const { data, error, reload } = useData(['inventory'], inventory)
  const [editing, edit] = useState<OwnedListing>()
  const [deleting, remove] = useState<OwnedListing>()
  const busy = mutation.busy
  const [issue, setIssue] = useState('')
  function done() {
    edit(undefined)
    remove(undefined)
    reload()
    refresh()
  }
  async function confirm() {
    if (!deleting) return
    try {
      await mutation.run(deleting)
      done()
    } catch (e) {
      setIssue(describeError(e))
    }
  }

  return {
    data,
    error,
    reload,
    editing,
    edit,
    deleting,
    remove,
    busy,
    issue,
    setIssue,
    done,
    confirm,
  }
}
