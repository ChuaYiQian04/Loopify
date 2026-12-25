import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { Client } from '@stomp/stompjs';
import { base, request, socketSession } from './api';

const Live = createContext({ inbox: 0, notifications: 0, unread: 0, refresh: () => {} });
export const useLive = () => useContext(Live);

export function LiveProvider({ userId, children }: { userId?: number; children: ReactNode }) {
  const [inbox, chat] = useState(0);
  const [notifications, notify] = useState(0);
  const [count, setCount] = useState<{ id: number; unread: number }>();
  const refresh = () => notify((n) => n + 1);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    request<number>('/notifications/unread')
      .then((unread) => {
        if (active) setCount({ id: userId, unread });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, notifications]);
  useEffect(() => {
    if (!userId || !base || (!__DEV__ && !base.startsWith('https://'))) return;
    let generation = 0;
    let client: Client | undefined;
    let retry: ReturnType<typeof setTimeout>;
    let poll: ReturnType<typeof setInterval>;
    function stop() {
      generation++;
      clearTimeout(retry);
      clearInterval(poll);
      const previous = client;
      client = undefined;
      previous?.deactivate({ force: true }).catch(() => {});
    }
    async function connect() {
      stop();
      const current = generation;
      refresh();
      poll = setInterval(refresh, 30000);
      try {
        const session = await socketSession();
        if (!session || generation !== current) return;
        const socket = new Client({
          brokerURL: base.replace(/^http/, 'ws') + '/ws',
          connectHeaders: { Authorization: session.authorization },
          reconnectDelay: 0,
          connectionTimeout: 10000,
          appendMissingNULLonIncoming: Platform.OS === 'android',
          onConnect: () => {
            if (current !== generation) return;
            const signal = () => chat((n) => n + 1);
            socket.subscribe('/user/queue/inbox', signal);
            socket.subscribe('/user/queue/notifications', refresh);
            signal();
            refresh();
          },
          onWebSocketClose: () => {
            if (current !== generation) return;
            clearTimeout(retry);
            retry = setTimeout(connect, 10000);
          },
        });
        client = socket;
        socket.activate();
        retry = setTimeout(connect, Math.max(1000, session.expiresAt - Date.now() - 8000));
      } catch {
        if (current === generation) retry = setTimeout(connect, 15000);
      }
    }
    if (!AppState.currentState || AppState.currentState === 'active') connect();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') connect();
      else stop();
    });
    return () => {
      listener.remove();
      stop();
    };
  }, [userId]);
  return (
    <Live.Provider
      value={{
        inbox,
        notifications,
        unread: count && count.id === userId ? count.unread : 0,
        refresh,
      }}
    >
      {children}
    </Live.Provider>
  );
}
