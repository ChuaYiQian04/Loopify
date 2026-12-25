import { useState } from 'react';
import { Text, View } from 'react-native';
import { request } from '../api';
import { accountError } from '../account';
import { navigation } from '../navigation';
import { useSession, useResource } from '../session';
import { Page, s, State, Field, Gate, Button } from '../components/ui';
import GoogleLogin from '../components/GoogleLogin';
import { stamp } from '../format';

export default function Settings() {
  const { user } = useSession();
  return (
    <Page back>
      <Text style={s.title}>Account settings</Text>
      {user ? <Controls key={user.id} /> : <Gate title="Log in to manage your account." />}
    </Page>
  );
}
function Controls() {
  const { signOut } = useSession();
  const google = useResource<boolean>('/users/me/google-linked');
  const blocks = useResource<{ id: number; name: string }[]>('/users/me/blocks');
  const reports =
    useResource<{ id: number; target: string; status: string; createdAt: string }[]>('/reports');
  const [mode, select] = useState<'password' | 'delete'>();
  const [current, enter] = useState('');
  const [password, change] = useState('');
  const [confirmation, confirm] = useState('');
  const [busy, wait] = useState(false);
  const [error, report] = useState('');
  const [blockError, blockIssue] = useState('');
  function reset() {
    select(undefined);
    enter('');
    change('');
    confirm('');
    report('');
  }
  async function unblock(id: number) {
    wait(true);
    blockIssue('');
    try {
      await request('/users/me/blocks/' + id, 'DELETE');
      blocks.refresh();
    } catch (e) {
      blockIssue(accountError(e));
    } finally {
      wait(false);
    }
  }
  async function submit(credential?: string) {
    if (!mode || (!credential && busy)) return;
    if (!credential && !current) return report('Enter your current password.');
    if (mode === 'password' && (password.length < 12 || password.length > 72))
      return report('Use 12 to 72 characters.');
    if (mode === 'delete' && confirmation !== 'DELETE') return report('Type DELETE to confirm.');
    wait(true);
    report('');
    try {
      await request(
        '/users/me/' + mode,
        'POST',
        mode === 'password'
          ? { currentPassword: current, password }
          : { confirmation, password: credential ? undefined : current, credential },
      );
      await signOut().catch(() => {});
      if (navigation.getCurrentRoute()?.name === 'Settings') navigation.goBack();
    } catch (e) {
      report(accountError(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Text style={s.heading}>Security</Text>
      {google.data === undefined ? (
        <State error={google.error} refresh={google.refresh} />
      ) : !mode ? (
        <>
          {google.data ? (
            <Text style={s.muted}>Manage your password through Google.</Text>
          ) : (
            <Button kind="secondary" label="Change password" onPress={() => select('password')} />
          )}
          <Button label="Delete account" kind="plain" onPress={() => select('delete')} />
        </>
      ) : (
        <View style={s.group}>
          {mode === 'delete' ? (
            <>
              <Text style={s.strong}>Permanently delete your account?</Text>
              <Text style={s.body}>
                This removes access, profile details, saved addresses, favourites and your cart.
                Unsold listings are removed. Orders, messages, reviews and moderation records
                remain. Complete outstanding orders and refunds first.
              </Text>
              <Field
                label="Type DELETE to confirm"
                value={confirmation}
                onChangeText={confirm}
                autoCorrect={false}
              />
            </>
          ) : (
            <Text style={s.body}>Changing your password signs you out on every device.</Text>
          )}
          {!google.data && (
            <Field
              label="Current password"
              secureTextEntry
              autoCapitalize="none"
              value={current}
              onChangeText={enter}
            />
          )}
          {mode === 'password' && (
            <Field
              label="New password"
              secureTextEntry
              autoCapitalize="none"
              value={password}
              onChangeText={change}
            />
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          {google.data ? (
            <>
              <Text style={s.muted}>
                Confirm with your Google account to delete it from Loopify.
              </Text>
              {confirmation === 'DELETE' && (
                <GoogleLogin busy={busy} setBusy={wait} report={report} verify={submit} />
              )}
            </>
          ) : (
            <Button
              kind={mode === 'delete' ? 'danger' : 'primary'}
              label={mode === 'delete' ? 'Permanently delete' : 'Save password'}
              disabled={busy}
              onPress={() => submit()}
            />
          )}
          <Button kind="plain" label="Cancel" disabled={busy} onPress={reset} />
        </View>
      )}
      <View style={s.line} />
      <Text style={s.heading}>Blocked members</Text>
      {!blocks.data ? (
        <State error={blocks.error} refresh={blocks.refresh} />
      ) : blocks.data.length ? (
        blocks.data.map((b) => (
          <View style={s.between} key={b.id}>
            <Text style={[s.body, s.grow]}>{b.name}</Text>
            <Button
              kind="secondary"
              label="Unblock"
              disabled={busy}
              onPress={() => unblock(b.id)}
            />
          </View>
        ))
      ) : (
        <Text style={s.muted}>No blocked members.</Text>
      )}
      {!!blockError && <Text style={s.error}>{blockError}</Text>}
      <View style={s.line} />
      <Text style={s.heading}>My reports</Text>
      {!reports.data ? (
        <State error={reports.error} refresh={reports.refresh} />
      ) : reports.data.length ? (
        reports.data.map((r) => (
          <View key={r.id} style={s.group}>
            <Text style={s.strong}>
              #{r.id} · {r.target}
            </Text>
            <Text style={s.muted}>
              {r.status.replace(/_/g, ' ')} · {stamp(r.createdAt)}
            </Text>
          </View>
        ))
      ) : (
        <Text style={s.muted}>No reports submitted.</Text>
      )}
    </>
  );
}
