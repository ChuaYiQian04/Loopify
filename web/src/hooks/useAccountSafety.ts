import { useState } from 'react'
import * as safety from '../services/moderation'
import { describeError } from '../utils/errors'
import { useAction, useData } from './useServer'

export function useAccountSafety() {
  const reports = useData(['reports'], safety.reports)
  const blocks = useData(['blocks', 'list'], safety.blocks)
  const change = useAction(safety.setBlock, 'chat', 'cart', 'blocks')
  const busy = change.busy
  const [error, setError] = useState('')
  async function unblock(id: number) {
    setError('')
    try {
      await change.run({ userId: id }, false)
    } catch (e) {
      setError(describeError(e))
    }
  }

  return { reports, blocks, busy, error, unblock }
}
