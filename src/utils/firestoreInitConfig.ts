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
  // experimentalAutoDetectLongPolling is browser-only (unsupported in Node.js).
  // It lets modern browsers use fast WebChannel streaming first (avoiding slow
  // forced XHR long-poll handshakes that can trip Firestore's 10s OnlineState
  // timeout), while automatically falling back to long-polling behind
  // buffering proxies or sandboxed iframes.
  if (!isBrowser) {
    return {};
  }
  return {
    experimentalAutoDetectLongPolling: true,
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

/**
 * Determines whether Firebase App Check (reCAPTCHA Enterprise) should activate
 * for the current browser hostname. Production domains always enable App Check.
 * Local dev and AI Studio preview iframe hosts (ais-dev-* / ais-pre-*.run.app)
 * skip it unless explicitly opted in, because reCAPTCHA Enterprise cannot attest
 * inside nested preview iframes and blocks Firestore's initial Listen stream.
 */
export function shouldActivateAppCheck(
  hostname?: string | null,
  forceEnableInDev: boolean = false
): boolean {
  if (forceEnableInDev) {
    return true;
  }
  const host = (hostname || '').trim().toLowerCase();
  if (!host) {
    return false;
  }
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.localhost')
  ) {
    return false;
  }
  if (/^ais-(dev|pre)-[^.]+\.[^.]+\.run\.app$/.test(host)) {
    return false;
  }
  return true;
}
