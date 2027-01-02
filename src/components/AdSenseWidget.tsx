import React, { useEffect, useRef } from 'react';
import {
  getAdSenseScriptUrl,
  resolveAdSenseClientId,
  resolveAdSenseSlotId,
} from '../utils/adsenseConfig';

interface AdSenseWidgetProps {
  slotId?: string;
  clientId?: string;
  format?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical';
  responsive?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

export default function AdSenseWidget({
  slotId,
  clientId,
  format = 'auto',
  responsive = true,
  className = '',
  style,
}: AdSenseWidgetProps) {
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef<boolean>(false);

  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const adClientId = resolveAdSenseClientId(clientId, env?.VITE_ADSENSE_CLIENT_ID);
  const adSlotId = resolveAdSenseSlotId(slotId, env?.VITE_ADSENSE_SLOT_ID);

  useEffect(() => {
    const scriptSrc = getAdSenseScriptUrl(adClientId);
    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]`
    );

    if (!existingScript) {
      const script = document.createElement('script');
      script.src = scriptSrc;
      script.async = true;
      script.crossOrigin = 'anonymous';
      document.head.appendChild(script);
    }

    const containerEl = insRef.current?.parentElement;
    const insEl = insRef.current;
    if (!insEl || pushedRef.current || insEl.getAttribute('data-adsbygoogle-status')) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;

    const tryPushAd = (): boolean => {
      if (cancelled || pushedRef.current || !insEl.isConnected) {
        return true;
      }
      if (insEl.getAttribute('data-adsbygoogle-status')) {
        pushedRef.current = true;
        return true;
      }

      const rect = insEl.getBoundingClientRect();
      const isVisible = insEl.offsetParent !== null && rect.width > 0;

      if (!isVisible) {
        return false;
      }

      pushedRef.current = true;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // AdSense push can throw in sandboxed/ad-blocked environments; fail silently.
      }
      return true;
    };

    rafId = window.requestAnimationFrame(() => {
      if (tryPushAd() || cancelled) return;

      if (typeof ResizeObserver !== 'undefined' && containerEl) {
        resizeObserver = new ResizeObserver(() => {
          if (tryPushAd() && resizeObserver) {
            resizeObserver.disconnect();
            resizeObserver = null;
          }
        });
        resizeObserver.observe(containerEl);
      }
    });

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
    };
  }, [adClientId, adSlotId]);

  return (
    <div
      className={`adsense-container w-full my-4 text-center overflow-hidden ${className}`}
      aria-label="Matangazo"
    >
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: 'block', width: '100%', ...style }}
        data-ad-client={adClientId}
        data-ad-slot={adSlotId}
        data-ad-format={format}
        data-full-width-responsive={responsive ? 'true' : 'false'}
      />
    </div>
  );
}
