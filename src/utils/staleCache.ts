interface StaleCacheEnvelope<T> {
  ts: number;
  data: T;
}

const DEFAULT_MAX_AGE_MS = 15 * 60 * 1000; // 15 minutes

export function readStaleCache<T>(key: string, maxAgeMs = DEFAULT_MAX_AGE_MS): T | null {
  if (typeof window === 'undefined') return null;

  const tryRead = (storage: Storage | undefined): T | null => {
    if (!storage) return null;
    try {
      const raw = storage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StaleCacheEnvelope<T>;
      if (!parsed || typeof parsed.ts !== 'number' || !('data' in parsed)) {
        return null;
      }
      if (Date.now() - parsed.ts > maxAgeMs) {
        return null;
      }
      return parsed.data;
    } catch {
      return null;
    }
  };

  return tryRead(window.sessionStorage) ?? tryRead(window.localStorage);
}

export function writeStaleCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  const payload = JSON.stringify({ ts: Date.now(), data } satisfies StaleCacheEnvelope<T>);

  try {
    window.sessionStorage.setItem(key, payload);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }

  try {
    window.localStorage.setItem(key, payload);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}
