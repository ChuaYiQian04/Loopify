import { useT } from '../i18n'
import { Button } from './Button'
import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Modal({
  title,
  children,
  close,
  kind = '',
  heading,
  initialFocus,
}: {
  title: string
  children: ReactNode
  close: () => void
  kind?: string
  heading?: ReactNode
  initialFocus?: string
}) {
  const t = useT()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    if (initialFocus) dialog.querySelector<HTMLElement>(initialFocus)?.focus({ preventScroll: true })
    return () => dialog.close()
  }, [initialFocus])
  return (
    <dialog
      className={kind}
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(event) => {
        if (event.target === ref.current) close()
      }}
    >
      <div className="modal-body">
        <div className="modal-head">
          <h2>{heading ?? title}</h2>
          <Button variant="icon" aria-label={t("Close")} onClick={close}>
            <X />
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
