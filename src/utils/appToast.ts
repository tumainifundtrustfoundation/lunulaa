export type AppToastType = 'success' | 'error' | 'info' | 'warning';

export interface AppToastPayload {
  id: string;
  message: string;
  type: AppToastType;
  durationMs?: number;
}

const TOAST_EVENT_NAME = 'lupanulla-app-toast';

/**
 * Displays a non-blocking, mobile-friendly in-app notification banner
 * instead of freezing the browser with window.alert().
 */
export function appToast(
  message: string,
  type: AppToastType = 'info',
  durationMs = 4500
): void {
  if (typeof window === 'undefined' || !message) return;
  const payload: AppToastPayload = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    message: String(message),
    type,
    durationMs,
  };
  window.dispatchEvent(new CustomEvent<AppToastPayload>(TOAST_EVENT_NAME, { detail: payload }));
}

export function getAppToastEventName(): string {
  return TOAST_EVENT_NAME;
}
