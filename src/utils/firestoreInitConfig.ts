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
  // It closes each WebChannel response promptly after data is sent so proxies,
  // sandboxed preview iframes, and antivirus/ISP middleboxes cannot buffer streams
  // indefinitely and trigger the 10-second offline backend timeout.
  if (!isBrowser) {
    return {};
  }
  return {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: 8,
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
