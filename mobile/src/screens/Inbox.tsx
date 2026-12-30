import { useT } from '../i18n';
import { useInbox } from '../hooks/useChat';
import { stamp } from '../format';
import { Pressable, Text, View, Image } from 'react-native';
import { MessageCircle } from 'lucide-react-native';
import { navigation } from '../navigation';
import { useSession } from '../session';
import { media } from '../api/client';

import { Page, s, State, Empty, Gate, color } from '../components/ui';

export default function Inbox() {
  const t = useT();
  const { user } = useSession();
  return (
    <Page back title={t('Messages')}>
      {user ? <Rows key={user.id} /> : <Gate title={t('Log in to see your conversations.')} />}
    </Page>
  );
}
function Rows() {
  const t = useT();
  const { data, error, refresh } = useInbox();
  if (!data) return <State error={error} refresh={refresh} />;
  return (
    <>
      {!!error && <Text style={s.error}>{t(error)}</Text>}
      {!data.length && (
        <Empty
          icon={MessageCircle}
          title={t('Open a listing and tap Message seller to start a conversation.')}
        />
      )}
      {data.map((c) => (
        <Pressable
          key={c.id}
          accessibilityRole="button"
          accessibilityLabel={t('Chat about ') + c.title + t(' with ') + c.name}
          onPress={() => navigation.navigate('Conversation', { id: c.id })}
          style={({ pressed }) => [s.group, pressed && s.pressed]}
        >
          <View style={s.row}>
            {c.avatar ? (
              <Image style={s.avatar} source={{ uri: media(c.avatar, 'avatars') }} />
            ) : (
              <View style={[s.icon, s.secondary]}>
                <MessageCircle size={22} color={color.green} />
              </View>
            )}
            <View style={[s.grow, s.fieldGroup]}>
              <View style={s.between}>
                <Text style={[s.strong, s.grow]} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={s.muted}>{stamp(c.updatedAt)}</Text>
              </View>
              <Text style={s.link} numberOfLines={1}>
                {c.title}
              </Text>
              <View style={s.row}>
                <Text style={[s.grow, c.unread ? s.strong : s.muted]} numberOfLines={1}>
                  {c.preview || t('Start a conversation')}
                </Text>
                {!!c.unread && (
                  <Text style={s.status}>
                    {c.unread} {t('unread')}
                  </Text>
                )}
              </View>
            </View>
          </View>
          <View style={s.line} />
        </Pressable>
      ))}
    </>
  );
}
