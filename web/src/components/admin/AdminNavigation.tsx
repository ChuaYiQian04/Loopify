import { useT } from '../../i18n'
import {
  Boxes,
  ClipboardList,
  CreditCard,
  Flag,
  History,
  LayoutDashboard,
  Package,
  Users,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { adminPath, sections, type Section } from '../../services/admin'

const groups = [
  { title: '', items: ['overview'] },
  { title: 'Marketplace', items: ['users', 'listings', 'categories'] },
  { title: 'Transactions', items: ['orders', 'payments'] },
  { title: 'Trust & safety', items: ['reports', 'activity'] },
] as const
const icons = {
  overview: LayoutDashboard,
  users: Users,
  listings: Package,
  categories: Boxes,
  orders: ClipboardList,
  payments: CreditCard,
  reports: Flag,
  activity: History,
}

export function AdminNavigation({ current, close }: { current: Section; close?: () => void }) {
  const t = useT()
  const navigate = useNavigate()
  return (
    <nav aria-label={t("Administration")} className="admin-nav">
      {groups.map(({ title, items }) => (
        <div key={title}>
          {title && <p>{t(title)}</p>}
          {items.map((key) => {
            const Icon = icons[key]
            return (
              <button
                key={key}
                title={t(sections[key])}
                aria-label={t(sections[key])}
                aria-current={current === key ? 'page' : undefined}
                onClick={() => {
                  close?.()
                  navigate(adminPath(key))
                }}
              >
                <Icon aria-hidden="true" />
                <span>{t(sections[key])}</span>
              </button>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
