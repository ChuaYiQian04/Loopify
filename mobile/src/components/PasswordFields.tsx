import { useState } from 'react';
import { Text, View } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { Field, IconButton, s } from './ui';

export function useNewPassword() {
  const [password, change] = useState('');
  const [repeat, confirm] = useState('');
  function clear() {
    change('');
    confirm('');
  }
  function validate() {
    if (!password.trim() || password.length < 12) return 'Use at least 12 characters.';
    let bytes = 0;
    for (const character of password) {
      const point = character.codePointAt(0)!;
      bytes += point < 128 ? 1 : point < 2048 ? 2 : point < 65536 ? 3 : 4;
    }
    if (bytes > 72) return 'Use at most 72 UTF-8 bytes.';
    if (password !== repeat) return 'Passwords do not match.';
  }
  return { password, change, repeat, confirm, clear, validate };
}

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
