import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface EducationalDisclaimerBoxProps {
  onNavigate?: (view: string, id?: string) => void;
  onLinkClick?: () => void;
  compact?: boolean;
  className?: string;
}

export function triggerAppNavigation(
  view: string,
  onNavigate?: (view: string, id?: string) => void,
  onLinkClick?: () => void
) {
  onLinkClick?.();
  if (onNavigate) {
    onNavigate(view);
    return;
  }
  window.dispatchEvent(new CustomEvent('lupanulla-navigate', { detail: { view } }));
}

export default function EducationalDisclaimerBox({
  onNavigate,
  onLinkClick,
  compact = false,
  className = '',
}: EducationalDisclaimerBoxProps) {
  const handleGo = (e: React.MouseEvent<HTMLAnchorElement>, view: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    triggerAppNavigation(view, onNavigate, onLinkClick);
  };

  return (
    <aside
      aria-label="Educational and Copyright Disclaimer"
      className={`rounded-xl border border-slate-200 bg-[#FFFDF7] text-slate-700 ${
        compact ? 'p-3.5 text-xs' : 'p-4 sm:p-5 text-xs sm:text-[13px]'
      } leading-relaxed ${className}`}
    >
      <div className="flex items-start gap-3">
        <ShieldCheck
          size={compact ? 16 : 18}
          className="text-[#0F3D75] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <p className="font-reading text-slate-700">
          <strong className="font-sans font-semibold text-slate-900">
            Educational Disclaimer:
          </strong>{' '}
          This material is provided strictly for educational and revision purposes for students and teachers in Tanzania. If you are the copyright owner of this content and wish for it to be removed or credited differently, please contact us via our{' '}
          <a
            href="/dmca"
            onClick={(e) => handleGo(e, 'dmca')}
            className="font-sans font-semibold text-[#0F3D75] hover:text-[#16803C] underline underline-offset-2"
          >
            DMCA
          </a>{' '}
          /{' '}
          <a
            href="/contact"
            onClick={(e) => handleGo(e, 'contact')}
            className="font-sans font-semibold text-[#0F3D75] hover:text-[#16803C] underline underline-offset-2"
          >
            Contact
          </a>{' '}
          page for prompt action within 24–48 hours.
        </p>
      </div>
    </aside>
  );
}
