import { useState } from 'react';
import { Text, View, RefreshControl } from 'react-native';
import { Plus, Pencil, Trash2 } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { money, request, problem } from '../api';
import { useSession, useResource } from '../session';
import { Button, Gate, IconButton, Page, s, State } from '../components/ui';
import { OwnerPhoto } from '../components/OwnerPhoto';
import { statuses, type OwnedListing } from '../selling';
import ListingEditor from './ListingEditor';

export default function MyListings({ route }: NativeStackScreenProps<Routes, 'MyListings'>) {
  const { user } = useSession();
  return user ? (
    <Inventory key={user.id} create={route.params?.create} />
  ) : (
    <Page back>
      <Gate title="Log in to sell an item." />
    </Page>
  );
}

function Inventory({ create }: { create?: boolean }) {
  const [editor, edit] = useState<OwnedListing | 'new' | undefined>(create ? 'new' : undefined);
  const { data, error, refresh, loading } = useResource<OwnedListing[]>(
    editor ? null : '/users/me/listings',
  );
  const [confirm, ask] = useState<number>();
  const [busy, setBusy] = useState(false);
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
    setBusy(true);
    try {
      await request('/listings/' + item.id + '?version=' + item.version, 'DELETE');
      open(undefined, 'Listing deleted.');
    } catch (e) {
      ask(undefined);
      notify('');
      report(problem(e));
    } finally {
      setBusy(false);
      refresh();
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
      <View style={s.between}>
        <Text style={[s.title, s.grow]}>My listings</Text>
        <Button label="Sell" icon={Plus} disabled={busy} onPress={() => open('new')} />
      </View>
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={s.link}>
          {message}
        </Text>
      )}
      {!!failure && (
        <Text accessibilityRole="alert" style={s.error}>
          {failure}
        </Text>
      )}
      {!data ? (
        <State error={error} refresh={refresh} />
      ) : !data.length ? (
        <Text style={s.muted}>Your drafts and published listings will appear here.</Text>
      ) : (
        data.map((item) => {
          const locked = item.status === 'SOLD' || item.status === 'RESERVED';
          return (
            <View key={item.id} style={s.group}>
              <View style={s.line} />
              <View style={s.row}>
                <OwnerPhoto photo={item.images[0]} label={item.title} />
                <View style={[s.grow, s.fieldGroup]}>
                  <Text style={s.link}>
                    {statuses[item.status]}
                    {item.hidden ? ' · Hidden' : ''}
                  </Text>
                  <Text style={s.strong} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={s.muted}>
                    {money(item.price)} · {item.city}
                  </Text>
                </View>
              </View>
              {!locked &&
                (confirm === item.id ? (
                  <View style={s.group}>
                    <Text style={s.body}>Delete this listing and its photos?</Text>
                    <Button
                      kind="danger"
                      label="Confirm deletion"
                      disabled={busy || loading}
                      onPress={() => remove(item)}
                    />
                    <Button
                      kind="plain"
                      label="Cancel"
                      disabled={busy}
                      onPress={() => ask(undefined)}
                    />
                  </View>
                ) : (
                  <View style={s.row}>
                    <View style={s.grow}>
                      <Button
                        label="Edit listing"
                        kind="secondary"
                        icon={Pencil}
                        disabled={busy || loading}
                        onPress={() => open(item)}
                      />
                    </View>
                    <IconButton
                      label={'Delete ' + item.title}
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
