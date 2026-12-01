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

    const insEl = insRef.current;
    if (!insEl || pushedRef.current || insEl.getAttribute('data-adsbygoogle-status')) {
      return;
    }

    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // AdSense push can throw in sandboxed/ad-blocked environments; fail silently.
    }
  }, [adClientId, adSlotId]);

  return (
    <div
      className={`adsense-container w-full my-4 text-center overflow-hidden ${className}`}
      aria-label="Matangazo"
    >
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: 'block', ...style }}
        data-ad-client={adClientId}
        data-ad-slot={adSlotId}
        data-ad-format={format}
        data-full-width-responsive={responsive ? 'true' : 'false'}
      />
    </div>
  );
}
