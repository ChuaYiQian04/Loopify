export function stamp(at: string) {
  return new Date(at).toLocaleString('en-MY', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// A non-secret UUID for deduplicating retries on native runtimes without randomUUID.
export function requestKey() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const n = Math.floor(Math.random() * 16);
    return (ch === 'x' ? n : 8 + (n % 4)).toString(16);
  });
}
