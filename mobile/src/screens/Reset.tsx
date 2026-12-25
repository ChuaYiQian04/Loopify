import { useState } from 'react';
import { Text } from 'react-native';
import { Button, Page, s, Field } from '../components/ui';
import { accountError } from '../account';
import { request } from '../api';
import { navigation } from '../navigation';

export default function Reset() {
  const [link, paste] = useState('');
  const [password, change] = useState('');
  const [busy, wait] = useState(false);
  const [done, finish] = useState(false);
  const [error, report] = useState('');
  async function reset() {
    const token = link.trim().match(/#token=([A-Za-z0-9_-]{43})$/)?.[1];
    if (!token) return report('Paste the complete link from your reset email.');
    if (password.length < 12 || password.length > 72) return report('Use 12 to 72 characters.');
    wait(true);
    report('');
    try {
      await request('/auth/reset-password', 'POST', { token, password });
      finish(true);
      change('');
      paste('');
    } catch (e) {
      report(accountError(e));
    } finally {
      wait(false);
    }
  }
  return (
    <Page back>
      <Text style={s.title}>Reset password</Text>
      {done ? (
        <>
          <Text style={s.body}>Password updated. Log in with your new password.</Text>
          <Button label="Back to login" onPress={() => navigation.goBack()} />
        </>
      ) : (
        <>
          <Text style={s.muted}>
            Copy the reset link from your email. It expires after 15 minutes.
          </Text>
          <Field
            label="Reset link"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            value={link}
            onChangeText={paste}
          />
          <Field
            label="New password"
            secureTextEntry
            autoCapitalize="none"
            value={password}
            onChangeText={change}
          />
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          <Button label="Reset password" disabled={busy} onPress={reset} />
        </>
      )}
    </Page>
  );
}
