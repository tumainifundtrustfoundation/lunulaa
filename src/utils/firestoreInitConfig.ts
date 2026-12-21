export interface FirestoreClientSettings {
  experimentalAutoDetectLongPolling: boolean;
  experimentalLongPollingOptions?: {
    timeoutSeconds: number;
  };
  useFetchStreams?: boolean;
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
    // Use Fetch API streaming (avoids legacy XHR buffering in iframes/proxies) with
    // automatic fallback to bounded 8s HTTP long-polling under Firestore's 10s timeout.
    experimentalAutoDetectLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: 8,
    },
    useFetchStreams: true,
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
