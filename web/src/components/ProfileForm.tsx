import { useState, type FormEvent } from 'react'
import { Camera } from 'lucide-react'
import { request, type Profile } from '../session'
import { describeError } from '../records'
import { Avatar } from './Avatar'
import { Button } from './Button'

export function ProfileForm({
  user,
  saved,
  cancel,
}: {
  user: Profile
  saved: (profile: Profile) => void
  cancel: () => void
}) {
  const [original] = useState(user)
  const [upload, setUpload] = useState<File>()
  const [remove, setRemove] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  function select(file?: File) {
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024)
      return setError('Choose a JPEG or PNG up to 5 MB.')
    setUpload(file)
    setRemove(false)
    setError('')
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const profile = {
      displayName: fields.get('displayName'),
      phone: fields.get('phone'),
      bio: fields.get('bio'),
      removeAvatar: remove,
      version: original.version,
    }
    const data = new FormData()
    data.append('profile', new Blob([JSON.stringify(profile)], { type: 'application/json' }))
    if (upload) data.append('avatar', upload)
    setBusy(true)
    setError('')
    try {
      saved(await request<Profile>('/users/me', 'PUT', true, { data }))
    } catch (e) {
      setError(describeError(e))
      setBusy(false)
    }
  }
  return (
    <form className="personal-form" onSubmit={submit}>
      <div className="photo-edit">
        <Avatar
          name={original.displayName}
          source={remove ? null : (upload ?? original.avatar)}
          size={64}
        />
        <div>
          <div className="photo-tools">
            <label className="button photo-picker">
              <Camera />
              Change photo
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => {
                  select(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
            {!remove && (original.avatar || upload) && (
              <Button
                variant="plain"
                onClick={() => {
                  setUpload(undefined)
                  setRemove(true)
                }}
              >
                Remove photo
              </Button>
            )}
          </div>
          <small>JPEG or PNG, up to 5 MB</small>
        </div>
      </div>
      <label>
        Display name
        <input
          name="displayName"
          required
          maxLength={80}
          autoComplete="nickname"
          defaultValue={original.displayName}
        />
      </label>
      <label>
        Bio
        <textarea name="bio" maxLength={500} rows={3} defaultValue={original.bio ?? ''} />
      </label>
      <small>Your name, photo and bio appear on your seller profile.</small>
      <label>
        Phone number (private)
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={32}
          defaultValue={original.phone ?? ''}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="manage-actions">
        <Button onClick={cancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}
