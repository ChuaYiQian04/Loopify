import { useOwnerPhoto } from '../hooks/useMarketplace';
import { Image, View } from 'react-native';
import { ImageOff } from 'lucide-react-native';

import { s, color } from './ui';
import type { Upload } from '../photos';

export function OwnerPhoto({ photo, label }: { photo?: string | Upload; label: string }) {
  const { data } = useOwnerPhoto(typeof photo === 'string' ? photo : undefined);
  const uri = typeof photo === 'string' ? data : photo?.uri;
  return uri ? (
    <Image accessibilityLabel={label} source={{ uri }} style={[s.photo, s.cartPhoto]} />
  ) : (
    <View style={[s.photo, s.cartPhoto]}>
      <ImageOff color={color.muted} />
    </View>
  );
}
