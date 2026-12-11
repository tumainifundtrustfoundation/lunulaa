import React, { useEffect, useRef } from 'react';

const BAUVAL_SCRIPT_SRC = 'https://bauval.org/21/f525c88e71ad6e6ff0f897d35691ac90';
const BAUVAL_CONTAINER_ID = 'container-f525c88e71ad6e6ff0f897d35691ac90';

export default function BauvalAdWidget({ className = '' }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${BAUVAL_SCRIPT_SRC}"]`
    );

    if (!existingScript) {
      const script = document.createElement('script');
      script.async = true;
      script.setAttribute('fetchpriority', 'high');
      script.setAttribute('data-cfasync', 'false');
      script.src = BAUVAL_SCRIPT_SRC;

      const target = containerRef.current?.parentElement || document.body;
      target.appendChild(script);
    }
  }, []);

  return (
    <div
      className={`w-full my-6 text-center overflow-hidden ${className}`}
      aria-label="Matangazo"
    >
      <div ref={containerRef} id={BAUVAL_CONTAINER_ID} />
    </div>
  );
}
