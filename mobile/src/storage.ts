import {
  getGenericPassword,
  setGenericPassword,
  resetGenericPassword,
} from 'react-native-keychain';
export async function readToken(service: string) {
  const value = await getGenericPassword({ service });
  return value ? value.password : undefined;
}
export async function writeToken(service: string, value?: string) {
  if (value) {
    if (!(await setGenericPassword('refresh', value, { service })))
      throw new Error('Could not save login');
  } else await resetGenericPassword({ service });
}
