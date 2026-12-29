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
