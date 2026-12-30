import { useT } from '../i18n';
import { useLogin } from '../hooks/useLogin';
import { PasswordFields, PasswordField } from '../components/PasswordFields';
import { Text, View } from 'react-native';
import { navigation } from '../navigation';
import { Page, s, Field, Button, Brand } from '../components/ui';
import GoogleLogin from '../components/GoogleLogin';

export default function Login() {
  const t = useT();
  const {
    mode,
    email,
    setEmail,
    name,
    setName,
    values,
    password,
    error,
    report,
    message,
    busy,
    setBusy,
    switchTo,
    submit,
  } = useLogin(() => navigation.goBack());
  return (
    <Page back action={<Brand />}>
      <View style={[s.fieldGroup, s.ruleRow]}>
        <Text accessibilityRole="header" style={s.title}>
          {t(mode)}
        </Text>
        <Text style={s.body}>
          {mode === 'Reset password'
            ? t('Enter your account email to receive a reset link.')
            : mode === 'Create account'
            ? t('Create a profile to buy and sell on Loopify.')
            : t('Sign in to manage your listings, messages and orders.')}
        </Text>
      </View>
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={[s.body, s.note]}>
          {t(message)}
        </Text>
      )}
      {mode === 'Create account' && (
        <Field
          label={t('Display name')}
          autoComplete="name"
          value={name}
          onChangeText={setName}
          maxLength={80}
        />
      )}
      <Field
        label={t('Email')}
        autoComplete="email"
        keyboardType="email-address"
        autoCorrect={false}
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      {mode !== 'Reset password' && (
        <View>
          {mode === 'Create account' ? (
            <PasswordFields values={values} label={t('Password')} submit={submit} />
          ) : (
            <PasswordField
              label={t('Password')}
              current
              value={password}
              onChangeText={values.change}
              submit={submit}
            />
          )}
          <View style={s.between}>
            {mode === 'Log in' && (
              <Button
                kind="plain"
                label={t('Forgot password?')}
                disabled={busy}
                onPress={() => switchTo('Reset password')}
              />
            )}
          </View>
        </View>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {t(error)}
        </Text>
      )}
      <Button
        disabled={busy}
        label={
          busy ? t('Please wait…') : mode === 'Reset password' ? t('Email reset link') : t(mode)
        }
        onPress={submit}
      />

      {mode !== 'Reset password' && <GoogleLogin busy={busy} setBusy={setBusy} report={report} />}
      <View style={s.section}>
        <View style={s.between}>
          <Text style={[s.body, s.grow]}>
            {mode === 'Log in' ? t('New to Loopify?') : t('Already registered?')}
          </Text>
          <Button
            disabled={busy}
            label={mode === 'Log in' ? t('Create account') : t('Back to login')}
            compact
            kind="secondary"
            onPress={() => switchTo(mode === 'Log in' ? 'Create account' : 'Log in')}
          />
        </View>
      </View>
      {(mode === 'Reset password' || mode === 'Log in') && (
        <Button
          label={t('Use reset link')}
          kind="plain"
          onPress={() => navigation.navigate('Reset')}
        />
      )}
    </Page>
  );
}
