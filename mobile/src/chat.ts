import { useLive } from './live';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { problem, request } from './api';

export type Summary = {
  id: number;
  title: string;
  listingId: number;
  price: number;
  available: boolean;
  buyerId: number;
  name: string;
  avatar: string | null;
  blockedByMe: boolean;
  blockedMe: boolean;
  unread: number;
  preview: string | null;
  updatedAt: string;
  seenThrough: string | null;
};
export const verbs = {
  PROPOSED: 'offered',
  COUNTERED: 'countered',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrew',
  EXPIRED: 'expired',
  CONSUMED: 'used at checkout',
};
export type Activity = {
  id: number;
  actor: number | null;
  type: 'MESSAGE' | keyof typeof verbs;
  amount: number | null;
  text: string | null;
  at: string;
};
export type Thread = {
  conversation: Summary;
  events: Activity[];
  more: boolean;
  offer: null | {
    id: number;
    amount: number;
    proposer: number;
    status: 'PENDING' | 'COUNTERED' | 'ACCEPTED';
    expiresAt: string;
    version: number;
  };
};

// Preserve sub-millisecond ordering for server read receipts.
export function instant(at: string) {
  const [seconds, fraction = ''] = at.slice(0, -1).split('.');
  return seconds + '.' + fraction.padEnd(6, '0');
}
export function mergeThread(previous: Thread | undefined, latest: Thread) {
  if (!previous || !latest.more) return latest;
  const overlap = previous.events.findIndex((e) => e.at === latest.events[0]?.at);
  if (overlap < 0) return latest;
  return {
    ...latest,
    more: previous.more,
    events: [...previous.events.slice(0, overlap), ...latest.events],
  };
}

// Screens key the feed by account and conversation. Stop polling on blur or background.
export function useFeed<T>(
  path: string,
  merge?: (prev: T | undefined, next: T) => T,
  onVisible?: (data: T) => void,
) {
  const { inbox } = useLive();
  const [data, set] = useState<T>();
  const [error, report] = useState('');
  const [revision, bump] = useState(0);
  const refresh = useCallback(() => bump((n) => n + 1), []);
  useFocusEffect(
    useCallback(() => {
      let generation = revision + inbox;
      let timer: ReturnType<typeof setTimeout>;
      async function load(current: number) {
        try {
          const next = await request<T>(path);
          if (current !== generation) return;
          set((prev) => (merge ? merge(prev, next) : next));
          report('');
          onVisible?.(next);
        } catch (e) {
          if (current === generation) report(problem(e));
        } finally {
          if (current === generation) timer = setTimeout(() => load(current), 5000);
        }
      }
      function stop() {
        generation++;
        clearTimeout(timer);
      }
      const listener = AppState.addEventListener('change', (state) => {
        stop();
        if (state === 'active') load(generation);
      });
      if (!AppState.currentState || AppState.currentState === 'active') load(generation);
      return () => {
        stop();
        listener.remove();
      };
    }, [path, merge, onVisible, revision, inbox]),
  );
  return { data, error, refresh, set };
}

export function markRead({ conversation: c }: Thread) {
  if (c.unread)
    request('/conversations/' + c.id + '/read', 'PUT', { through: c.updatedAt }).catch(() => {});
}
