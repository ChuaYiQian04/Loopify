import { useT } from '../i18n'
import { Button } from './Button'
import { useState } from 'react'
import { Eye, EyeOff, type LucideIcon } from 'lucide-react'
export function Field({
  label,
  name,
  error,
  autoComplete,
  initial,
  hint,
  icon: Icon,
  placeholder,
}: {
  label: string
  name: string
  error?: string
  autoComplete: string
  initial?: string
  hint?: string
  icon?: LucideIcon
  placeholder?: string
}) {
  const t = useT()
  const [visible, setVisible] = useState(false)
  const secret = autoComplete.includes('password')
  return (
    <div className="field">
      <label htmlFor={name}>{t(label)}</label>
      <div className="input-wrap">
        {Icon && <Icon aria-hidden="true" />}
        <input
          placeholder={placeholder && t(placeholder)}
          id={name}
          name={name}
          defaultValue={initial}
          autoComplete={autoComplete}
          required
          aria-invalid={!!error}
          aria-describedby={name + '-feedback'}
          type={secret && !visible ? 'password' : name === 'email' ? 'email' : 'text'}
        />
        {secret && (
          <Button
            variant="icon"
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={(visible ? t('Hide ') : t('Show ')) + t(label).toLowerCase()}
          >
            {visible ? <Eye /> : <EyeOff />}
          </Button>
        )}
      </div>
      <small aria-live="polite" id={name + '-feedback'} className={error ? 'error' : ''}>
        {t(error || hint || '')}
      </small>
    </div>
  )
}
