import { useProfileForm } from '../hooks/useProfileForm';
import { Image, Text, View } from 'react-native';
import { UserRound } from 'lucide-react-native';
import { type Profile } from '../types/user';
import { useSession } from '../session';
import { Button, Page, Field, Gate, color, s } from '../components/ui';

export default function EditProfile() {
  const { user } = useSession();
  return (
    <Page back title="Edit profile">
      {user ? (
        <Editor key={user.id} profile={user} />
      ) : (
        <Gate title="Log in to edit your profile." />
      )}
    </Page>
  );
}
function Editor({ profile }: { profile: Profile }) {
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
      <Text style={s.heading}>Profile photo</Text>
      <View style={s.row}>
        {uri ? (
          <Image accessibilityLabel="Profile photo" source={{ uri }} style={s.avatar} />
        ) : (
          <View style={[s.avatar, s.icon, s.secondary]}>
            <UserRound size={28} color={color.green} />
          </View>
        )}
        <View style={s.grow}>
          <Button
            kind="secondary"
            disabled={busy}
            label={uri ? 'Change photo' : 'Choose photo'}
            onPress={pick}
          />
          {!!uri && (
            <Button
              kind="plain"
              label="Remove photo"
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
        <Text style={s.heading}>Profile details</Text>
      </View>
      <Field label="Display name" value={name} maxLength={80} onChangeText={setName} />
      <Field
        label="Phone (optional)"
        keyboardType="phone-pad"
        maxLength={32}
        value={phone}
        onChangeText={setPhone}
      />
      <Field label="Bio (optional)" maxLength={500} multiline value={bio} onChangeText={setBio} />
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      <Button
        label={busy ? 'Please wait…' : conflict ? 'Reload profile' : 'Save changes'}
        disabled={busy}
        onPress={() => submit(conflict)}
      />
    </>
  );
}
