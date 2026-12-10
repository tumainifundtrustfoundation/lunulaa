export interface FirestoreClientSettings {
  experimentalAutoDetectLongPolling: boolean;
  experimentalForceLongPolling?: false;
}

export function resolveFirestoreDatabaseId(configuredId?: string | null): string | undefined {
  const trimmed = configuredId?.trim();
  if (!trimmed || trimmed === '(default)') {
    return undefined;
  }
  return trimmed;
}

export function getResilientFirestoreSettings(): FirestoreClientSettings {
  return {
    // Auto-detect long polling only when WebChannel streaming is blocked by proxies,
    // avoiding forced legacy XHR long-polling timeouts and iframe IndexedDB lease deadlocks.
    experimentalAutoDetectLongPolling: true,
  };
}

export function isOfflineConnectivityError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code ?? '')
    : '';
  return (
    code === 'unavailable' ||
    message.includes('the client is offline') ||
    message.includes('Could not reach Cloud Firestore backend') ||
    message.includes('Failed to get document because the client is offline')
  );
}
