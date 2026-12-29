import { useState } from 'react';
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
