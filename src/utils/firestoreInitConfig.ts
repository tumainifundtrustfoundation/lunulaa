export interface FirestoreClientSettings {
  experimentalForceLongPolling?: boolean;
  experimentalAutoDetectLongPolling?: boolean;
  useFetchStreams?: boolean;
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

export function isPreviewIframeHost(hostname?: string | null): boolean {
  const host = (hostname || '').trim().toLowerCase();
  if (!host) {
    return false;
  }
  return /^ais-(dev|pre)-[^.]+\.[^.]+\.run\.app$/.test(host);
}

export function getResilientFirestoreSettings(
  isBrowser: boolean = typeof window !== 'undefined',
  hostname?: string | null
): FirestoreClientSettings {
  // experimentalAutoDetectLongPolling / experimentalForceLongPolling are browser-only.
  if (!isBrowser) {
    return {};
  }
  // Inside nested AI Studio preview iframes, WebChannel streaming + buffering-proxy
  // probing can stall past Firestore's 10s OnlineState timeout. Force XHR long-polling
  // directly on preview hosts so Listen streams establish reliably without tripping
  // the 10-second offline error.
  if (isPreviewIframeHost(hostname)) {
    return {
      experimentalForceLongPolling: true,
      useFetchStreams: false,
      experimentalLongPollingOptions: {
        // Use the minimum supported interval (5s) so buffering proxies flush
        // responses before Firestore's 10s OnlineState offline alarm fires.
        timeoutSeconds: 5,
      },
    };
  }
  // On standard browsers and production domains, let modern browsers use fast
  // WebChannel streaming first with automatic fallback to long-polling behind proxies.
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
  if (isPreviewIframeHost(host)) {
    return false;
  }
  return true;
}
