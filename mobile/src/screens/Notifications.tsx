import { useT } from '../i18n';
import { useNotifications } from '../hooks/useNotifications';
import type { Notice } from '../types/notification';
import { View, Text, Pressable } from 'react-native';
import { navigation } from '../navigation';
import { useSession } from '../session';
import { stamp } from '../format';
import { Button, s, Page, Gate, State } from '../components/ui';

export default function Notifications() {
  const t = useT();
  const { user } = useSession();
  return (
    <Page back title={t('Notifications')}>
      {user ? <Centre key={user.id} /> : <Gate title={t('Log in to view notifications.')} />}
    </Page>
  );
}
function Centre() {
  const t = useT();
  const { data, error, busy, refresh, hasNewer, newer, older, read: mark } = useNotifications();
  function read(item?: Notice) {
    mark(item, () => {
      if (!item) return;
      const { destination, target } = item;
      if (destination === 'CHAT' && target) navigation.navigate('Conversation', { id: target });
      if (destination === 'REPORTS') navigation.navigate('Settings');
      if (destination === 'LISTINGS') navigation.navigate('MyListings');
      if (destination === 'SALES' || destination === 'PURCHASES')
        navigation.navigate('Orders', {
          placed: target ? [target] : [],
          sales: destination === 'SALES',
        });
    });
  }
  if (!data) return <State error={error} refresh={refresh} />;
  return (
    <>
      <View style={s.between}>
        <Text style={s.sectionLabel}>
          {data.unread} {t('unread')}
        </Text>
        <Button
          label={t('Mark all as read')}
          kind="plain"
          disabled={!data.unread || busy}
          onPress={() => read()}
        />
      </View>
      {!!error && <Text style={s.error}>{t(error)}</Text>}
      {!data.items.length && <Text style={s.muted}>{t('You’re all caught up.')}</Text>}
      {data.items.map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          disabled={busy}
          onPress={() => read(item)}
          style={({ pressed }) => [s.ruleRow, s.fieldGroup, pressed && s.pressed]}
        >
          <Text style={item.readAt ? s.strong : s.link}>
            {!item.readAt ? '●  ' : ''}
            {item.title}
          </Text>
          <Text style={s.body}>{item.body}</Text>
          <Text style={s.muted}>{stamp(item.createdAt)}</Text>
        </Pressable>
      ))}
      <View style={s.between}>
        {hasNewer && <Button label={t('Newer')} kind="plain" onPress={newer} />}
        {data.more && <Button label={t('Older')} kind="plain" onPress={older} />}
      </View>
    </>
  );
}
