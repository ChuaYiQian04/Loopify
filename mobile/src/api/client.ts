import type { Login } from '../types/user';
import { create, isAxiosError } from 'axios';
import { readToken, writeToken } from '../storage';
export const base = (
  process.env.LOOPIFY_API_URL || (__DEV__ ? 'http://localhost:8082/api' : '')
).replace(/\/+$/, '');
export const http = create({ baseURL: base, timeout: 12000 });
http.interceptors.request.use((config) => {
  if (!base || (!__DEV__ && !base.startsWith('https://')))
    throw new Error('Configure an HTTPS API URL.');
  return config;
});
export const media = (key?: string | null, kind = 'media') =>
  key ? base + '/' + kind + '/' + key.split('/').map(encodeURIComponent).join('/') : undefined;
let expiresAt = 0;
type Tokens = { expiresIn: number; accessToken: string; refreshToken: string };
let tokens: Tokens | undefined;
let epoch = 0;
let onExpired = () => {};

const key = 'loopify.refresh.' + base.replace(/[^a-zA-Z0-9._-]/g, '_');

// Serialize rotation and sign-out. The server invalidates a refresh token after one use.
let queue = Promise.resolve();
function exclusive<T>(work: () => Promise<T>) {
  const next = queue.then(work);
  queue = next.then(
    () => {},
    () => {},
  );
  return next;
}
async function save(value?: Tokens) {
  if (!value) tokens = undefined;
  await writeToken(key, value?.refreshToken);
  tokens = value;
  expiresAt = value ? Date.now() + value.expiresIn * 1000 : 0;
}
async function renew(refreshToken: string) {
  try {
    await save((await http.post<Tokens>('/auth/refresh', { refreshToken })).data);
  } catch (e) {
    if (isAxiosError(e) && [400, 401, 403].includes(e.response?.status ?? 0)) {
      epoch++;
      onExpired();
      await save();
      return false;
    }
    throw e;
  }
  return true;
}
export function socketSession() {
  return exclusive(async () => {
    if (!tokens) return;
    if (expiresAt < Date.now() + 10000 && !(await renew(tokens.refreshToken))) return;
    return { authorization: 'Bearer ' + tokens.accessToken, expiresAt };
  });
}
export function restore(expired: () => void) {
  onExpired = expired;
  return exclusive(async () => {
    if (tokens) return true;
    const refresh = await readToken(key);
    return refresh ? renew(refresh) : false;
  });
}
export function logout() {
  return exclusive(async () => {
    epoch++;
    const refreshToken = tokens?.refreshToken || (await readToken(key));
    await save();
    if (refreshToken) await http.post('/auth/logout', { refreshToken });
  });
}
export function login(input: Login) {
  return exclusive(async () => {
    const result = await http.post<Tokens>(
      'credential' in input ? '/auth/google' : '/auth/login',
      input,
    );
    epoch++;
    await save(result.data);
  });
}
export async function request<T>(
  url: string,
  method = 'GET',
  data?: unknown,
  responseType?: 'blob',
): Promise<T> {
  const session = epoch;
  const send = async (access?: string) =>
    (
      await http.request<T>({
        url,
        method,
        responseType,
        data,
        headers: {
          ...(access ? { Authorization: 'Bearer ' + access } : {}),
          ...(data instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {}),
        },
      })
    ).data;
  const current = tokens;
  try {
    return await send(current?.accessToken);
  } catch (e) {
    if (!current || !isAxiosError(e) || e.response?.status !== 401) throw e;
    const access = await exclusive(async () => {
      if (session !== epoch) throw e;
      if (tokens === current && !(await renew(current.refreshToken))) throw e;
      return tokens?.accessToken;
    });
    if (!access || session !== epoch) throw e;
    return send(access);
  }
}
