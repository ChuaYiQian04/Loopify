import { useT } from '../i18n';
import { useAddressForm } from '../hooks/useAddressForm';
import { useAddresses, useDeleteAddress } from '../hooks/useAccount';
import type { Address } from '../types/user';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { MapPin, Plus } from 'lucide-react-native';
import { type Profile } from '../types/user';
import { useSession } from '../session';
import { Button, Page, Gate, State, Field, s, color } from '../components/ui';
import { accountError } from '../utils/errors';
import { stale } from '../utils/errors';

export default function Addresses() {
  const t = useT();
  const { user } = useSession();
  return user ? (
    <Book key={user.id} user={user} />
  ) : (
    <Page back>
      <Gate title={t('Log in to see your delivery addresses.')} />
    </Page>
  );
}
function Book({ user }: { user: Profile }) {
  const t = useT();
  const { data, error, refresh, loading } = useAddresses();
  const deletion = useDeleteAddress();
  const [editing, edit] = useState<Address | 'new'>();
  const [pending, confirm] = useState<number>();
  const { busy } = deletion;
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

    report('');
    try {
      await deletion.run(address);
      reset();
      notify('Address deleted.');
    } catch (e) {
      if (stale(e)) {
        confirm(undefined);
        report('The address changed. Check the latest details before deleting.');
      } else report(accountError(e));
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
          notify(message);
        }}
      />
    );
  return (
    <Page back title={t('Delivery addresses')}>
      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={s.link}>
          {t(notice)}
        </Text>
      )}
      {!!issue && (
        <Text accessibilityRole="alert" style={s.error}>
          {t(issue)}
        </Text>
      )}
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : (
        <>
          {!data.length && (
            <Text style={s.body}>{t('Save a delivery address to use at checkout.')}</Text>
          )}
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
                  <Text style={s.error}>{t('Delete this address from your account?')}</Text>
                  <View style={s.between}>
                    <Button label={t('Cancel')} kind="plain" disabled={busy} onPress={reset} />
                    <Button
                      label={t('Confirm deletion')}
                      kind="danger"
                      disabled={busy || loading}
                      onPress={() => remove(a)}
                    />
                  </View>
                </>
              ) : (
                <View style={s.between}>
                  <Button
                    label={t('Edit address')}
                    disabled={busy || loading}
                    kind="secondary"
                    onPress={() => {
                      reset();
                      edit(a);
                    }}
                  />
                  <Button
                    label={t('Delete')}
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
            label={t('Add address')}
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
  const t = useT();
  const { fields, draft, set, busy, error, conflict, submit } = useAddressForm(
    user,
    address,
    finish,
  );
  return (
    <Page back onBack={cancel} title={address ? t('Edit address') : t('Add address')}>
      <Text style={s.heading}>{t('Recipient')}</Text>
      {fields.map(([key, label, max]) => (
        <View key={key} style={s.group}>
          {key === 'line1' && (
            <View style={s.section}>
              <Text style={s.heading}>{t('Location')}</Text>
            </View>
          )}
          <Field
            label={t(label)}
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
          {t(error)}
        </Text>
      )}
      <Button
        disabled={busy}
        label={conflict ? t('Reload addresses') : busy ? t('Saving…') : t('Save address')}
        onPress={conflict ? () => finish('') : submit}
      />
      <Button disabled={busy} kind="plain" label={t('Cancel')} onPress={cancel} />
    </Page>
  );
}
