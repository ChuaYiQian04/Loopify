import { useT } from '../i18n';
import { useInventory, useRemoveListing } from '../hooks/useMarketplace';
import { useState } from 'react';
import { Text, View, RefreshControl } from 'react-native';
import { Plus, Pencil, Trash2 } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { money } from '../format';
import { problem } from '../utils/errors';
import { useSession } from '../session';
import { Button, Gate, IconButton, Page, s, State } from '../components/ui';
import { OwnerPhoto } from '../components/OwnerPhoto';
import { statuses, type OwnedListing } from '../selling';
import ListingEditor from './ListingEditor';

export default function MyListings({ route }: NativeStackScreenProps<Routes, 'MyListings'>) {
  const t = useT();
  const { user } = useSession();
  return user ? (
    <Inventory key={user.id} create={route.params?.create} />
  ) : (
    <Page back>
      <Gate title={t('Log in to sell an item.')} />
    </Page>
  );
}

function Inventory({ create }: { create?: boolean }) {
  const t = useT();
  const [editor, edit] = useState<OwnedListing | 'new' | undefined>(create ? 'new' : undefined);
  const { data, error, refresh, loading } = useInventory(!editor);
  const removeListing = useRemoveListing();
  const [confirm, ask] = useState<number>();
  const { busy } = removeListing;
  const [message, notify] = useState('');
  const [failure, report] = useState('');
  function open(item?: OwnedListing | 'new', notice = '') {
    edit(item);
    ask(undefined);
    report('');
    notify(notice);
  }
  async function remove(item: OwnedListing) {
    if (busy) return;

    try {
      await removeListing.run(item);
      open(undefined, 'Listing deleted.');
    } catch (e) {
      ask(undefined);
      notify('');
      report(problem(e));
    }
  }
  if (editor)
    return (
      <ListingEditor
        item={editor === 'new' ? undefined : editor}
        done={(notice) => open(undefined, notice)}
      />
    );
  return (
    <Page
      back
      title={t('My listings')}
      action={
        <Button compact label={t('Sell')} icon={Plus} disabled={busy} onPress={() => open('new')} />
      }
      refreshControl={
        <RefreshControl
          refreshing={!!data && loading}
          onRefresh={() => {
            open();
            refresh();
          }}
        />
      }
    >
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={s.link}>
          {t(message)}
        </Text>
      )}
      {!!failure && (
        <Text accessibilityRole="alert" style={s.error}>
          {t(failure)}
        </Text>
      )}
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : !data.length ? (
        <Text style={s.muted}>{t('Your drafts and published listings will appear here.')}</Text>
      ) : (
        data.map((item) => {
          const locked = item.status === 'SOLD' || item.status === 'RESERVED';
          return (
            <View key={item.id} style={s.section}>
              <View style={s.row}>
                <OwnerPhoto photo={item.images[0]} label={item.title} />
                <View style={[s.grow, s.fieldGroup]}>
                  <Text style={s.status}>
                    {t(statuses[item.status])}
                    {item.hidden ? t(' · Hidden') : ''}
                  </Text>
                  <Text style={s.heading} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={s.link}>
                    {money(item.price)} · {item.city}
                  </Text>
                </View>
              </View>
              {!locked &&
                (confirm === item.id ? (
                  <View style={s.group}>
                    <Text style={s.body}>{t('Delete this listing and its photos?')}</Text>
                    <Button
                      kind="danger"
                      label={t('Confirm deletion')}
                      disabled={busy || loading}
                      onPress={() => remove(item)}
                    />
                    <Button
                      kind="plain"
                      label={t('Cancel')}
                      disabled={busy}
                      onPress={() => ask(undefined)}
                    />
                  </View>
                ) : (
                  <View style={s.row}>
                    <View style={s.grow}>
                      <Button
                        label={t('Edit listing')}
                        kind="secondary"
                        icon={Pencil}
                        disabled={busy || loading}
                        onPress={() => open(item)}
                      />
                    </View>
                    <IconButton
                      label={t('Delete ') + item.title}
                      icon={Trash2}
                      disabled={busy || loading}
                      onPress={() => ask(item.id)}
                    />
                  </View>
                ))}
            </View>
          );
        })
      )}
    </Page>
  );
}
