export interface FirestoreClientSettings {
  experimentalForceLongPolling: boolean;
  experimentalLongPollingOptions?: {
    timeoutSeconds: number;
  };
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
    // Force HTTP long-polling with a bounded 15s cycle so buffering proxies, VPNs,
    // and embedded preview iframes never stall on chunked WebChannel streams for 10s+.
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: 15,
    },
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
