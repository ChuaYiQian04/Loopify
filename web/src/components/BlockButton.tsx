import { useEffect, useState } from 'react'
import { Ban, LockOpen } from 'lucide-react'
import { request } from '../session'
import { describeError } from '../records'
import { Button } from './Button'
import { Modal } from './Modal'

type Props = {
  name: string
  path: string
  blocked: boolean
  chat?: boolean
  disabled?: boolean
  refresh: () => void
}

export function BlockButton({ name, path, blocked, chat, disabled, refresh }: Props) {
  const [open, show] = useState(false)
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const action = blocked ? 'Unblock' : 'Block'

  async function confirm() {
    if (busy) return
    wait(true)
    report('')
    try {
      await request(path, blocked ? 'DELETE' : 'PUT')
      show(false)
      refresh()
    } catch (e) {
      report(describeError(e))
    } finally {
      wait(false)
    }
  }
  function close() {
    if (!busy) {
      show(false)
      report('')
    }
  }
  return (
    <>
      <Button variant="plain" className={chat ? 'block' : 'report-link'} disabled={disabled || busy}
        onClick={() => show(true)}>
        {blocked ? <LockOpen /> : <Ban />}
        {chat ? action : action + ' user'}
      </Button>
      {open && (
        <Modal title={action + ' user?'} kind="report-dialog block-dialog" close={close} initialFocus=".cancel-block">
          <p>
            {blocked
              ? <>Remove your block on <strong>{name}</strong>? You can message, make offers and buy from each other again if they haven’t blocked you.</>
              : <>You and <strong>{name}</strong> won’t be able to message, make offers or buy from each other. Existing orders and chat history will remain.</>}
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="form-actions">
            <Button className="cancel-block" disabled={busy} onClick={close}>Cancel</Button>
            <Button variant="primary" className={blocked ? '' : 'confirm-block'} disabled={busy} onClick={confirm}>
              {busy ? 'Saving…' : 'Confirm ' + action.toLowerCase()}
            </Button>
          </div>
        </Modal>
      )}
    </>
  )
}

export function ProfileBlock({ id, name, revision, refresh }: {
  id: number; name: string; revision: number; refresh: () => void
}) {
  const path = '/users/me/blocks/' + id
  const [blocked, setBlocked] = useState<boolean>()
  const [failed, fail] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    request<boolean>(path, 'GET', true, { signal: controller.signal })
      .then(value => {
        if (!controller.signal.aborted) {
          setBlocked(value)
          fail(false)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true)
      })
    return () => controller.abort()
  }, [path, revision])
  if (failed) return <Button variant="plain" className="report-link" onClick={refresh}>Retry block status</Button>
  if (blocked === undefined) return <small role="status">Checking block status…</small>
  return <BlockButton key={String(blocked)} name={name} path={path} blocked={blocked} refresh={refresh} />
}
