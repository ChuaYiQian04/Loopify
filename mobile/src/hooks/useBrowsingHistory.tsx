import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

export type SearchHistory = {
  recent: string[];
  remember: (term: string) => void;
  remove: (term: string) => void;
  clear: () => void;
};
type History = {
  searches: SearchHistory;
  guestViews: number[];
  rememberGuestView: (id: number) => void;
};
const BrowsingHistory = createContext<History | null>(null);

// Keep local history for this app session, independent of screen mounts and API cache resets.
export function BrowsingHistoryProvider({
  account,
  children,
}: {
  account?: number;
  children: ReactNode;
}) {
  const [terms, setTerms] = useState<Record<string, string[]>>({});
  const [guestViews, setViews] = useState<number[]>([]);
  const key = account ?? 'guest';
  const rememberGuestView = useCallback((id: number) => {
    setViews((previous) => [id, ...previous.filter((value) => value !== id)].slice(0, 50));
  }, []);
  function update(change: (recent: string[]) => string[]) {
    setTerms((current) => ({ ...current, [key]: change(current[key] ?? []) }));
  }
  const searches: SearchHistory = {
    recent: terms[key] ?? [],
    remember: (term) =>
      update((recent) =>
        [term, ...recent.filter((value) => value.toLowerCase() !== term.toLowerCase())].slice(0, 5),
      ),
    remove: (term) => update((recent) => recent.filter((value) => value !== term)),
    clear: () => update(() => []),
  };
  return (
    <BrowsingHistory.Provider value={{ searches, guestViews, rememberGuestView }}>
      {children}
    </BrowsingHistory.Provider>
  );
}

export function useBrowsingHistory() {
  const history = useContext(BrowsingHistory);
  if (!history) throw new Error('BrowsingHistoryProvider is missing');
  return history;
}
