import { useT } from '../i18n';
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
  const t = useT();
  const { user } = useSession();
  return (
    <Page back title={t('Account settings')}>
      {user ? <Controls key={user.id} /> : <Gate title={t('Log in to manage your account.')} />}
    </Page>
  );
}
function Controls() {
  const t = useT();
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
      <Text style={s.heading}>{t('Security')}</Text>
      {methods.data === undefined ? (
        <State error={methods.error} refresh={methods.refresh} />
      ) : !mode ? (
        <>
          <Text style={s.muted}>
            Google {methods.data.googleLinked ? t('Connected') : t('not connected')}
          </Text>
          <View>
            <View style={s.line} />
            {methods.data.hasPassword ? (
              <>
                <MenuRow
                  icon={KeyRound}
                  label={t('Change password')}
                  onPress={() => select('password')}
                />
                <View style={s.line} />
                <MenuRow
                  icon={Link2}
                  label={methods.data.googleLinked ? t('Disconnect Google') : t('Connect Google')}
                  onPress={() => select(methods.data?.googleLinked ? 'disconnect' : 'connect')}
                />
              </>
            ) : (
              <>
                <Text style={s.muted}>
                  {t('Set a Loopify password before disconnecting Google.')}
                </Text>
                <MenuRow
                  icon={KeyRound}
                  label={t('Set password')}
                  onPress={() => select('set-password')}
                />
              </>
            )}
            <View style={s.line} />
            <MenuRow
              icon={Trash2}
              danger
              label={t('Delete account')}
              onPress={() => select('delete')}
            />
          </View>
        </>
      ) : (
        <View style={s.group}>
          {mode === 'delete' ? (
            <>
              <Text style={s.error}>{t('Permanently delete your account?')}</Text>
              <Text style={s.body}>
                {t(
                  'This removes access, profile details, saved addresses, favourites and your cart. Unsold listings are removed. Orders, messages, reviews and moderation records remain. Complete outstanding orders and refunds first.',
                )}
              </Text>
              <Field
                label={t('Type DELETE to confirm')}
                value={confirmation}
                onChangeText={confirm}
                autoCorrect={false}
              />
            </>
          ) : (
            <Text style={s.body}>{t('Saving changes signs you out on every device.')}</Text>
          )}
          {mode !== 'set-password' && !(mode === 'delete' && needsGoogle) && (
            <PasswordField
              current
              label={t('Current password')}
              value={current}
              onChangeText={enter}
            />
          )}
          {needsPassword && <PasswordFields values={values} />}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {t(error)}
            </Text>
          )}
          {needsGoogle ? (
            <>
              <Text style={s.muted}>
                {mode === 'delete'
                  ? t('Confirm with Google to delete your Loopify account.')
                  : t('Confirm with the Google account matching your Loopify email to save.')}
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
                  ? t('Permanently delete')
                  : mode === 'disconnect'
                  ? t('Disconnect Google')
                  : t('Save password')
              }
              disabled={busy}
              onPress={() => submit()}
            />
          )}
          <Button kind="plain" label={t('Cancel')} disabled={busy} onPress={reset} />
        </View>
      )}
      <View style={s.line} />
      <Text style={s.heading}>{t('Blocked members')}</Text>
      {!blocks.data ? (
        <State error={blocks.error} refresh={blocks.refresh} />
      ) : blocks.data.length ? (
        blocks.data.map((b) => (
          <View style={s.between} key={b.id}>
            <Text style={[s.body, s.grow]}>{b.name}</Text>
            <Button
              kind="secondary"
              label={t('Unblock')}
              disabled={busy}
              onPress={() => unblock(b.id)}
            />
          </View>
        ))
      ) : (
        <Text style={s.muted}>{t('No blocked members.')}</Text>
      )}
      {!!blockError && <Text style={s.error}>{t(blockError)}</Text>}
      <View style={s.line} />
      <Text style={s.heading}>{t('My reports')}</Text>
      {!reports.data ? (
        <State error={reports.error} refresh={reports.refresh} />
      ) : reports.data.length ? (
        reports.data.map((r) => (
          <View key={r.id} style={[s.fieldGroup, s.ruleRow]}>
            <Text style={s.strong}>
              #{r.id} · {r.target}
            </Text>
            <Text style={s.muted}>
              {t(r.status[0] + r.status.slice(1).toLowerCase().replace(/_/g, ' '))} ·{' '}
              {stamp(r.createdAt)}
            </Text>
          </View>
        ))
      ) : (
        <Text style={s.muted}>{t('No reports submitted.')}</Text>
      )}
    </>
  );
}
