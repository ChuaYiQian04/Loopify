import { useT } from '../i18n'
import { Ban, LockOpen } from 'lucide-react'
import { useState } from 'react'
import { useBlockStatus, useBlockUser } from '../hooks/useBlockUser'
import type { BlockTarget } from '../services/moderation'
import { Button } from './Button'
import { Modal } from './Modal'

type Props = {
  name: string
  target: BlockTarget
  blocked: boolean
  chat?: boolean
  disabled?: boolean
}

export function BlockButton({ name, target, blocked, chat, disabled }: Props) {
  const t = useT()
  const [open, show] = useState(false)
  const { busy, error, confirm, reset } = useBlockUser(target, blocked)
  const action = blocked ? 'Unblock' : 'Block'
  function close() {
    if (!busy) {
      show(false)
      reset()
    }
  }
  return (
    <>
      <Button
        variant="plain"
        className={chat ? 'block' : 'report-link'}
        disabled={disabled || busy}
        onClick={() => show(true)}
      >
        {blocked ? <LockOpen /> : <Ban />}
        {chat ? action : action + t(' user')}
      </Button>
      {open && (
        <Modal
          title={action + t(' user?')}
          kind="report-dialog block-dialog"
          close={close}
          initialFocus=".cancel-block"
        >
          <p>
            {blocked ? (
              <>
                {t("Remove your block on")} <strong>{name}</strong>{t("? You can message, make offers and buy from each other again if they haven’t blocked you.")}
              </>
            ) : (
              <>
                {t("You and")} <strong>{name}</strong> {t("won’t be able to message, make offers or buy from each other. Existing orders and chat history will remain.")}
              </>
            )}
          </p>
          {error && <p role="alert">{t(error)}</p>}
          <div className="form-actions">
            <Button className="cancel-block" disabled={busy} onClick={close}>
              {t("Cancel")}
            </Button>
            <Button
              variant="primary"
              className={blocked ? '' : 'confirm-block'}
              disabled={busy}
              onClick={() => confirm(() => show(false))}
            >
              {busy ? t('Saving…') : t('Confirm ') + action.toLowerCase()}
            </Button>
          </div>
        </Modal>
      )}
    </>
  )
}

export function ProfileBlock({ id, name }: { id: number; name: string }) {
  const t = useT()
  const { data: blocked, error: failed, reload } = useBlockStatus(id)
  if (failed)
    return (
      <Button variant="plain" className="report-link" onClick={reload}>
        {t("Retry block status")}
      </Button>
    )
  if (blocked === undefined) return <small role="status">{t("Checking block status…")}</small>
  return <BlockButton key={String(blocked)} name={name} target={{ userId: id }} blocked={blocked} />
}
