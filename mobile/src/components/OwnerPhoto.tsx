import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { ImageOff } from 'lucide-react-native';
import { request } from '../api';
import { s, color } from './ui';
import type { Upload } from '../photos';

type PhotoBlob = Blob & { close?: () => void };

export function OwnerPhoto({ photo, label }: { photo?: string | Upload; label: string }) {
  const [source, set] = useState<{ key: string; url: string }>();
  useEffect(() => {
    if (typeof photo !== 'string') return;
    // Draft and paused listing photos require the owner's session.
    let active = true;
    const reader = new FileReader();
    request<PhotoBlob>('/media/' + encodeURIComponent(photo), 'GET', undefined, 'blob')
      .then((data) => {
        if (!active) {
          data.close?.();
          return;
        }
        reader.onloadend = () => {
          if (active && typeof reader.result === 'string') {
            set({ key: photo, url: reader.result });
          }
          data.close?.();
        };
        reader.readAsDataURL(data);
      })
      .catch(() => {
        if (active) set(undefined);
      });
    return () => {
      active = false;
      if (reader.readyState === reader.LOADING) reader.abort();
    };
  }, [photo]);
  const uri =
    typeof photo === 'string' ? (source?.key === photo ? source.url : undefined) : photo?.uri;
  return uri ? (
    <Image accessibilityLabel={label} source={{ uri }} style={[s.photo, s.cartPhoto]} />
  ) : (
    <View style={[s.photo, s.cartPhoto]}>
      <ImageOff color={color.muted} />
    </View>
  );
}
