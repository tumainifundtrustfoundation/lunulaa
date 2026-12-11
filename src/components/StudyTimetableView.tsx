import React, { useEffect, useState } from 'react';
import { CalendarClock, Download, FileText, Upload } from 'lucide-react';
import { DocumentMetadata, UserProfile } from '../types';
import { fetchDocuments, incrementDocumentDownloads } from '../firebase';
import { resolveDirectDownloadUrl } from '../utils/resourceDownload';

interface TimetablePdfItem {
  id: string;
  title: string;
  subtitle: string;
  level: string;
  year: string;
  externalUrl: string;
}

interface StudyTimetableViewProps {
  userProfile?: UserProfile | null;
  onNavigate?: (view: string) => void;
}

export default function StudyTimetableView({
  userProfile,
  onNavigate,
}: StudyTimetableViewProps) {
  const [dbTimetables, setDbTimetables] = useState<TimetablePdfItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const isAdmin =
    userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    fetchDocuments({ status: 'approved' })
      .then((docs: DocumentMetadata[]) => {
        if (!active) return;
        const matched = docs
          .filter((doc) => {
            if (doc.isHidden) return false;
            const haystack = `${doc.category || ''} ${doc.title || ''} ${(doc.tags || []).join(' ')}`.toLowerCase();
            return haystack.includes('timetable') || haystack.includes('ratiba');
          })
          .map((doc) => {
            const rawUrl = doc.downloadUrl || doc.driveUrl || '';
            return {
              id: doc.id,
              title: doc.title,
              subtitle: doc.documentExcerpt || doc.description || 'Ratiba ya PDF',
              level: doc.category || 'Timetable',
              year: String(doc.year || new Date().getFullYear()),
              externalUrl: rawUrl ? resolveDirectDownloadUrl(rawUrl) : '',
            };
          });
        setDbTimetables(matched);
      })
      .catch(() => {
        if (active) setDbTimetables([]);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadPdf = (item: TimetablePdfItem) => {
    if (!item.externalUrl) return;
    setDownloadingId(item.id);
    try {
      incrementDocumentDownloads(item.id).catch(() => {});
      const link = document.createElement('a');
      link.href = item.externalUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.download = `${item.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div id="study-timetable-view" className="space-y-6 font-sans text-slate-900 pb-12">
      {/* Clean Header */}
      <section className="bg-[#FFFDF7] rounded-2xl border border-[#EFE2A6] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#16803C]">
            PDF Timetables · Ratiba za PDF
          </p>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F3D75] flex items-center gap-2.5">
            <CalendarClock size={26} className="text-[#16803C] shrink-0" />
            <span>Timetables (PDF Downloads)</span>
          </h1>
          <p className="text-sm text-slate-600">
            Pakua ratiba za masomo na mitihani moja kwa moja katika mfumo wa PDF.
          </p>
        </div>

        {isAdmin && onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload size={14} />
            <span>Upload Timetable PDF</span>
          </button>
        )}
      </section>

      {/* Uploaded Timetable PDF List */}
      <section aria-label="Timetable PDF Downloads" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isLoading ? (
          <div className="md:col-span-2 bg-[#FFFDF7] rounded-xl border border-[#EFE2A6] p-8 text-center text-sm text-slate-500 font-medium">
            Inapakia ratiba za PDF...
          </div>
        ) : dbTimetables.length === 0 ? (
          <div className="md:col-span-2 bg-[#FFFDF7] rounded-xl border border-[#EFE2A6] p-8 text-center space-y-2">
            <p className="text-sm font-bold text-slate-700">
              Hakuna ratiba ya PDF iliyopakiwa kwa sasa.
            </p>
            <p className="text-xs text-slate-500">
              Ratiba mpya zikishapakiwa na kuidhinishwa zitaonekana hapa moja kwa moja.
            </p>
          </div>
        ) : (
          dbTimetables.map((item) => {
            const isBusy = downloadingId === item.id;
            return (
              <article
                key={item.id}
                className="bg-[#FFFDF7] rounded-xl border border-[#EFE2A6] hover:border-[#0F3D75]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#FEF3B3] text-[#0F3D75] flex items-center justify-center shrink-0 mt-0.5">
                    <FileText size={20} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-semibold text-[#16803C]">
                      {item.level} · {item.year} · PDF
                    </p>
                    <h2 className="font-display font-bold text-base text-slate-900 leading-snug">
                      {item.title}
                    </h2>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {item.subtitle}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadPdf(item)}
                  disabled={isBusy || !item.externalUrl}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download size={14} />
                  <span>{isBusy ? 'Preparing...' : 'Download PDF'}</span>
                </button>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}

