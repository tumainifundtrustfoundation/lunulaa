export type DeviceNotificationPermission = NotificationPermission | 'unsupported';

const OPT_IN_STORAGE_KEY = 'lupanulla_device_notifs_enabled';
const SEEN_IDS_STORAGE_KEY = 'lupanulla_seen_notif_ids_v1';
const MAX_SEEN_IDS = 120;

export function isDeviceNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getDeviceNotificationPermission(): DeviceNotificationPermission {
  if (!isDeviceNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function isDeviceNotificationEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  if (getDeviceNotificationPermission() !== 'granted') return false;
  try {
    return window.localStorage.getItem(OPT_IN_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setDeviceNotificationPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OPT_IN_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota errors in restricted/private contexts
  }
}

export async function requestDeviceNotificationPermission(): Promise<DeviceNotificationPermission> {
  if (!isDeviceNotificationSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      setDeviceNotificationPreference(true);
    }
    return result;
  } catch {
    return Notification.permission;
  }
}

export function hasSeenNotificationId(id: string): boolean {
  if (typeof window === 'undefined' || !id) return false;
  try {
    const raw = window.localStorage.getItem(SEEN_IDS_STORAGE_KEY);
    if (!raw) return false;
    const ids = JSON.parse(raw);
    return Array.isArray(ids) && ids.includes(id);
  } catch {
    return false;
  }
}

export function markNotificationIdSeen(id: string): void {
  if (typeof window === 'undefined' || !id) return;
  try {
    const raw = window.localStorage.getItem(SEEN_IDS_STORAGE_KEY);
    const existing: string[] = raw && Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];
    if (existing.includes(id)) return;
    const next = [id, ...existing].slice(0, MAX_SEEN_IDS);
    window.localStorage.setItem(SEEN_IDS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export interface DeviceNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export async function showDeviceNotification(payload: DeviceNotificationPayload): Promise<boolean> {
  if (!isDeviceNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;
  if (!isDeviceNotificationEnabled()) return false;

  const title = payload.title?.trim() || 'Lupanulla Elimu Hub';
  const options: NotificationOptions = {
    body: payload.body?.trim() || 'Kuna taarifa mpya kwenye Lupanulla Elimu Hub.',
    icon: '/favicon.png',
    badge: '/favicon-32.png',
    tag: payload.tag || `lupanulla-${Date.now()}`,
    data: {
      url: payload.url || '/',
    },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification API below
  }

  try {
    const notif = new Notification(title, options);
    notif.onclick = () => {
      try {
        window.focus();
        if (payload.url) {
          window.location.assign(payload.url);
        }
      } catch {
        // Ignore navigation errors
      }
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}
