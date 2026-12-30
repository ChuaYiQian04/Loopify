import { useT } from '../i18n';
import { useProviders } from '../hooks/useAccount';
import { Platform, StyleSheet, Text, View } from 'react-native';
import {
  GoogleSignin,
  GoogleSigninButton,
  isCancelledResponse,
} from '@react-native-google-signin/google-signin';
import { isAxiosError } from 'axios';
import { useSession } from '../session';
import { navigation } from '../navigation';
import { problem } from '../utils/errors';

type Props = {
  verify?: (token: string) => Promise<void>;
  busy: boolean;
  setBusy: (value: boolean) => void;
  report: (value: string) => void;
};
const styles = StyleSheet.create({ center: { alignItems: 'center' } });

export default function GoogleLogin({ verify, busy, setBusy, report }: Props) {
  const t = useT();
  const { data, error } = useProviders();
  const { signIn } = useSession();
  if (!data?.webClientId || !(Platform.OS === 'android' ? data.androidEnabled : data.iosClientId))
    return verify && (data || error) ? (
      <Text>
        {t('Google verification is unavailable on this device. Use the Loopify website.')}
      </Text>
    ) : null;
  const { webClientId, iosClientId } = data;
  async function start() {
    if (busy) return;
    setBusy(true);
    report('');
    try {
      GoogleSignin.configure({ webClientId, iosClientId: iosClientId || undefined });
      if (Platform.OS === 'android')
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      if (isCancelledResponse(result)) return;
      const credential = result.data.idToken;
      if (!credential) return report('Google did not return a sign-in token. Please try again.');
      if (verify) {
        await verify(credential);
        return;
      }
      await signIn({ credential });
      navigation.goBack();
    } catch (e) {
      const status = isAxiosError(e) ? e.response?.status : undefined;
      if (status === 409) report('This email already has an account. Log in with your password.');
      else if (status === 401) report('Google sign-in could not be verified.');
      else
        report(
          isAxiosError(e)
            ? problem(e)
            : 'Google sign-in is unavailable on this device. Try email instead.',
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={styles.center}>
      <GoogleSigninButton
        size={GoogleSigninButton.Size.Wide}
        color={GoogleSigninButton.Color.Light}
        disabled={busy}
        onPress={start}
      />
    </View>
  );
}
