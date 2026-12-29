import { LoginMethods } from '../components/LoginMethods'
import { AccountSafety } from '../components/AccountSafety'
import { useLocation } from 'react-router-dom'
import { UserReviews } from '../components/Reviews'
import { useState } from 'react'
import { LogOut, MapPin, Pencil, ShieldCheck, UserRound } from 'lucide-react'
import { Modal } from '../components/Modal'
import { Avatar } from '../components/Avatar'
import { ProfileForm } from '../components/ProfileForm'
import { AddressBook } from '../components/AddressBook'
import { Button } from '../components/Button'
import { logout, type Profile } from '../session'
import './MyAccount.css'

type Props = { user: Profile; onChange: (profile: Profile | null) => void; close: () => void }
export function MyAccount({ user, onChange, close }: Props) {
  const { state } = useLocation()
  const [safety, setSafety] = useState(Boolean(state?.reports))
  const [tab, setTab] = useState<'profile' | 'addresses' | 'edit' | 'security'>('profile')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function signOut() {
    setBusy(true)
    try {
      await logout()
      onChange(null)
      close()
    } catch {
      setError('Could not log out. Check your connection and try again.')
      setBusy(false)
    }
  }
  return (
    <Modal title={tab === 'edit' ? 'Edit profile' : 'My account'} close={close} kind="personal">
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
            <Button variant="plain" aria-pressed={tab === 'profile'} onClick={() => setTab('profile')}>
              <UserRound />
              Profile
            </Button>
            <Button
              variant="plain"
              aria-pressed={tab === 'addresses'}
              onClick={() => setTab('addresses')}
            >
              <MapPin />
              Addresses
            </Button>
            <Button variant="plain" aria-pressed={tab === 'security'} onClick={() => setTab('security')}>
              <ShieldCheck />
              Security
            </Button>
          </div>
          {tab === 'security' ? (
            <LoginMethods allowDeletion={!user.roles.includes('ADMIN')} email={user.email} signedOut={() => onChange(null)} />
          ) : tab === 'addresses' ? (
            <AddressBook user={user} />
          ) : (
            <>
              <div className="account-row identity">
                <Avatar name={user.displayName} source={user.avatar} size={56} />
                <h3>{user.displayName}</h3>
                <Button onClick={() => setTab('edit')}>
                  <Pencil />
                  Edit profile
                </Button>
              </div>
              {user.bio && <p className="profile-bio">{user.bio}</p>}
              <UserReviews userId={user.id} />
              <dl>
                <dt>Email</dt>
                <dd>{user.email}</dd>
                <dt>Phone</dt>
                <dd>{user.phone || 'Not added'}</dd>
              </dl>
              <Button
                className="safety-toggle"
                aria-expanded={safety}
                onClick={() => setSafety(!safety)}
              >
                Reports and blocks
              </Button>
              {safety && <AccountSafety />}
              {error && <p role="alert">{error}</p>}
              <Button disabled={busy} onClick={signOut}>
                <LogOut />
                Log out
              </Button>
            </>
          )}
        </>
      )}
    </Modal>
  )
}
