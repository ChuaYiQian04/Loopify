import { useT } from '../i18n';
import { useConversation } from '../hooks/useChat';
import { BlockButton } from '../components/BlockButton';
import { stamp } from '../format';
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
import { money } from '../format';
import { instant, verbs, type Activity } from '../chat';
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
  const t = useT();
  const { user } = useSession();
  if (!user)
    return (
      <Page back title={t('Messages')}>
        <Gate title={t('Log in to read your messages.')} />
      </Page>
    );
  return <Chat key={user.id + '-' + route.params.id} id={route.params.id} userId={user.id} />;
}
function Chat({ id, userId }: { id: number; userId: number }) {
  const t = useT();
  const navigation = useNavigation<NativeStackNavigationProp<Routes, 'Conversation'>>();
  const focused = useIsFocused();
  const {
    data,
    error,
    refresh,
    busy,
    older,
    earlier,
    failure,
    send: sendMessage,
  } = useConversation(id, userId);
  const [draft, write] = useState('');
  const list = useRef<FlatList<Activity>>(null);
  if (!data)
    return (
      <Page back title={t('Messages')}>
        <State error={error} refresh={refresh} />
      </Page>
    );
  const { conversation: c, offer, events } = data;
  const blocked = c.blockedByMe || c.blockedMe;
  function send() {
    sendMessage(draft, () => {
      write('');
      list.current?.scrollToOffset({ offset: 0 });
    });
  }
  function bubble({ item }: { item: Activity }) {
    const own = item.actor === userId;
    const seen = own && c.seenThrough && instant(item.at) <= instant(c.seenThrough);
    return (
      <View style={[styles.bubble, own ? styles.mine : styles.theirs]}>
        {item.type !== 'MESSAGE' && (
          <Text style={[s.link, own && s.white]}>
            {item.actor === null ? t('Offer') : own ? t('You') : c.name} {t(verbs[item.type])}{' '}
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
          {seen ? t(' · Seen') : ''}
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
          <IconButton icon={ChevronLeft} label={t('Back')} onPress={() => navigation.goBack()} />
          <View style={s.grow}>
            <Text style={s.strong} numberOfLines={1}>
              {c.name}
            </Text>
            <Text style={s.muted} numberOfLines={1}>
              {c.title}
            </Text>
            <Text style={s.link}>
              {money(c.price)}
              {!c.available ? t(' · Unavailable') : ''}
            </Text>
          </View>
          <BlockButton
            key={String(c.blockedByMe)}
            chat
            target={{ conversationId: id }}
            name={c.name}
            blocked={c.blockedByMe}
            disabled={busy}
          />
        </View>
        <View style={s.line} />
        <FlatList
          ref={list}
          style={s.grow}
          inverted
          data={[...events].reverse()}
          keyExtractor={(item) => item.type + '-' + item.id}
          renderItem={bubble}
          ListEmptyComponent={
            <Text style={s.muted}>{t('Ask about this item or make an offer.')}</Text>
          }
          ListFooterComponent={
            data.more ? (
              <Button
                label={t('Earlier messages')}
                kind="plain"
                disabled={older}
                onPress={earlier}
              />
            ) : undefined
          }
        />
        {!!(failure || error) && (
          <Text style={s.error} accessibilityRole="alert">
            {t(failure || error || '')}
          </Text>
        )}
        {blocked ? (
          <Text style={s.muted}>
            {c.blockedByMe ? t('You blocked this member.') : t('Messaging is unavailable.')}
          </Text>
        ) : (
          <>
            <OfferPanel
              key={offer ? offer.id + '-' + offer.version : 'new'}
              thread={data}
              userId={userId}
              cart={() => {
                if (navigation.isFocused()) navigation.popTo('Tabs', { screen: 'Cart' });
              }}
            />
            <View style={s.row}>
              <TextInput
                accessibilityLabel={t('Message')}
                value={draft}
                onChangeText={write}
                maxLength={5000}
                multiline
                editable={!busy}
                placeholder={t('Write a message')}
                placeholderTextColor={color.muted}
                style={[s.field, s.grow, styles.input]}
              />
              <View style={[s.icon, styles.send]}>
                <IconButton
                  label={t('Send message')}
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
