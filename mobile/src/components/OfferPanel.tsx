import { stamp } from '../format';
import { useState } from 'react';
import { Text, View, ScrollView, StyleSheet } from 'react-native';
import { Tag } from 'lucide-react-native';
import { request, money } from '../api';
import { accountError } from '../account';
import { type Thread } from '../chat';
import { validAmount } from '../selling';
import { Button, Field, s } from './ui';

const actions = {
  PROPOSE: 'Make offer',
  COUNTER: 'Counter',
  ACCEPT: 'Accept',
  REJECT: 'Reject',
  WITHDRAW: 'Withdraw',
};
type Action = keyof typeof actions;
const styles = StyleSheet.create({
  panel: { maxHeight: '65%' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
});
type Props = { thread: Thread; userId: number; refresh: () => void; cart: () => void };
export function OfferPanel({ thread, userId, refresh, cart }: Props) {
  const { conversation: c, offer } = thread;
  const [action, select] = useState<Action>();
  const [amount, price] = useState('');
  const [note, write] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, report] = useState('');
  const pricing = action === 'PROPOSE' || action === 'COUNTER';
  const mine = offer?.proposer === userId;
  const accepted = offer?.status === 'ACCEPTED';
  const buyer = c.buyerId === userId;
  if (!offer && (!buyer || !c.available)) return null;

  async function submit() {
    if (busy || !action) return;
    if (pricing && (!validAmount(amount) || Number(amount) <= 0))
      return report('Enter a positive amount with up to two decimal places.');
    setBusy(true);
    report('');
    try {
      await request('/conversations/' + c.id + '/offers', 'POST', {
        action,
        amount: pricing ? Number(amount) : undefined,
        note: note.trim(),
        offerId: offer?.id,
        version: offer?.version,
      });
      select(undefined);
    } catch (e) {
      report(accountError(e));
    } finally {
      setBusy(false);
      refresh();
    }
  }
  async function add() {
    setBusy(true);
    report('');
    try {
      await request('/cart/' + c.listingId, 'PUT');
      cart();
    } catch (e) {
      report(accountError(e));
      refresh();
    } finally {
      setBusy(false);
    }
  }
  function option(key: Action) {
    return (
      <Button
        label={actions[key]}
        kind={key === 'ACCEPT' ? 'primary' : key === 'REJECT' ? 'plain' : 'secondary'}
        icon={key === 'PROPOSE' ? Tag : undefined}
        disabled={!c.available && (key === 'COUNTER' || key === 'ACCEPT')}
        onPress={() => {
          report('');
          price('');
          write('');
          select(key);
        }}
      />
    );
  }
  if (action)
    return (
      <ScrollView
        style={styles.panel}
        contentContainerStyle={s.section}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.strong}>
          {actions[action]} · {money(offer?.amount ?? c.price)}
        </Text>
        {pricing && (
          <Field
            label="Offer amount (RM)"
            value={amount}
            onChangeText={price}
            keyboardType="decimal-pad"
          />
        )}
        <Field label="Note (optional)" value={note} maxLength={500} onChangeText={write} />
        {(pricing || action === 'ACCEPT') && (
          <Text style={s.muted}>
            {pricing ? 'Respond within 24 hours. ' : ''}An agreed price lasts 24 hours. The item
            stays available to other buyers.
          </Text>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
        )}
        <View style={styles.row}>
          <Button
            label={pricing ? 'Send offer' : 'Confirm ' + actions[action].toLowerCase()}
            disabled={busy}
            onPress={submit}
          />
          <Button
            label="Cancel"
            kind="plain"
            disabled={busy}
            onPress={() => {
              select(undefined);
              report('');
            }}
          />
        </View>
      </ScrollView>
    );
  if (!offer) return option('PROPOSE');
  return (
    <View style={s.fieldGroup}>
      <Text style={s.strong}>
        {accepted ? 'Agreed price' : mine ? 'Your offer' : 'Their offer'} · {money(offer.amount)}
      </Text>
      <Text style={s.muted}>
        Expires {stamp(offer.expiresAt)}
        {accepted ? ' · Item not reserved' : ''}
      </Text>
      {accepted ? (
        buyer && c.available && <Button label="Add to cart" disabled={busy} onPress={add} />
      ) : mine ? (
        option('WITHDRAW')
      ) : (
        <View style={styles.row}>
          {option('ACCEPT')}
          {option('COUNTER')}
          {option('REJECT')}
        </View>
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}
