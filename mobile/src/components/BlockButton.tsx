import { useBlockUser, useBlockStatus } from '../hooks/useBlockUser';
import type { BlockTarget } from '../services/userService';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ban, LockOpen } from 'lucide-react-native';

import { Button, color, s } from './ui';

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(25,46,37,0.45)',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: color.paper,
    borderRadius: 20,
    overflow: 'hidden',
    flexShrink: 1,
  },
  body: { padding: 20, gap: 16 },
});

type Props = {
  target: BlockTarget;
  name: string;
  blocked: boolean;

  chat?: boolean;
  disabled?: boolean;
};
export function BlockButton({ target, name, blocked, chat, disabled }: Props) {
  const [open, show] = useState(false);
  const { busy, error, confirm, reset } = useBlockUser(target, blocked);
  const action = blocked ? 'Unblock' : 'Block';
  function cancel() {
    if (!busy) {
      show(false);
      reset();
    }
  }
  return (
    <>
      <Button
        label={chat ? action : action + ' user'}
        icon={chat ? undefined : blocked ? LockOpen : Ban}
        kind="plain"
        disabled={busy || disabled}
        onPress={() => show(true)}
      />
      {open && (
        <Modal visible transparent animationType="fade" onRequestClose={cancel}>
          <View style={styles.backdrop}>
            <View style={styles.dialog} accessibilityViewIsModal>
              <ScrollView contentContainerStyle={styles.body}>
                <Text accessibilityRole="header" style={s.heading}>
                  {action} {name}?
                </Text>
                <Text style={s.body}>
                  {blocked
                    ? 'You can message, make offers and buy from each other again if they haven’t blocked you.'
                    : 'Neither of you will be able to message, make offers or buy from each other. Existing orders and chat history will remain.'}
                </Text>
                {!!error && (
                  <Text accessibilityRole="alert" style={s.error}>
                    {error}
                  </Text>
                )}
                <Button
                  label={'Confirm ' + action.toLowerCase()}
                  disabled={busy}
                  kind={blocked ? 'primary' : 'danger'}
                  onPress={() => confirm(() => show(false))}
                />
                <Button label="Cancel" kind="plain" disabled={busy} onPress={cancel} />
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

export function ProfileBlock({ id, name }: { id: number; name: string }) {
  const { data, error, refresh } = useBlockStatus(id);
  if (error) return <Button kind="plain" label="Retry block status" onPress={refresh} />;
  if (data === undefined) return <Text style={s.muted}>Checking block status…</Text>;
  return <BlockButton key={String(data)} name={name} target={{ userId: id }} blocked={data} />;
}
