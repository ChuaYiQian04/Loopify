import { useT } from '../i18n';
import { useProfileForm } from '../hooks/useProfileForm';
import { Image, Text, View } from 'react-native';
import { UserRound } from 'lucide-react-native';
import { type Profile } from '../types/user';
import { useSession } from '../session';
import { Button, Page, Field, Gate, color, s } from '../components/ui';

export default function EditProfile() {
  const t = useT();
  const { user } = useSession();
  return (
    <Page back title={t('Edit profile')}>
      {user ? (
        <Editor key={user.id} profile={user} />
      ) : (
        <Gate title={t('Log in to edit your profile.')} />
      )}
    </Page>
  );
}
function Editor({ profile }: { profile: Profile }) {
  const t = useT();
  const {
    name,
    setName,
    phone,
    setPhone,
    bio,
    setBio,
    choose,
    setRemove,
    busy,
    error,
    conflict,
    uri,
    pick,
    submit,
  } = useProfileForm(profile);
  return (
    <>
      <Text style={s.heading}>{t('Profile photo')}</Text>
      <View style={s.row}>
        {uri ? (
          <Image accessibilityLabel={t('Profile photo')} source={{ uri }} style={s.avatar} />
        ) : (
          <View style={[s.avatar, s.icon, s.secondary]}>
            <UserRound size={28} color={color.green} />
          </View>
        )}
        <View style={s.grow}>
          <Button
            kind="secondary"
            disabled={busy}
            label={uri ? t('Change photo') : t('Choose photo')}
            onPress={pick}
          />
          {!!uri && (
            <Button
              kind="plain"
              label={t('Remove photo')}
              disabled={busy}
              onPress={() => {
                choose(undefined);
                setRemove(true);
              }}
            />
          )}
        </View>
      </View>
      <View style={s.section}>
        <Text style={s.heading}>{t('Profile details')}</Text>
      </View>
      <Field label={t('Display name')} value={name} maxLength={80} onChangeText={setName} />
      <Field
        label={t('Phone (optional)')}
        keyboardType="phone-pad"
        maxLength={32}
        value={phone}
        onChangeText={setPhone}
      />
      <Field
        label={t('Bio (optional)')}
        maxLength={500}
        multiline
        value={bio}
        onChangeText={setBio}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {t(error)}
        </Text>
      )}
      <Button
        label={busy ? t('Please wait…') : conflict ? t('Reload profile') : t('Save changes')}
        disabled={busy}
        onPress={() => submit(conflict)}
      />
    </>
  );
}
