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

const MAX_LOCAL_STORAGE_BYTES = 750 * 1024;

export function writeStaleCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  let payload: string;
  try {
    payload = JSON.stringify({ ts: Date.now(), data } satisfies StaleCacheEnvelope<T>);
  } catch {
    return;
  }

  try {
    window.sessionStorage.setItem(key, payload);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }

  // Avoid filling 5MB localStorage quota with huge arrays
  if (payload.length <= MAX_LOCAL_STORAGE_BYTES) {
    try {
      window.localStorage.setItem(key, payload);
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }
}
