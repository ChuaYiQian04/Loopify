import { readable } from '../../services/admin'

export function Status({ value }: { value: string }) {
  return (
    <span className="admin-status" data-status={value}>
      {readable(value)}
    </span>
  )
}
