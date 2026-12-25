import { Platform } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';

export type Upload = { uri: string; type: string };

export async function pickPhotos(limit: number, size: number): Promise<Upload[]> {
  const result = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: limit,
    maxWidth: size,
    maxHeight: size,
    quality: 0.9,
    restrictMimeTypes: ['image/png', 'image/jpeg'],
  });
  if (result.didCancel) return [];
  if (!result.assets?.length)
    throw new Error('Could not open your photos. Check your permissions.');
  if (result.assets.length > limit) throw new Error('Choose up to ' + limit + ' more photos.');
  return result.assets.map(({ uri, type, fileSize }) => {
    const mime = type || uri?.match(/^data:([^;]+)/)?.[1];
    if (!uri || (mime !== 'image/jpeg' && mime !== 'image/png'))
      throw new Error('Choose JPEG or PNG photos.');
    if (
      (fileSize ??
        (uri.startsWith('data:')
          ? Math.floor((uri.split(',')[1].replace(/[=]+$/, '').length * 3) / 4)
          : 0)) >
      5 * 1024 * 1024
    )
      throw new Error('Choose photos up to 5 MB each.');
    return { uri, type: mime };
  });
}

// Spring reads the JSON part separately from the image files.
export async function photoForm(part: 'profile' | 'listing', payload: object, photos: Upload[]) {
  const form = new FormData();
  const json = JSON.stringify(payload);
  const field = part === 'profile' ? 'avatar' : 'photos';
  const type = 'application/json';
  form.append(
    part,
    Platform.OS === 'web' ? new File([json], part + '.json', { type }) : { string: json, type },
  );
  for (const [index, photo] of photos.entries()) {
    const name = field + index + (photo.type === 'image/png' ? '.png' : '.jpg');
    if (Platform.OS === 'web') {
      const blob = await (await fetch(photo.uri)).blob();
      form.append(field, new File([blob], name, { type: photo.type }));
    } else form.append(field, { ...photo, name });
  }
  return form;
}
