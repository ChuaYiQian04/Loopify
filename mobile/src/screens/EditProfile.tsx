import { useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import { launchImageLibrary, type Asset } from 'react-native-image-picker';
import { UserRound } from 'lucide-react-native';
import { media, request, type Profile } from '../api';
import { useSession } from '../session';
import { Button, Page, Field, Gate, color, s } from '../components/ui';
import { navigation } from '../navigation';
import { accountError, stale, validPhone } from '../account';

export default function EditProfile() {
  const { user } = useSession();
  return (
    <Page back>
      <Text style={s.title}>Edit profile</Text>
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
  const [photo, choose] = useState<Asset>();
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState('');
  const [conflict, setConflict] = useState(false);
  const uri = photo?.uri || (!remove && media(profile.avatar, 'avatars'));
  async function pick() {
    report('');
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.9,
        restrictMimeTypes: ['image/png', 'image/jpeg'],
      });
      if (result.didCancel) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) return report('Could not open this photo. Check your photo permissions.');
      const type = asset.type || asset.uri.match(/^data:([^;]+)/)?.[1];
      if (type !== 'image/jpeg' && type !== 'image/png')
        return report('Select a JPEG or PNG photo.');
      if ((asset.fileSize || 0) > 5 * 1024 * 1024)
        return report('Choose a photo smaller than 5 MB.');
      choose({ ...asset, type });
      setRemove(false);
    } catch {
      report('Could not open your photo library.');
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
      const form = new FormData();
      const json = JSON.stringify({
        displayName: name.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        version: profile.version,
        removeAvatar: remove,
      });
      // Spring requires the profile part to carry an application/json content type.
      if (Platform.OS === 'web') {
        form.append('profile', new File([json], 'profile.json', { type: 'application/json' }));
        if (photo?.uri)
          form.append(
            'avatar',
            new File(
              [await (await fetch(photo.uri)).blob()],
              'profile.' + (photo.type === 'image/png' ? 'png' : 'jpg'),
              { type: photo.type },
            ),
          );
      } else {
        form.append('profile', { string: json, type: 'application/json' });
        if (photo?.uri)
          form.append('avatar', {
            uri: photo.uri,
            type: photo.type,
            name: photo.type === 'image/png' ? 'profile.png' : 'profile.jpg',
          });
      }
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
      <View style={s.row}>
        {uri ? (
          <Image accessibilityLabel="Profile photo" source={{ uri }} style={s.avatar} />
        ) : (
          <View style={[s.avatar, s.center]}>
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
