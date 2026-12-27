import { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { navigation } from '../navigation';
import { useSession } from '../session';
import { useLive } from '../live';
import { request, problem } from '../api';
import { stamp } from '../format';
import { Button, s, Page, Gate, State } from '../components/ui';

type Notice = {
  id: number;
  title: string;
  body: string;
  destination: string | null;
  target: number | null;
  createdAt: string;
  readAt: string | null;
};
type Result = { items: Notice[]; more: boolean; unread: number };

export default function Notifications() {
  const { user } = useSession();
  return (
    <Page back title="Notifications">
      {user ? <Centre key={user.id} /> : <Gate title="Log in to view notifications." />}
    </Page>
  );
}
function Centre() {
  const { notifications, refresh } = useLive();
  const [pages, set] = useState<number[]>([]);
  const [data, show] = useState<Result>();
  const [busy, wait] = useState(false);
  const [error, report] = useState('');
  const focused = useIsFocused();
  const before = pages[pages.length - 1];
  useEffect(() => {
    if (!focused) return;
    let active = true;
    request<Result>('/notifications' + (before ? '?before=' + before : ''))
      .then((result) => {
        if (active) {
          show(result);
          report('');
        }
      })
      .catch((e) => {
        if (active) report(problem(e));
      });
    return () => {
      active = false;
    };
  }, [notifications, before, focused]);
  async function read(item?: Notice) {
    if (busy) return;
    wait(true);
    report('');
    try {
      if (!item?.readAt)
        await request(
          item ? '/notifications/' + item.id + '/read' : '/notifications/read-all',
          'POST',
        );
      refresh();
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
    } catch (e) {
      report(problem(e));
    } finally {
      wait(false);
    }
  }
  if (!data) return <State error={error} refresh={refresh} />;
  return (
    <>
      <View style={s.between}>
        <Text style={s.sectionLabel}>{data.unread} unread</Text>
        <Button
          label="Mark all as read"
          kind="plain"
          disabled={!data.unread || busy}
          onPress={() => read()}
        />
      </View>
      {!!error && <Text style={s.error}>{error}</Text>}
      {!data.items.length && <Text style={s.muted}>You’re all caught up.</Text>}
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
        {!!pages.length && (
          <Button
            label="Newer"
            kind="plain"
            onPress={() => {
              show(undefined);
              set(pages.slice(0, -1));
            }}
          />
        )}
        {data.more && (
          <Button
            label="Older"
            kind="plain"
            onPress={() => {
              show(undefined);
              set([...pages, data.items[data.items.length - 1].id]);
            }}
          />
        )}
      </View>
    </>
  );
}
