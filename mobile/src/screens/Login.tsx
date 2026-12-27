import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { navigation } from '../navigation';
import { isAxiosError } from 'axios';
import { useSession } from '../session';
import { problem, recover, register } from '../api';
import { Page, s, Field, Button, Brand, IconButton } from '../components/ui';
import GoogleLogin from '../components/GoogleLogin';

type Mode = 'Log in' | 'Create account' | 'Reset password';
export default function Login() {
  const { signIn } = useSession();
  const [mode, change] = useState<Mode>('Log in');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [visible, show] = useState(false);
  const [error, report] = useState('');
  const [message, notify] = useState('');
  const [busy, setBusy] = useState(false);
  function switchTo(next: Mode) {
    report('');
    notify('');
    change(next);
    setPassword('');
    show(false);
  }
  async function submit() {
    if (busy) return;
    const address = email.trim();
    report('');
    notify('');
    if (mode === 'Create account' && !name.trim()) return report('Enter your display name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return report('Enter a valid email address.');
    if (mode === 'Create account' && (password.length < 12 || password.length > 72))
      return report('Use 12 to 72 characters for your password.');
    if (mode !== 'Reset password' && !password) return report('Enter your password.');
    setBusy(true);
    try {
      if (mode === 'Reset password') {
        await recover(address);
        switchTo('Log in');
        notify('If this email has a password account, check your inbox for a reset link.');
      } else if (mode === 'Create account') {
        await register(name.trim(), address, password);
        switchTo('Log in');
        notify('Account created. Log in with your new password.');
      } else {
        await signIn({ email: address, password });
        navigation.goBack();
      }
    } catch (e) {
      const status = isAxiosError(e) ? e.response?.status : 0;
      report(
        status === 409
          ? 'This email is already registered.'
          : status === 401
          ? 'Check your email and password.'
          : problem(e),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page back action={<Brand />}>
      <View style={[s.fieldGroup, s.ruleRow]}>
        <Text accessibilityRole="header" style={s.title}>
          {mode}
        </Text>
        <Text style={s.body}>
          {mode === 'Reset password'
            ? 'Enter your account email to receive a reset link.'
            : mode === 'Create account'
            ? 'Create a profile to buy and sell on Loopify.'
            : 'Sign in to manage your listings, messages and orders.'}
        </Text>
      </View>
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={[s.body, s.note]}>
          {message}
        </Text>
      )}
      {mode === 'Create account' && (
        <Field
          label="Display name"
          autoComplete="name"
          value={name}
          onChangeText={setName}
          maxLength={80}
        />
      )}
      <Field
        label="Email"
        autoComplete="email"
        keyboardType="email-address"
        autoCorrect={false}
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      {mode !== 'Reset password' && (
        <View>
          <Field
            label="Password"
            secureTextEntry={!visible}
            trailing={
              <IconButton
                label={visible ? 'Hide password' : 'Show password'}
                icon={visible ? EyeOff : Eye}
                onPress={() => show(!visible)}
              />
            }
            autoComplete={mode === 'Log in' ? 'current-password' : 'new-password'}
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={submit}
          />
          {mode === 'Create account' && (
            <Text style={s.muted}>12 to 72 characters, up to 72 bytes.</Text>
          )}
          <View style={s.between}>
            {mode === 'Log in' && (
              <Button
                kind="plain"
                label="Forgot password?"
                disabled={busy}
                onPress={() => switchTo('Reset password')}
              />
            )}
          </View>
        </View>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      <Button
        disabled={busy}
        label={busy ? 'Please wait…' : mode === 'Reset password' ? 'Email reset link' : mode}
        onPress={submit}
      />

      {mode !== 'Reset password' && <GoogleLogin busy={busy} setBusy={setBusy} report={report} />}
      <View style={s.section}>
        <View style={s.between}>
          <Text style={[s.body, s.grow]}>
            {mode === 'Log in' ? 'New to Loopify?' : 'Already registered?'}
          </Text>
          <Button
            disabled={busy}
            label={mode === 'Log in' ? 'Create account' : 'Back to login'}
            compact
            kind="secondary"
            onPress={() => switchTo(mode === 'Log in' ? 'Create account' : 'Log in')}
          />
        </View>
      </View>
      {(mode === 'Reset password' || mode === 'Log in') && (
        <Button label="Use reset link" kind="plain" onPress={() => navigation.navigate('Reset')} />
      )}
    </Page>
  );
}
