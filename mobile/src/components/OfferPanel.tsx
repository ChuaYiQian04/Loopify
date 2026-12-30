import { useT } from '../i18n';
import { useOffer } from '../hooks/useChat';
import { stamp } from '../format';
import { useState } from 'react';
import { Text, View, ScrollView, StyleSheet } from 'react-native';
import { Tag } from 'lucide-react-native';
import { money } from '../format';
import { accountError } from '../utils/errors';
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
type Props = { thread: Thread; userId: number; cart: () => void };
export function OfferPanel({ thread, userId, cart }: Props) {
  const t = useT();
  const { conversation: c, offer } = thread;
  const [action, select] = useState<Action>();
  const [amount, price] = useState('');
  const [note, write] = useState('');
  const { busy, send, addItem } = useOffer(c.id);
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

    report('');
    try {
      await send({
        action,
        amount: pricing ? Number(amount) : undefined,
        note: note.trim(),
        offerId: offer?.id,
        version: offer?.version,
      });
      select(undefined);
    } catch (e) {
      report(accountError(e));
    }
  }
  async function add() {
    report('');
    try {
      await addItem(c.listingId);
      cart();
    } catch (e) {
      report(accountError(e));
    }
  }
  function option(key: Action) {
    return (
      <Button
        label={t(actions[key])}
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
          {t(actions[action])} · {money(offer?.amount ?? c.price)}
        </Text>
        {pricing && (
          <Field
            label={t('Offer amount (RM)')}
            value={amount}
            onChangeText={price}
            keyboardType="decimal-pad"
          />
        )}
        <Field label={t('Note (optional)')} value={note} maxLength={500} onChangeText={write} />
        {(pricing || action === 'ACCEPT') && (
          <Text style={s.muted}>
            {pricing ? t('Respond within 24 hours. ') : ''}
            {t('An agreed price lasts 24 hours. The item stays available to other buyers.')}
          </Text>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={s.error}>
            {t(error)}
          </Text>
        )}
        <View style={styles.row}>
          <Button
            label={pricing ? t('Send offer') : t('Confirm ') + actions[action].toLowerCase()}
            disabled={busy}
            onPress={submit}
          />
          <Button
            label={t('Cancel')}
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
        {accepted ? t('Agreed price') : mine ? t('Your offer') : t('Their offer')} ·{' '}
        {money(offer.amount)}
      </Text>
      <Text style={s.muted}>
        {t('Expires')} {stamp(offer.expiresAt)}
        {accepted ? t(' · Item not reserved') : ''}
      </Text>
      {accepted ? (
        buyer && c.available && <Button label={t('Add to cart')} disabled={busy} onPress={add} />
      ) : mine ? (
        option('WITHDRAW')
      ) : (
        <View style={styles.row}>
          {option('ACCEPT')}
          {option('COUNTER')}
          {option('REJECT')}
        </View>
      )}
      {!!error && <Text style={s.error}>{t(error)}</Text>}
    </View>
  );
}
