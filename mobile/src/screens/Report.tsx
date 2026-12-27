import { useState } from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Routes } from '../navigation';
import { Button, Field, Page, Gate, s } from '../components/ui';
import { Option } from '../components/PurchaseSummary';
import { useSession } from '../session';
import { accountError, stale } from '../account';
import { request } from '../api';

const reasons = {
  SPAM: 'Spam',
  SCAM: 'Scam',
  HARASSMENT: 'Harassment',
  PROHIBITED_ITEM: 'Prohibited item',
  OTHER: 'Other',
};
export default function Report({ route, navigation }: NativeStackScreenProps<Routes, 'Report'>) {
  const { user } = useSession();
  const { title, ...target } = route.params;
  const [reason, choose] = useState('');
  const [details, write] = useState('');
  const [busy, wait] = useState(false);
  const [error, report] = useState('');
  const [done, finish] = useState(false);
  async function submit() {
    wait(true);
    report('');
    try {
      await request('/reports', 'POST', { ...target, reason, details: details.trim() });
      finish(true);
    } catch (e) {
      report(
        stale(e)
          ? 'This item is unavailable or you already have a pending report.'
          : accountError(e),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <Page back title="Report">
      <Text style={s.heading}>{title}</Text>
      {!user ? (
        <Gate title="Log in to submit a report." />
      ) : done ? (
        <>
          <Text style={s.body}>Report submitted. Track it in Account settings.</Text>
          <Button label="Done" onPress={() => navigation.goBack()} />
        </>
      ) : (
        <>
          <Text style={s.sectionLabel}>Reason for reporting</Text>
          <View style={s.fieldGroup}>
            {Object.entries(reasons)
              .filter(([key]) => key !== 'PROHIBITED_ITEM' || 'listingId' in target)
              .map(([key, label]) => (
                <Option
                  label={label}
                  key={key}
                  selected={reason === key}
                  onPress={() => choose(key)}
                />
              ))}
          </View>
          <Field
            label="What happened?"
            multiline
            maxLength={2000}
            value={details}
            onChangeText={write}
          />
          {!!error && (
            <Text style={s.error} accessibilityRole="alert">
              {error}
            </Text>
          )}
          <Button
            label="Submit report"
            disabled={busy || !reason || !details.trim()}
            onPress={submit}
          />
        </>
      )}
    </Page>
  );
}
