import { useT } from '../i18n'
import { useLogout } from '../hooks/useLogout'
import { LogOut, MapPin, Pencil, ShieldCheck, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AccountSafety } from '../components/AccountSafety'
import { AddressBook } from '../components/AddressBook'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { LoginMethods } from '../components/LoginMethods'
import { Modal } from '../components/Modal'
import { ProfileForm } from '../components/ProfileForm'
import { UserReviews } from '../components/Reviews'
import type { Profile } from '../types/user'
import './MyAccount.css'

type Props = { user: Profile; onChange: (profile: Profile | null) => void; close: () => void }
export function MyAccount({ user, onChange, close }: Props) {
  const t = useT()
  const { state } = useLocation()
  const [safety, setSafety] = useState(Boolean(state?.reports))
  const [tab, setTab] = useState<'profile' | 'addresses' | 'edit' | 'security'>('profile')
  const { busy, error, signOut } = useLogout(() => {
    onChange(null)
    close()
  })
  return (
    <Modal title={tab === 'edit' ? t('Edit profile') : t('My account')} close={close} kind="personal">
      {tab === 'edit' ? (
        <ProfileForm
          user={user}
          saved={(profile) => {
            onChange(profile)
            setTab('profile')
          }}
          cancel={() => setTab('profile')}
        />
      ) : (
        <>
          <div className="account-switch">
            <Button
              variant="plain"
              aria-pressed={tab === 'profile'}
              onClick={() => setTab('profile')}
            >
              <UserRound />
              {t("Profile")}
            </Button>
            <Button
              variant="plain"
              aria-pressed={tab === 'addresses'}
              onClick={() => setTab('addresses')}
            >
              <MapPin />
              {t("Addresses")}
            </Button>
            <Button
              variant="plain"
              aria-pressed={tab === 'security'}
              onClick={() => setTab('security')}
            >
              <ShieldCheck />
              {t("Security")}
            </Button>
          </div>
          {tab === 'security' ? (
            <LoginMethods
              allowDeletion={!user.roles.includes('ADMIN')}
              email={user.email}
              signedOut={() => onChange(null)}
            />
          ) : tab === 'addresses' ? (
            <AddressBook user={user} />
          ) : (
            <>
              <div className="account-row identity">
                <Avatar name={user.displayName} source={user.avatar} size={56} />
                <h3>{user.displayName}</h3>
                <Button onClick={() => setTab('edit')}>
                  <Pencil />
                  {t("Edit profile")}
                </Button>
              </div>
              {user.bio && <p className="profile-bio">{user.bio}</p>}
              <UserReviews userId={user.id} />
              <dl>
                <dt>{t("Email")}</dt>
                <dd>{user.email}</dd>
                <dt>{t("Phone")}</dt>
                <dd>{user.phone || t('Not added')}</dd>
              </dl>
              <Button
                className="safety-toggle"
                aria-expanded={safety}
                onClick={() => setSafety(!safety)}
              >
                {t("Reports and blocks")}
              </Button>
              {safety && <AccountSafety />}
              {error && <p role="alert">{t(error)}</p>}
              <Button disabled={busy} onClick={signOut}>
                <LogOut />
                {t("Log out")}
              </Button>
            </>
          )}
        </>
      )}
    </Modal>
  )
}
