import { useSecurityForm } from '../hooks/useSecurityForm';
import { PasswordFields, PasswordField } from '../components/PasswordFields';
import { MenuRow } from '../components/MenuRow';
import { KeyRound, Link2, Trash2 } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { useSession } from '../session';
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
  const {
    mode,
    select,
    methods,
    blocks,
    reports,
    needsGoogle,
    needsPassword,
    current,
    enter,
    values,
    confirmation,
    confirm,
    busy,
    wait,
    error,
    report,
    blockError,
    reset,
    unblock,
    submit,
  } = useSecurityForm();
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
            <PasswordField current label="Current password" value={current} onChangeText={enter} />
          )}
          {needsPassword && <PasswordFields values={values} />}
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
