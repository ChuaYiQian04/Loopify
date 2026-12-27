import { stamp, requestKey } from '../format';
import { useState, useRef } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { ChevronLeft, Send } from 'lucide-react-native';
import { useSession } from '../session';
import { request, money, problem } from '../api';
import {
  useFeed,
  mergeThread,
  markRead,
  instant,
  verbs,
  type Thread,
  type Activity,
} from '../chat';
import { Button, IconButton, s, color, Gate, Page, State } from '../components/ui';
import { OfferPanel } from '../components/OfferPanel';
import type { Routes } from '../navigation';

const styles = StyleSheet.create({
  body: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
    maxWidth: 680,
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
  },
  bubble: {
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: 17,
    maxWidth: '82%',
    gap: 3,
    marginVertical: 4,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: color.green, borderBottomRightRadius: 4 },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: color.sand,
    borderBottomLeftRadius: 4,
    borderColor: color.sand,
    borderWidth: 1,
  },
  input: { borderRadius: 23, maxHeight: 96, paddingVertical: 10 },
  send: { backgroundColor: color.wash },
});

export default function Conversation({ route }: NativeStackScreenProps<Routes, 'Conversation'>) {
  const { user } = useSession();
  if (!user)
    return (
      <Page back title="Messages">
        <Gate title="Log in to read your messages." />
      </Page>
    );
  return <Chat key={user.id + '-' + route.params.id} id={route.params.id} userId={user.id} />;
}
function Chat({ id, userId }: { id: number; userId: number }) {
  const navigation = useNavigation<NativeStackNavigationProp<Routes, 'Conversation'>>();
  const focused = useIsFocused();
  const path = '/conversations/' + id;
  const { data, error, refresh, set } = useFeed<Thread>(path, mergeThread, markRead);
  const [draft, write] = useState('');
  const [busy, setBusy] = useState(false);
  const [older, loading] = useState(false);
  const [failure, report] = useState('');
  const [confirm, ask] = useState(false);
  const retry = useRef<{ key: string; body: string } | null>(null);
  const list = useRef<FlatList<Activity>>(null);
  if (!data)
    return (
      <Page back title="Messages">
        <State error={error} refresh={refresh} />
      </Page>
    );
  const { conversation: c, offer, events } = data;
  const blocked = c.blockedByMe || c.blockedMe;
  async function earlier() {
    const before = events[0]?.at;
    if (!before || older) return;
    loading(true);
    report('');
    try {
      const page = await request<Thread>(path + '?before=' + encodeURIComponent(before));
      set((prev) =>
        prev && prev.events[0]?.at === before
          ? { ...prev, more: page.more, events: [...page.events, ...prev.events] }
          : prev,
      );
    } catch (e) {
      report(problem(e));
    } finally {
      loading(false);
    }
  }
  async function send() {
    const body = draft.trim();
    if (busy || !body) return;
    if (retry.current?.body !== body) retry.current = { body, key: requestKey() };
    setBusy(true);
    report('');
    try {
      await request(path + '/messages', 'POST', retry.current);
      retry.current = null;
      write('');
      list.current?.scrollToOffset({ offset: 0 });
    } catch (e) {
      report(problem(e));
    } finally {
      setBusy(false);
      refresh();
    }
  }
  async function block() {
    setBusy(true);
    report('');
    try {
      await request(path + '/block', c.blockedByMe ? 'DELETE' : 'PUT');
      ask(false);
    } catch (e) {
      report(problem(e));
    } finally {
      setBusy(false);
      refresh();
    }
  }
  function bubble({ item }: { item: Activity }) {
    const own = item.actor === userId;
    const seen = own && c.seenThrough && instant(item.at) <= instant(c.seenThrough);
    return (
      <View style={[styles.bubble, own ? styles.mine : styles.theirs]}>
        {item.type !== 'MESSAGE' && (
          <Text style={[s.link, own && s.white]}>
            {item.actor === null ? 'Offer' : own ? 'You' : c.name} {verbs[item.type]}{' '}
            {item.amount !== null && money(item.amount)}
          </Text>
        )}
        {!!item.text && (
          <Text selectable style={[s.body, own && s.white]}>
            {item.text}
          </Text>
        )}
        <Text style={[s.muted, own && s.white]}>
          {stamp(item.at)}
          {seen ? ' · Seen' : ''}
        </Text>
      </View>
    );
  }
  return (
    <SafeAreaView
      style={s.screen}
      aria-hidden={!focused}
      importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}
    >
      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={s.row}>
          <IconButton icon={ChevronLeft} label="Back" onPress={() => navigation.goBack()} />
          <View style={s.grow}>
            <Text style={s.strong} numberOfLines={1}>
              {c.name}
            </Text>
            <Text style={s.muted} numberOfLines={1}>
              {c.title}
            </Text>
            <Text style={s.link}>
              {money(c.price)}
              {!c.available ? ' · Unavailable' : ''}
            </Text>
          </View>
          <Button
            label={c.blockedByMe ? 'Unblock' : 'Block'}
            kind="plain"
            disabled={busy}
            onPress={() => ask(true)}
          />
        </View>
        {confirm && (
          <View style={s.group}>
            <Text style={s.body}>
              {c.blockedByMe
                ? 'Allow messages and offers again?'
                : 'Block messages and offers from this member?'}
            </Text>
            <View style={s.row}>
              <Button
                kind="danger"
                label={c.blockedByMe ? 'Confirm unblock' : 'Confirm block'}
                disabled={busy}
                onPress={block}
              />
              <Button label="Cancel" kind="plain" disabled={busy} onPress={() => ask(false)} />
            </View>
          </View>
        )}
        <View style={s.line} />
        <FlatList
          ref={list}
          style={s.grow}
          inverted
          data={[...events].reverse()}
          keyExtractor={(item) => item.type + '-' + item.id}
          renderItem={bubble}
          ListEmptyComponent={<Text style={s.muted}>Ask about this item or make an offer.</Text>}
          ListFooterComponent={
            data.more ? (
              <Button label="Earlier messages" kind="plain" disabled={older} onPress={earlier} />
            ) : undefined
          }
        />
        {!!(failure || error) && (
          <Text style={s.error} accessibilityRole="alert">
            {failure || error}
          </Text>
        )}
        {blocked ? (
          <Text style={s.muted}>
            {c.blockedByMe ? 'You blocked this member.' : 'Messaging is unavailable.'}
          </Text>
        ) : (
          <>
            <OfferPanel
              key={offer ? offer.id + '-' + offer.version : 'new'}
              thread={data}
              userId={userId}
              refresh={refresh}
              cart={() => {
                if (navigation.isFocused()) navigation.popTo('Tabs', { screen: 'Cart' });
              }}
            />
            <View style={s.row}>
              <TextInput
                accessibilityLabel="Message"
                value={draft}
                onChangeText={write}
                maxLength={5000}
                multiline
                editable={!busy}
                placeholder="Write a message"
                placeholderTextColor={color.muted}
                style={[s.field, s.grow, styles.input]}
              />
              <View style={[s.icon, styles.send]}>
                <IconButton
                  label="Send message"
                  icon={Send}
                  disabled={busy || !draft.trim()}
                  onPress={send}
                />
              </View>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
