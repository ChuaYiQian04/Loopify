import { useSaveAddress } from './useAccount';
import type { Address, AddressInput as Draft } from '../types/user';
import { useState } from 'react';
import { type Profile } from '../types/user';
import { accountError } from '../utils/errors';
import { stale } from '../utils/errors';
import { validPhone } from '../format';

const fields = [
  ['label', 'Address label', 40],
  ['recipientName', 'Recipient name', 100],
  ['phone', 'Phone', 32],
  ['line1', 'Address line 1', 255],
  ['line2', 'Address line 2 (optional)', 255],
  ['city', 'City', 100],
  ['stateRegion', 'State or region', 100],
  ['postalCode', 'Postcode', 20],
  ['countryCode', 'Country code', 2],
] as const;
function empty(user: Profile): Draft {
  return {
    label: '',
    recipientName: user.displayName,
    phone: user.phone || '',
    line1: '',
    line2: '',
    city: '',
    stateRegion: '',
    postalCode: '',
    countryCode: 'MY',
  };
}

export function useAddressForm(
  user: Profile,
  address: Address | undefined,
  finish: (message: string) => void,
) {
  const saving = useSaveAddress();
  const [draft, set] = useState<Draft>(() =>
    address ? { ...address, line2: address.line2 || '' } : empty(user),
  );
  const { busy } = saving;
  const [error, report] = useState('');
  const [conflict, setConflict] = useState(false);
  async function submit() {
    if (busy) return;
    const input = empty(user);
    for (const [key, label] of fields) {
      input[key] = draft[key].trim();
      if (!input[key] && key !== 'line2')
        return report('Enter a value for ' + label.toLowerCase() + '.');
    }
    if (!validPhone(input.phone)) return report('Enter a phone number with 7 to 15 digits.');
    input.countryCode = input.countryCode.toUpperCase();
    if (!/^[A-Z]{2}$/.test(input.countryCode))
      return report('Use a two-letter country code, such as MY.');
    if (input.countryCode === 'MY' && !/^\d{5}$/.test(input.postalCode))
      return report('Enter a five-digit Malaysian postcode.');
    report('');

    try {
      await saving.run({ address, input });
      finish('Address saved.');
    } catch (e) {
      if (stale(e)) {
        setConflict(true);
        report('This address changed elsewhere. Reload the list before editing again.');
      } else report(accountError(e));
    }
  }

  return { fields, draft, set, busy, error, conflict, submit };
}
