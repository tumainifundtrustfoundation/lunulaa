export const DEFAULT_ADSENSE_CLIENT_ID = 'ca-pub-9798571631883634';
export const DEFAULT_ADSENSE_SLOT_ID = '1377068250';
export const ADSENSE_SCRIPT_BASE_URL = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

const VALID_CLIENT_ID_PATTERN = /^ca-pub-\d{10,20}$/;
const VALID_SLOT_ID_PATTERN = /^\d{6,16}$/;

const LEGACY_PLACEHOLDER_SLOTS = new Set([
  '8026110038',
  '1000100101',
  '2000200202',
  '3000300303',
  '4000400404',
]);

export function resolveAdSenseClientId(
  override?: string | null,
  envValue?: string | null
): string {
  const candidates = [override, envValue];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed && VALID_CLIENT_ID_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return DEFAULT_ADSENSE_CLIENT_ID;
}

export function resolveAdSenseSlotId(
  override?: string | null,
  envValue?: string | null
): string {
  const candidates = [override, envValue];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (
      trimmed &&
      VALID_SLOT_ID_PATTERN.test(trimmed) &&
      !LEGACY_PLACEHOLDER_SLOTS.has(trimmed)
    ) {
      return trimmed;
    }
  }
  return DEFAULT_ADSENSE_SLOT_ID;
}

export function getAdSenseScriptUrl(clientId: string = DEFAULT_ADSENSE_CLIENT_ID): string {
  const safeClient = resolveAdSenseClientId(clientId);
  return `${ADSENSE_SCRIPT_BASE_URL}?client=${encodeURIComponent(safeClient)}`;
}
