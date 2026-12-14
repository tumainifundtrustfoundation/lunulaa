import React, { useState } from 'react';
import { Home, BookOpen, FileText, Mail, ArrowLeft } from 'lucide-react';

interface NotFoundViewProps {
  onNavigate: (view: string) => void;
  language?: 'sw' | 'en';
  requestedPath?: string;
}

export default function NotFoundView({
  onNavigate,
  language = 'sw',
  requestedPath,
}: NotFoundViewProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const isSw = language === 'sw';

  return (
    <section
      id="not-found-view"
      aria-labelledby="not-found-heading"
      className="max-w-5xl mx-auto py-8 sm:py-12 px-2 sm:px-4"
    >
      <div className="bg-white rounded-3xl border border-[#EFE2A6] p-6 sm:p-10 lg:p-12 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold text-[#16803C] tracking-wide">
              Error 404 <span aria-hidden="true">·</span>{' '}
              {isSw ? 'Ukurasa Haujapatikana' : 'Page Not Found'}
            </p>

            <h1
              id="not-found-heading"
              className="font-display font-extrabold text-3xl sm:text-4xl text-[#0F3D75] leading-tight tracking-tight [text-wrap:balance]"
            >
              {isSw
                ? 'Samahani! Kuna Tatizo Kidogo'
                : 'Oops! Something Went Wrong'}
            </h1>

            <p className="font-reading text-sm sm:text-base text-slate-600 leading-relaxed">
              {isSw
                ? 'Ukurasa unaoutafuta haujapatikana, umehamishwa, au kiungo chake si sahihi. Tumia vitufe vilivyo hapa chini kurudi kwenye ukurasa mkuu au kuendelea na masomo yako.'
                : 'The page you are looking for could not be found, may have been moved, or the link is outdated. Use the quick links below to return home or continue exploring Lupanulla Elimu Hub.'}
            </p>

            {requestedPath && requestedPath !== '/' && (
              <p className="text-xs font-mono text-slate-500 break-all">
                {requestedPath}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('portal')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Home className="w-4 h-4" />
                <span>{isSw ? 'Rudi Nyumbani' : 'Go Back Home'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.history.back()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isSw ? 'Rudi Nyuma' : 'Previous Page'}</span>
              </button>
            </div>

            <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-semibold text-[#0F3D75]">
              <button
                type="button"
                onClick={() => onNavigate('masomo')}
                className="inline-flex items-center gap-1.5 hover:text-[#16803C] hover:underline cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isSw ? 'Notisi za Masomo' : 'Study Notes'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('mitihani')}
                className="inline-flex items-center gap-1.5 hover:text-[#16803C] hover:underline cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isSw ? 'Mitihani ya NECTA' : 'NECTA Past Papers'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center gap-1.5 hover:text-[#16803C] hover:underline cursor-pointer whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{isSw ? 'Wasiliana Nasi' : 'Contact Us'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex items-center justify-center">
            {!imageFailed ? (
              <div className="w-full overflow-hidden rounded-2xl border border-slate-100 bg-white">
                <img
                  src="/assets/aistudio/image_45249c6f.png"
                  alt={
                    isSw
                      ? 'Mchoro wa Hitilafu 404: Ukurasa Haujapatikana'
                      : 'Error 404 Page Not Found illustration'
                  }
                  width={800}
                  height={600}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="w-full h-auto object-contain"
                />
              </div>
            ) : (
              <div className="w-full rounded-2xl border border-slate-200 bg-[#F6F8FA] p-10 text-center space-y-2">
                <p className="font-display font-black text-6xl text-[#0F3D75] tabular-nums">
                  404
                </p>
                <p className="text-sm font-semibold text-slate-600">
                  {isSw ? 'Ukurasa Haujapatikana' : 'Page Not Found'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
