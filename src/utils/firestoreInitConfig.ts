export interface FirestoreClientSettings {
  experimentalForceLongPolling?: boolean;
  experimentalAutoDetectLongPolling?: boolean;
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

export function getResilientFirestoreSettings(
  isBrowser: boolean = typeof window !== 'undefined'
): FirestoreClientSettings {
  // experimentalForceLongPolling is browser-only (unsupported in Node.js).
  // It avoids indefinite HTTP streaming buffers in proxies/iframes. Keeping
  // timeoutSeconds at 25 (within Firestore's 5–30s range) prevents premature
  // channel teardown and reconnect churn on slower mobile connections.
  if (!isBrowser) {
    return {};
  }
  return {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: 25,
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
