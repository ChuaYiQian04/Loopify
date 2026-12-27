import { useState } from 'react';
import { Text, View } from 'react-native';
import { MapPin, Plus } from 'lucide-react-native';
import { request, type Profile } from '../api';
import { useSession, useResource } from '../session';
import { Button, Page, Gate, State, Field, s, color } from '../components/ui';
import { accountError, stale, validPhone } from '../account';

const path = '/users/me/addresses';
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
type Draft = Record<(typeof fields)[number][0], string>;
export type Address = Omit<Draft, 'line2'> & {
  id: number;
  updatedAt: string;
  line2: string | null;
};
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

export default function Addresses() {
  const { user } = useSession();
  return user ? (
    <Book key={user.id} user={user} />
  ) : (
    <Page back>
      <Gate title="Log in to see your delivery addresses." />
    </Page>
  );
}
function Book({ user }: { user: Profile }) {
  const { data, error, refresh, loading } = useResource<Address[]>(path);
  const [editing, edit] = useState<Address | 'new'>();
  const [pending, confirm] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [issue, report] = useState('');
  const [notice, notify] = useState('');
  function reset() {
    confirm(undefined);
    edit(undefined);
    report('');
    notify('');
  }
  async function remove(address: Address) {
    if (busy) return;
    setBusy(true);
    report('');
    try {
      await request(
        path + '/' + address.id + '?updatedAt=' + encodeURIComponent(address.updatedAt),
        'DELETE',
      );
      reset();
      refresh();
      notify('Address deleted.');
    } catch (e) {
      if (stale(e)) {
        confirm(undefined);
        refresh();
        report('The address changed. Check the latest details before deleting.');
      } else report(accountError(e));
    } finally {
      setBusy(false);
    }
  }
  if (editing)
    return (
      <AddressEditor
        user={user}
        address={editing === 'new' ? undefined : editing}
        cancel={reset}
        finish={(message) => {
          reset();
          refresh();
          notify(message);
        }}
      />
    );
  return (
    <Page back title="Delivery addresses">
      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={s.link}>
          {notice}
        </Text>
      )}
      {!!issue && (
        <Text accessibilityRole="alert" style={s.error}>
          {issue}
        </Text>
      )}
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : (
        <>
          {!data.length && <Text style={s.body}>Save a delivery address to use at checkout.</Text>}
          {data.map((a) => (
            <View key={a.id} style={s.compact}>
              <View style={s.row}>
                <MapPin color={color.green} size={18} />
                <Text style={[s.heading, s.grow]}>{a.label}</Text>
              </View>
              <Text style={s.strong}>{a.recipientName}</Text>
              <Text style={s.body}>
                {[a.line1, a.line2, a.postalCode + ' ' + a.city, a.stateRegion, a.countryCode]
                  .filter(Boolean)
                  .join(', ')}
              </Text>
              <Text style={s.muted}>{a.phone}</Text>
              {pending === a.id ? (
                <>
                  <Text style={s.error}>Delete this address from your account?</Text>
                  <View style={s.between}>
                    <Button label="Cancel" kind="plain" disabled={busy} onPress={reset} />
                    <Button
                      label="Confirm deletion"
                      kind="danger"
                      disabled={busy || loading}
                      onPress={() => remove(a)}
                    />
                  </View>
                </>
              ) : (
                <View style={s.between}>
                  <Button
                    label="Edit address"
                    disabled={busy || loading}
                    kind="secondary"
                    onPress={() => {
                      reset();
                      edit(a);
                    }}
                  />
                  <Button
                    label="Delete"
                    kind="plain"
                    disabled={busy || loading}
                    onPress={() => {
                      reset();
                      confirm(a.id);
                    }}
                  />
                </View>
              )}
              <View style={s.line} />
            </View>
          ))}
          <Button
            icon={Plus}
            label="Add address"
            disabled={busy || loading}
            onPress={() => {
              reset();
              edit('new');
            }}
          />
        </>
      )}
    </Page>
  );
}
function AddressEditor({
  user,
  address,
  cancel,
  finish,
}: {
  user: Profile;
  address?: Address;
  cancel: () => void;
  finish: (message: string) => void;
}) {
  const [draft, set] = useState<Draft>(() =>
    address ? { ...address, line2: address.line2 || '' } : empty(user),
  );
  const [busy, setBusy] = useState(false);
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
    setBusy(true);
    try {
      if (address)
        await request(path + '/' + address.id, 'PUT', { ...input, updatedAt: address.updatedAt });
      else await request(path, 'POST', input);
      finish('Address saved.');
    } catch (e) {
      if (stale(e)) {
        setConflict(true);
        report('This address changed elsewhere. Reload the list before editing again.');
      } else report(accountError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page back onBack={cancel} title={address ? 'Edit address' : 'Add address'}>
      <Text style={s.heading}>Recipient</Text>
      {fields.map(([key, label, max]) => (
        <View key={key} style={s.group}>
          {key === 'line1' && (
            <View style={s.section}>
              <Text style={s.heading}>Location</Text>
            </View>
          )}
          <Field
            label={label}
            value={draft[key]}
            maxLength={max}
            editable={!busy}
            keyboardType={
              key === 'phone'
                ? 'phone-pad'
                : key === 'postalCode' && draft.countryCode.toUpperCase() === 'MY'
                ? 'number-pad'
                : 'default'
            }
            autoCapitalize={key === 'countryCode' ? 'characters' : 'words'}
            onChangeText={(value) => set({ ...draft, [key]: value })}
          />
        </View>
      ))}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      <Button
        disabled={busy}
        label={conflict ? 'Reload addresses' : busy ? 'Saving…' : 'Save address'}
        onPress={conflict ? () => finish('') : submit}
      />
      <Button disabled={busy} kind="plain" label="Cancel" onPress={cancel} />
    </Page>
  );
}
