import type { useNewPassword } from '../hooks/useNewPassword';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { Field, IconButton, s } from './ui';

export function PasswordField({
  label,
  value,
  onChangeText,
  current = false,
  submit,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  current?: boolean;
  submit?: () => void;
}) {
  const [visible, show] = useState(false);
  return (
    <Field
      label={label}
      value={value}
      onChangeText={onChangeText}
      autoComplete={current ? 'current-password' : 'new-password'}
      autoCapitalize="none"
      autoCorrect={false}
      secureTextEntry={!visible}
      onSubmitEditing={submit}
      trailing={
        <IconButton
          label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
          icon={visible ? Eye : EyeOff}
          onPress={() => show(!visible)}
        />
      }
    />
  );
}
export function PasswordFields({
  values,
  label = 'New password',
  submit,
}: {
  values: ReturnType<typeof useNewPassword>;
  label?: string;
  submit?: () => void;
}) {
  return (
    <View style={s.group}>
      <View style={s.fieldGroup}>
        <PasswordField label={label} value={values.password} onChangeText={values.change} />
        <Text style={s.muted}>At least 12 characters, up to 72 bytes.</Text>
      </View>
      <PasswordField
        label="Confirm password"
        value={values.repeat}
        onChangeText={values.confirm}
        submit={submit}
      />
    </View>
  );
}
