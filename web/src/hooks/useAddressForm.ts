import { type FormEvent, useState } from 'react'
import { saveAddress } from '../services/account'
import type { Address } from '../types/user'
import { describeError } from '../utils/errors'
import { useAction } from './useServer'

export function useAddressForm({ address, done }: { address: Address | null; done: () => void }) {
  const [error, setError] = useState('')
  const saveRecord = useAction(saveAddress)
  const busy = saveRecord.busy
  const [country, setCountry] = useState(address?.countryCode ?? 'MY')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = {
      ...Object.fromEntries(new FormData(event.currentTarget)),
      updatedAt: address?.updatedAt,
    }
    setError('')
    try {
      await saveRecord.run(address, data)
      done()
    } catch (e) {
      setError(describeError(e))
    }
  }

  return { error, busy, country, setCountry, save }
}
