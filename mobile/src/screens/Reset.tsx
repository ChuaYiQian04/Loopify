import { useT } from '../i18n';
import { useResetForm } from '../hooks/useResetForm';
import { PasswordFields } from '../components/PasswordFields';
import { Text } from 'react-native';
import { Button, Page, s, Field } from '../components/ui';

import { navigation } from '../navigation';

export default function Reset() {
  const t = useT();
  const { link, paste, values, busy, done, error, reset } = useResetForm();
  return (
    <Page back title={t('Reset password')}>
      {done ? (
        <>
          <Text style={[s.body, s.note]}>
            {t('Password updated. Log in with your new password.')}
          </Text>
          <Button label={t('Back to login')} onPress={() => navigation.goBack()} />
        </>
      ) : (
        <>
          <Text style={s.body}>
            {t('Copy the reset link from your email. It expires after 15 minutes.')}
          </Text>
          <Field
            label={t('Reset link')}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            value={link}
            onChangeText={paste}
          />
          <PasswordFields values={values} />
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {t(error)}
            </Text>
          )}
          <Button label={t('Reset password')} disabled={busy} onPress={reset} />
        </>
      )}
    </Page>
  );
}
