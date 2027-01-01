/**
 * Canonical Payment Phone Configuration for Lupanulla Elimu Hub
 * Single official payment & customer support number across the entire platform.
 */
export const PAYMENT_PHONE = '+255684459632';
export const PAYMENT_PHONE_FORMATTED = '+255 684 459 632';
export const PAYMENT_PHONE_INTL = '+255 684 459 632';
export const PAYMENT_WHATSAPP_DIGITS = '255684459632';
export const PAYMENT_ACCOUNT_NAME = 'YOHANA BAHATI';

export function getPaymentWhatsAppUrl(message?: string): string {
  if (!message) {
    return `https://wa.me/${PAYMENT_WHATSAPP_DIGITS}`;
  }
  return `https://wa.me/${PAYMENT_WHATSAPP_DIGITS}?text=${encodeURIComponent(message)}`;
}
