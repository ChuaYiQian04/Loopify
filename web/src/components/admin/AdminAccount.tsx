import { useT } from '../../i18n'
import { ShieldCheck, UserRound } from 'lucide-react'
import { useState } from 'react'
import '../../pages/MyAccount.css'
import type { Profile } from '../../types/user'
import { Avatar } from '../Avatar'
import { Button } from '../Button'
import { LoginMethods } from '../LoginMethods'
import { Modal } from '../Modal'

type Props = { user: Profile; close: () => void; signedOut: () => void }

export function AdminAccount({ user, close, signedOut }: Props) {
  const t = useT()
  const [security, showSecurity] = useState(false)
  return (
    <Modal title={t("My account")} kind="personal admin-account" close={close}>
      <div className="account-switch" role="group" aria-label={t("Account sections")}>
        <Button variant="plain" aria-pressed={!security} onClick={() => showSecurity(false)}>
          <UserRound />
          {t("Profile")}
        </Button>
        <Button variant="plain" aria-pressed={security} onClick={() => showSecurity(true)}>
          <ShieldCheck />
          {t("Security")}
        </Button>
      </div>
      {security ? (
        <LoginMethods email={user.email} signedOut={signedOut} />
      ) : (
        <>
          <div className="account-row identity">
            <Avatar name={user.displayName} source={user.avatar} size={48} />
            <h3>{user.displayName}</h3>
          </div>
          {user.bio && <p className="profile-bio">{user.bio}</p>}
          <dl>
            <dt>{t("Role")}</dt>
            <dd>{t("Administrator")}</dd>
            <dt>{t("Email")}</dt>
            <dd>{user.email}</dd>
            {user.phone && (
              <>
                <dt>{t("Phone")}</dt>
                <dd>{user.phone}</dd>
              </>
            )}
          </dl>
        </>
      )}
    </Modal>
  )
}
