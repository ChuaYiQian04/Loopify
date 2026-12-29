import { useResetForm } from '../hooks/useResetForm';
import { PasswordFields } from '../components/PasswordFields';
import { Text } from 'react-native';
import { Button, Page, s, Field } from '../components/ui';

import { navigation } from '../navigation';

export default function Reset() {
  const { link, paste, values, busy, done, error, reset } = useResetForm();
  return (
    <Page back title="Reset password">
      {done ? (
        <>
          <Text style={[s.body, s.note]}>Password updated. Log in with your new password.</Text>
          <Button label="Back to login" onPress={() => navigation.goBack()} />
        </>
      ) : (
        <>
          <Text style={s.body}>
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
          <PasswordFields values={values} />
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
