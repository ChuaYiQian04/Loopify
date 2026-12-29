import { useT } from '../i18n'
import { Camera } from 'lucide-react'
import { useProfileForm } from '../hooks/useProfileForm'
import type { Profile } from '../types/user'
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
  const t = useT()
  const { original, upload, setUpload, remove, setRemove, busy, error, select, submit } =
    useProfileForm({ user, saved })
  return (
    <form className="personal-form" onSubmit={submit}>
      <div className="photo-edit">
        <Avatar
          name={original.displayName}
          source={remove ? null : upload ?? original.avatar}
          size={64}
        />
        <div>
          <div className="photo-tools">
            <label className="button photo-picker">
              <Camera />
              {t("Change photo")}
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
                {t("Remove photo")}
              </Button>
            )}
          </div>
          <small>{t("JPEG or PNG, up to 5 MB")}</small>
        </div>
      </div>
      <label>
        {t("Display name")}
        <input
          name="displayName"
          required
          maxLength={80}
          autoComplete="nickname"
          defaultValue={original.displayName}
        />
      </label>
      <label>
        {t("Bio")}
        <textarea name="bio" maxLength={500} rows={3} defaultValue={original.bio ?? ''} />
      </label>
      <small>{t("Your name, photo and bio appear on your seller profile.")}</small>
      <label>
        {t("Phone number (private)")}
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={32}
          defaultValue={original.phone ?? ''}
        />
      </label>
      {error && <p role="alert">{t(error)}</p>}
      <div className="manage-actions">
        <Button onClick={cancel} disabled={busy}>
          {t("Cancel")}
        </Button>
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? t('Saving…') : t('Save changes')}
        </Button>
      </div>
    </form>
  )
}
