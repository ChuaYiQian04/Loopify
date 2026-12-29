import { useState } from 'react'
import { ShieldCheck, UserRound } from 'lucide-react'
import type { Profile } from '../../session'
import { Avatar } from '../Avatar'
import { Button } from '../Button'
import { LoginMethods } from '../LoginMethods'
import { Modal } from '../Modal'
import '../../pages/MyAccount.css'

type Props = { user: Profile; close: () => void; signedOut: () => void }

export function AdminAccount({ user, close, signedOut }: Props) {
  const [security, showSecurity] = useState(false)
  return (
    <Modal title="My account" kind="personal admin-account" close={close}>
      <div className="account-switch" role="group" aria-label="Account sections">
        <Button variant="plain" aria-pressed={!security} onClick={() => showSecurity(false)}>
          <UserRound />
          Profile
        </Button>
        <Button variant="plain" aria-pressed={security} onClick={() => showSecurity(true)}>
          <ShieldCheck />
          Security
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
            <dt>Role</dt>
            <dd>Administrator</dd>
            <dt>Email</dt>
            <dd>{user.email}</dd>
            {user.phone && (
              <>
                <dt>Phone</dt>
                <dd>{user.phone}</dd>
              </>
            )}
          </dl>
        </>
      )}
    </Modal>
  )
}
