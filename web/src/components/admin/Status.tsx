import { useT } from '../../i18n'
import { readable } from '../../services/admin'

export function Status({ value }: { value: string }) {
  const t = useT()
  return (
    <span className="admin-status" data-status={value}>
      {t(readable(value))}
    </span>
  )
}
