import { type FormEvent, useState } from 'react'
import { decide, type Report } from '../services/moderation'
import { describeError } from '../utils/errors'
import { useAction } from './useServer'

export function useReportDecision({ report, reload }: { report: Report; reload: () => void }) {
  const decideAction = useAction(decide, 'reports')
  const busy = decideAction.busy
  const [error, setError] = useState('')
  const info = report.admin
  async function act(action: string, note?: string) {
    if (busy) return
    setError('')
    try {
      await decideAction.run(report, action, note)
      reload()
    } catch (e) {
      setError(describeError(e))
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const note = String(data.get('note')).trim()
    if (!note) {
      setError('Enter a private decision note.')
      return
    }
    void act(String(data.get('action')), note)
  }

  return { busy, error, info, act, submit }
}
