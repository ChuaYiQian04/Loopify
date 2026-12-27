import { MenuRow } from '../components/MenuRow';
import { KeyRound, Link2, Trash2 } from 'lucide-react-native';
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
    <Page back title="Account settings">
      {user ? <Controls key={user.id} /> : <Gate title="Log in to manage your account." />}
    </Page>
  );
}
function Controls() {
  const { signOut } = useSession();
  const methods = useResource<{ googleLinked: boolean; hasPassword: boolean }>(
    '/users/me/login-methods',
  );
  const blocks = useResource<{ id: number; name: string }[]>('/users/me/blocks');
  const reports =
    useResource<{ id: number; target: string; status: string; createdAt: string }[]>('/reports');
  const [mode, select] = useState<
    'password' | 'set-password' | 'connect' | 'disconnect' | 'delete'
  >();
  const needsGoogle =
    mode === 'connect' ||
    mode === 'set-password' ||
    (mode === 'delete' && !methods.data?.hasPassword);
  const needsPassword = mode === 'password' || mode === 'set-password';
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
    if (needsGoogle && !credential) return;
    if (mode !== 'set-password' && !(mode === 'delete' && credential) && !current)
      return report('Enter your current password.');
    if (needsPassword && (password.length < 12 || password.length > 72))
      return report('Use 12 to 72 characters.');
    if (mode === 'delete' && confirmation !== 'DELETE') return report('Type DELETE to confirm.');
    wait(true);
    report('');
    try {
      if (mode === 'delete') {
        await request('/users/me/delete', 'POST', {
          confirmation,
          password: credential ? undefined : current,
          credential,
        });
      } else {
        const path = mode === 'password' ? 'password' : 'login-methods/' + mode + '?mobile=true';
        await request('/users/me/' + path, 'POST', {
          currentPassword: current || undefined,
          password: needsPassword ? password : undefined,
          credential,
        });
      }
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
      {methods.data === undefined ? (
        <State error={methods.error} refresh={methods.refresh} />
      ) : !mode ? (
        <>
          <Text style={s.muted}>
            Google {methods.data.googleLinked ? 'connected' : 'not connected'}
          </Text>
          <View>
            <View style={s.line} />
            {methods.data.hasPassword ? (
              <>
                <MenuRow
                  icon={KeyRound}
                  label="Change password"
                  onPress={() => select('password')}
                />
                <View style={s.line} />
                <MenuRow
                  icon={Link2}
                  label={methods.data.googleLinked ? 'Disconnect Google' : 'Connect Google'}
                  onPress={() => select(methods.data?.googleLinked ? 'disconnect' : 'connect')}
                />
              </>
            ) : (
              <>
                <Text style={s.muted}>Set a Loopify password before disconnecting Google.</Text>
                <MenuRow
                  icon={KeyRound}
                  label="Set password"
                  onPress={() => select('set-password')}
                />
              </>
            )}
            <View style={s.line} />
            <MenuRow icon={Trash2} danger label="Delete account" onPress={() => select('delete')} />
          </View>
        </>
      ) : (
        <View style={s.group}>
          {mode === 'delete' ? (
            <>
              <Text style={s.error}>Permanently delete your account?</Text>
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
            <Text style={s.body}>Saving changes signs you out on every device.</Text>
          )}
          {mode !== 'set-password' && !(mode === 'delete' && needsGoogle) && (
            <Field
              label="Current password"
              secureTextEntry
              autoCapitalize="none"
              value={current}
              onChangeText={enter}
            />
          )}
          {needsPassword && (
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
          {needsGoogle ? (
            <>
              <Text style={s.muted}>
                {mode === 'delete'
                  ? 'Confirm with Google to delete your Loopify account.'
                  : 'Confirm with the Google account matching your Loopify email to save.'}
              </Text>
              {(mode !== 'delete' || confirmation === 'DELETE') && (
                <GoogleLogin busy={busy} setBusy={wait} report={report} verify={submit} />
              )}
            </>
          ) : (
            <Button
              kind={mode === 'delete' ? 'danger' : 'primary'}
              label={
                mode === 'delete'
                  ? 'Permanently delete'
                  : mode === 'disconnect'
                  ? 'Disconnect Google'
                  : 'Save password'
              }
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
          <View key={r.id} style={[s.fieldGroup, s.ruleRow]}>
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
