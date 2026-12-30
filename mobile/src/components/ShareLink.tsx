import { useT } from '../i18n';
import { useState, type ReactNode } from 'react';
import { Share, Text, View } from 'react-native';
import { Share2 } from 'lucide-react-native';
import { base } from '../api/client';
import { IconButton, s } from './ui';

const website = (
  process.env.LOOPIFY_WEB_ORIGIN || base.replace(/:8082\/api$/, ':5173').replace(/\/api$/, '')
).replace(/\/+$/, '');
export function ShareLink({
  kind,
  id,
  title,
  children,
}: {
  children: ReactNode;
  kind: 'listing' | 'seller';
  id: number;
  title: string;
}) {
  const t = useT();
  const [fallback, show] = useState(false);
  const url = website + '/?' + kind + '=' + id;
  async function share() {
    if (fallback) return show(false);
    try {
      await Share.share({ title, message: title + '\n' + url });
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) show(true);
    }
  }
  return (
    <View>
      <View style={s.between}>
        {children}

        <IconButton
          icon={Share2}
          label={
            fallback
              ? t('Hide link')
              : kind === 'listing'
              ? t('Share listing')
              : t('Share seller profile')
          }
          onPress={share}
        />
      </View>
      {fallback && (
        <Text style={s.link} selectable>
          {url}
        </Text>
      )}
    </View>
  );
}
