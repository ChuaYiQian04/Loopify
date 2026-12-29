import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { Client } from '@stomp/stompjs';
import { base, socketSession } from './api/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationService } from './services/notificationService';

const Live = createContext({ unread: 0 });
export const useLive = () => useContext(Live);

export function LiveProvider({ userId, children }: { userId?: number; children: ReactNode }) {
  const cache = useQueryClient();
  const { data: unread = 0 } = useQuery({
    queryKey: [userId ?? 'guest', 'notifications', 'unread'],
    queryFn: notificationService.unread,
    enabled: !!userId,
    refetchInterval: 30000,
  });
  useEffect(() => {
    const refresh = () => {
      cache.invalidateQueries({ queryKey: [userId, 'notifications'] });
    };
    if (!userId || !base || (!__DEV__ && !base.startsWith('https://'))) return;
    let generation = 0;
    let client: Client | undefined;
    let retry: ReturnType<typeof setTimeout>;

    function stop() {
      generation++;
      clearTimeout(retry);

      const previous = client;
      client = undefined;
      previous?.deactivate({ force: true }).catch(() => {});
    }
    async function connect() {
      stop();
      const current = generation;
      refresh();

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
            const signal = () => {
              cache.invalidateQueries({ queryKey: [userId, 'chat'] });
              cache.invalidateQueries({ queryKey: [userId, 'blocks'] });
            };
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
  }, [userId, cache]);
  return <Live.Provider value={{ unread }}>{children}</Live.Provider>;
}
