import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { pickPhotos, photoForm, type Upload } from '../photos';
import { UserRound } from 'lucide-react-native';
import { media, request, type Profile } from '../api';
import { useSession } from '../session';
import { Button, Page, Field, Gate, color, s } from '../components/ui';
import { navigation } from '../navigation';
import { accountError, stale, validPhone } from '../account';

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
  const { updateUser } = useSession();
  const [name, setName] = useState(profile.displayName);
  const [phone, setPhone] = useState(profile.phone || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [photo, choose] = useState<Upload>();
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState('');
  const [conflict, setConflict] = useState(false);
  const uri = photo?.uri || (!remove && media(profile.avatar, 'avatars'));
  async function pick() {
    report('');
    try {
      const [asset] = await pickPhotos(1, 1200);
      if (!asset) return;
      choose(asset);
      setRemove(false);
    } catch (e) {
      report(e instanceof Error ? e.message : 'Could not open your photo library.');
    }
  }
  async function submit(reload: boolean) {
    if (busy) return;
    report('');
    if (!reload) {
      if (!name.trim()) return report('Enter your display name.');
      if (phone.trim() && !validPhone(phone))
        return report('Enter a phone number with 7 to 15 digits.');
    }
    setBusy(true);
    try {
      if (reload) {
        const latest = await request<Profile>('/users/me');
        updateUser(latest);
        setName(latest.displayName);
        setPhone(latest.phone || '');
        setBio(latest.bio || '');
        choose(undefined);
        setRemove(false);
        setConflict(false);
        return;
      }
      const form = await photoForm(
        'profile',
        {
          displayName: name.trim(),
          phone: phone.trim(),
          bio: bio.trim(),
          version: profile.version,
          removeAvatar: remove,
        },
        photo ? [photo] : [],
      );
      const saved = await request<Profile>('/users/me', 'PUT', form);
      updateUser(saved);
      if (navigation.getCurrentRoute()?.name === 'EditProfile') navigation.goBack();
    } catch (e) {
      if (stale(e)) {
        setConflict(true);
        report(
          'Your profile changed elsewhere. Reload to discard this draft and see the latest details.',
        );
      } else report(accountError(e));
    } finally {
      setBusy(false);
    }
  }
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
