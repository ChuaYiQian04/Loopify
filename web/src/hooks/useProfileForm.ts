import { type FormEvent, useState } from 'react'
import { saveProfile } from '../services/account'
import type { Profile } from '../types/user'
import { describeError } from '../utils/errors'
import { useAction } from './useServer'

export function useProfileForm({
  user,
  saved,
}: {
  user: Profile
  saved: (profile: Profile) => void
}) {
  const mutation = useAction(saveProfile, 'chat')
  const [original] = useState(user)
  const [upload, setUpload] = useState<File>()
  const [remove, setRemove] = useState(false)
  const busy = mutation.busy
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
    setError('')
    try {
      saved(await mutation.run(data))
    } catch (e) {
      setError(describeError(e))
    }
  }

  return { original, upload, setUpload, remove, setRemove, busy, error, select, submit }
}
