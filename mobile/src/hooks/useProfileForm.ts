import { useProfileEditor } from './useAccount';
import { useState } from 'react';
import { pickPhotos, photoForm, type Upload } from '../photos';
import { media } from '../api/client';
import { type Profile } from '../types/user';
import { navigation } from '../navigation';
import { accountError } from '../utils/errors';
import { stale } from '../utils/errors';
import { validPhone } from '../format';

export function useProfileForm(profile: Profile) {
  const update = useProfileEditor();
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
        const latest = await update();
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
      await update(form);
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

  return {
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
  };
}
