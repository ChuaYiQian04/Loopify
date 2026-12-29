import { useT } from '../i18n'
import { Link, useLocation } from 'react-router-dom'

export function AccountSwitch({
  creating,
  busy,
  email,
}: {
  creating: boolean
  busy: boolean
  email: string
}) {
  const t = useT()
  const { search } = useLocation()
  return (
    <div role="group" aria-label={t("Account access")} className="account-switch">
      {['Log in', 'Sign up'].map((label, index) => {
        const current = creating === (index === 1)
        return current || busy ? (
          <span key={label} aria-current={current ? 'page' : undefined}>
            {t(label)}
          </span>
        ) : (
          <Link key={label} state={{ email }} to={(index ? '/register' : '/login') + search} replace>
            {t(label)}
          </Link>
        )
      })}
    </div>
  )
}
